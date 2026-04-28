package com.getkids.child.plugins

import android.content.Intent
import androidx.core.content.ContextCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getkids.child.services.MonitorForegroundService

@CapacitorPlugin(name = "Supervision")
class ForegroundServicePlugin : Plugin() {

    @PluginMethod
    fun start(call: PluginCall) {
        ContextCompat.startForegroundService(
            context,
            Intent(context, MonitorForegroundService::class.java),
        )
        call.resolve()
    }

    @PluginMethod
    fun stop(call: PluginCall) {
        context.stopService(Intent(context, MonitorForegroundService::class.java))
        call.resolve()
    }

    @PluginMethod
    fun status(call: PluginCall) {
        val res = JSObject()
        res.put("running", true) // Approximation; Android does not expose precise FGS state.
        call.resolve(res)
    }
}
