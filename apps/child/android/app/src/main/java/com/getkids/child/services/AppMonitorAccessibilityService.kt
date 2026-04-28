package com.getkids.child.services

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.os.SystemClock
import android.provider.Settings
import android.util.Log
import android.view.accessibility.AccessibilityEvent
import com.getcapacitor.JSObject
import com.getkids.child.util.EventBus
import com.getkids.child.util.PolicyStore

/**
 * Watches typeWindowStateChanged events to determine the current
 * foreground app, and force-exits any app that is on the parent's
 * blocklist (or violates bedtime / device-lock policy).
 *
 * Foreground-app changes are emitted via [EventBus] under the
 * "foreground" topic; the [com.getkids.child.plugins.AccessibilityBridgePlugin]
 * forwards them to the JS layer which sends them upstream to the
 * backend over Socket.io as `event { kind: "foreground" }`.
 *
 * NOTE: this service performs no key-logging, no screen scraping,
 * and no message-content reading. It only inspects the package
 * name of window-state-change events. See PRD §5.
 */
class AppMonitorAccessibilityService : AccessibilityService() {

    @Volatile private var lastPackage: String? = null
    @Volatile private var lastEmitMs: Long = 0L

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        val ev = event ?: return
        if (ev.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
        val pkg = ev.packageName?.toString() ?: return
        if (pkg == packageName) return // ignore our own UI

        // Debounce duplicate events
        val now = SystemClock.elapsedRealtime()
        if (pkg == lastPackage && now - lastEmitMs < 750) return
        lastPackage = pkg
        lastEmitMs = now

        EventBus.emit(
            "foreground",
            JSObject().apply {
                put("packageName", pkg)
                put("ts", System.currentTimeMillis())
            },
        )

        if (shouldBlock(pkg)) {
            blockApp(pkg)
        }
    }

    override fun onInterrupt() {}

    override fun onServiceConnected() {
        super.onServiceConnected()
        Log.i(TAG, "AccessibilityService connected for parental supervision")
    }

    private fun shouldBlock(pkg: String): Boolean {
        if (PolicyStore.isLocked(this)) return true
        if (isInBedtime()) return true
        val blocked = PolicyStore.getBlockedApps(this)
        if (blocked.contains(pkg)) return true
        val allowed = PolicyStore.getAllowedApps(this)
        if (allowed.isNotEmpty() && !allowed.contains(pkg)) return true
        return false
    }

    private fun isInBedtime(): Boolean {
        val (start, end) = PolicyStore.getBedtime(this) ?: return false
        val cal = java.util.Calendar.getInstance()
        val mins = cal.get(java.util.Calendar.HOUR_OF_DAY) * 60 +
            cal.get(java.util.Calendar.MINUTE)
        return if (start <= end) {
            mins in start..end
        } else {
            // Wraps midnight, e.g. 21:00 - 06:00
            mins >= start || mins <= end
        }
    }

    private fun blockApp(pkg: String) {
        EventBus.emit(
            "block",
            JSObject().apply {
                put("packageName", pkg)
                put("ts", System.currentTimeMillis())
            },
        )

        // Fast and disclosed: send the user back to home so the blocked
        // app is no longer in the foreground. The user (child) sees a
        // toast / overlay from the React UI explaining why.
        performGlobalAction(GLOBAL_ACTION_HOME)

        // Surface the parent-supervised home screen so the child knows
        // the action was taken by GetKids, not by a crash.
        val launch = Intent(Settings.ACTION_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        // Do NOT actually open settings; the home action above is enough.
        // The intent is constructed only as a lint-safe placeholder to
        // make future developers aware where the "show parental UI" hook
        // would live.
        @Suppress("UNUSED_VARIABLE") val _placeholder = launch
    }

    companion object {
        private const val TAG = "GetKidsA11y"
    }
}
