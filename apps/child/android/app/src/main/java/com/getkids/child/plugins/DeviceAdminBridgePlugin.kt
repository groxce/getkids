package com.getkids.child.plugins

import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getkids.child.admin.GetKidsDeviceAdminReceiver
import com.getkids.child.util.PolicyStore

@CapacitorPlugin(name = "DeviceAdmin")
class DeviceAdminBridgePlugin : Plugin() {

    private val dpm: DevicePolicyManager
        get() = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager

    private val component: ComponentName
        get() = ComponentName(context, GetKidsDeviceAdminReceiver::class.java)

    @PluginMethod
    fun isAdminActive(call: PluginCall) {
        val res = JSObject()
        res.put("active", dpm.isAdminActive(component))
        call.resolve(res)
    }

    @PluginMethod
    fun requestAdmin(call: PluginCall) {
        if (dpm.isAdminActive(component)) {
            call.resolve(JSObject().apply { put("active", true) })
            return
        }
        val intent = Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN).apply {
            putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, component)
            putExtra(
                DevicePolicyManager.EXTRA_ADD_EXPLANATION,
                "GetKids needs Device Admin to remotely lock this device when a parent issues a lock command.",
            )
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        call.resolve()
    }

    @PluginMethod
    fun lockNow(call: PluginCall) {
        if (!dpm.isAdminActive(component)) {
            call.reject("device_admin_not_active")
            return
        }
        PolicyStore.setLocked(context, true)
        try {
            dpm.lockNow()
            call.resolve()
        } catch (e: SecurityException) {
            call.reject("lock_denied", e)
        }
    }

    @PluginMethod
    fun unlock(call: PluginCall) {
        // We can't programmatically unlock — that has to be the user. We
        // only flip the policy flag so the AccessibilityService stops
        // forcing the lock screen back up after the user re-authenticates.
        PolicyStore.setLocked(context, false)
        call.resolve()
    }
}
