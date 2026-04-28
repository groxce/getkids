package com.getkids.child.util

import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import java.util.concurrent.CopyOnWriteArrayList

/**
 * Minimal in-process event bus used by Android-side services
 * (AccessibilityService, NotificationListenerService, VPN service)
 * to push events back into the Capacitor plugins, which then forward
 * them as JS events into the WebView.
 *
 * Callers register a (eventName, plugin) pair and the originating
 * service emits via [emit].
 */
object EventBus {
    private data class Subscription(val event: String, val plugin: Plugin, val jsEventName: String)

    private val subs = CopyOnWriteArrayList<Subscription>()

    fun subscribe(event: String, plugin: Plugin, jsEventName: String = event) {
        subs.add(Subscription(event, plugin, jsEventName))
    }

    fun unsubscribe(plugin: Plugin) {
        subs.removeAll { it.plugin === plugin }
    }

    fun emit(event: String, data: JSObject) {
        for (sub in subs) {
            if (sub.event == event) {
                sub.plugin.notifyListeners(sub.jsEventName, data)
            }
        }
    }
}
