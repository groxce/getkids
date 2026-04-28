package com.getkids.child.plugins

import android.app.Activity
import android.content.Intent
import android.net.VpnService
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.getkids.child.services.DnsFilterVpnService
import com.getkids.child.util.EventBus
import com.getkids.child.util.PolicyStore

@CapacitorPlugin(name = "WebFilter")
class VpnFilterBridgePlugin : Plugin() {

    override fun load() {
        super.load()
        EventBus.subscribe("web.block", this, "web.block")
        EventBus.subscribe("web.allow", this, "web.allow")
    }

    override fun handleOnDestroy() {
        EventBus.unsubscribe(this)
        super.handleOnDestroy()
    }

    @PluginMethod
    fun isPrepared(call: PluginCall) {
        val intent = VpnService.prepare(context)
        val res = JSObject()
        res.put("prepared", intent == null)
        call.resolve(res)
    }

    @PluginMethod
    fun prepareVpn(call: PluginCall) {
        val intent = VpnService.prepare(context)
        if (intent == null) {
            call.resolve(JSObject().apply { put("prepared", true) })
            return
        }
        startActivityForResult(call, intent, "onPrepareResult")
    }

    @ActivityCallback
    private fun onPrepareResult(call: PluginCall?, result: androidx.activity.result.ActivityResult) {
        val ok = result.resultCode == Activity.RESULT_OK
        call?.resolve(JSObject().apply { put("prepared", ok) })
    }

    @PluginMethod
    fun start(call: PluginCall) {
        val intent = Intent(context, DnsFilterVpnService::class.java).apply {
            action = DnsFilterVpnService.ACTION_START
        }
        context.startService(intent)
        call.resolve()
    }

    @PluginMethod
    fun stop(call: PluginCall) {
        val intent = Intent(context, DnsFilterVpnService::class.java).apply {
            action = DnsFilterVpnService.ACTION_STOP
        }
        context.startService(intent)
        call.resolve()
    }

    @PluginMethod
    fun setUpstream(call: PluginCall) {
        val host = call.getString("host") ?: run {
            call.reject("host_required")
            return
        }
        val intent = Intent(context, DnsFilterVpnService::class.java).apply {
            action = DnsFilterVpnService.ACTION_SET_UPSTREAM
            putExtra("upstream", host)
        }
        context.startService(intent)
        call.resolve()
    }

    @PluginMethod
    fun setBlockedDomains(call: PluginCall) {
        val arr = call.getArray("domains")
        val list = mutableListOf<String>()
        if (arr != null) {
            for (i in 0 until arr.length()) {
                list.add(arr.getString(i))
            }
        }
        PolicyStore.setBlockedDomains(context, list)
        call.resolve()
    }

    @PluginMethod
    fun setAllowedDomains(call: PluginCall) {
        val arr = call.getArray("domains")
        val list = mutableListOf<String>()
        if (arr != null) {
            for (i in 0 until arr.length()) {
                list.add(arr.getString(i))
            }
        }
        PolicyStore.setAllowedDomains(context, list)
        call.resolve()
    }
}
