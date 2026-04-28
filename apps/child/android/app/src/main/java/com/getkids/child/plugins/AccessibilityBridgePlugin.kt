package com.getkids.child.plugins

import android.content.ComponentName
import android.content.Intent
import android.provider.Settings
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getkids.child.services.AppMonitorAccessibilityService
import com.getkids.child.util.EventBus
import com.getkids.child.util.PolicyStore

@CapacitorPlugin(name = "AppMonitor")
class AccessibilityBridgePlugin : Plugin() {

    override fun load() {
        super.load()
        EventBus.subscribe("foreground", this, "foreground")
        EventBus.subscribe("block", this, "block")
    }

    override fun handleOnDestroy() {
        EventBus.unsubscribe(this)
        super.handleOnDestroy()
    }

    @PluginMethod
    fun isEnabled(call: PluginCall) {
        val enabled = isAccessibilityServiceEnabled()
        val res = JSObject()
        res.put("enabled", enabled)
        call.resolve(res)
    }

    @PluginMethod
    fun openAccessibilitySettings(call: PluginCall) {
        val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        call.resolve()
    }

    @PluginMethod
    fun setBlockedApps(call: PluginCall) {
        val arr = call.getArray("packages")
        val list = mutableListOf<String>()
        if (arr != null) {
            for (i in 0 until arr.length()) {
                list.add(arr.getString(i))
            }
        }
        PolicyStore.setBlockedApps(context, list)
        call.resolve()
    }

    @PluginMethod
    fun setAllowedApps(call: PluginCall) {
        val arr = call.getArray("packages")
        val list = mutableListOf<String>()
        if (arr != null) {
            for (i in 0 until arr.length()) {
                list.add(arr.getString(i))
            }
        }
        PolicyStore.setAllowedApps(context, list)
        call.resolve()
    }

    @PluginMethod
    fun setBedtime(call: PluginCall) {
        val start = call.getInt("startMinuteOfDay")
        val end = call.getInt("endMinuteOfDay")
        PolicyStore.setBedtime(context, start, end)
        call.resolve()
    }

    @PluginMethod
    fun setDailyQuota(call: PluginCall) {
        val mins = call.getInt("minutes")
        PolicyStore.setDailyQuotaMinutes(context, mins)
        call.resolve()
    }

    @PluginMethod
    fun listInstalledApps(call: PluginCall) {
        val pm = context.packageManager
        val res = JSObject()
        val arr = com.getcapacitor.JSArray()
        for (info in pm.getInstalledPackages(0)) {
            val app = JSObject()
            app.put("packageName", info.packageName)
            app.put("versionName", info.versionName ?: "")
            app.put("appName", info.applicationInfo?.loadLabel(pm)?.toString() ?: info.packageName)
            arr.put(app)
        }
        res.put("apps", arr)
        call.resolve(res)
    }

    private fun isAccessibilityServiceEnabled(): Boolean {
        val expectedName = ComponentName(
            context,
            AppMonitorAccessibilityService::class.java,
        ).flattenToString()
        val flat = Settings.Secure.getString(
            context.contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES,
        ) ?: return false
        return flat.split(":").any { it.equals(expectedName, ignoreCase = true) }
    }
}
