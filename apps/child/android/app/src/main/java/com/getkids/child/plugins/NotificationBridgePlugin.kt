package com.getkids.child.plugins

import android.content.ComponentName
import android.content.Intent
import android.provider.Settings
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getkids.child.services.NotifListenerService
import com.getkids.child.util.EventBus

@CapacitorPlugin(name = "NotificationFeed")
class NotificationBridgePlugin : Plugin() {

    override fun load() {
        super.load()
        EventBus.subscribe("notification", this, "notification")
    }

    override fun handleOnDestroy() {
        EventBus.unsubscribe(this)
        super.handleOnDestroy()
    }

    @PluginMethod
    fun isEnabled(call: PluginCall) {
        val expected = ComponentName(context, NotifListenerService::class.java).flattenToString()
        val flat = Settings.Secure.getString(
            context.contentResolver,
            "enabled_notification_listeners",
        ) ?: ""
        val ok = flat.split(":").any { it.equals(expected, ignoreCase = true) }
        val res = JSObject()
        res.put("enabled", ok)
        call.resolve(res)
    }

    @PluginMethod
    fun openSettings(call: PluginCall) {
        val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        call.resolve()
    }
}
