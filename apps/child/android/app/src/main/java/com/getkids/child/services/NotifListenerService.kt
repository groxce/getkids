package com.getkids.child.services

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import com.getcapacitor.JSObject
import com.getkids.child.util.EventBus

/**
 * Listens for system notifications and forwards METADATA ONLY
 * (package, title text, post timestamp, category) to the JS layer
 * for upstream reporting to the parent dashboard.
 *
 * Per PRD §5, the contents of private message bodies are NOT
 * forwarded — the title is included because it is already visible
 * on the lock screen and is a public OS surface, but the body /
 * extras containing private text are not read.
 */
class NotifListenerService : NotificationListenerService() {
    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        val n = sbn ?: return
        val obj = JSObject().apply {
            put("packageName", n.packageName)
            put("postTimeMs", n.postTime)
            put("category", n.notification?.category ?: "")
            put("titleHash", n.notification?.extras?.getCharSequence("android.title")
                ?.toString()?.let { hash(it) } ?: "")
            put("ts", System.currentTimeMillis())
        }
        EventBus.emit("notification", obj)
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification?) {
        // No-op: we don't track removals.
    }

    /** SHA-256 then truncate to 12 hex chars to give parents a way to see
     *  unique-vs-duplicate counts without exposing the original text. */
    private fun hash(s: String): String {
        val md = java.security.MessageDigest.getInstance("SHA-256")
        val bytes = md.digest(s.toByteArray(Charsets.UTF_8))
        val sb = StringBuilder()
        for (i in 0 until 6) {
            sb.append(String.format("%02x", bytes[i].toInt() and 0xff))
        }
        return sb.toString()
    }
}
