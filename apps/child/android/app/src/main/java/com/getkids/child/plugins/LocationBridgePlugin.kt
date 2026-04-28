package com.getkids.child.plugins

import android.Manifest
import android.content.pm.PackageManager
import android.os.Looper
import androidx.core.content.ContextCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.android.gms.location.LocationCallback
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationResult
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority

/**
 * Wraps Google Play FusedLocationProviderClient. Streams real GPS
 * fixes to the JS layer, which forwards them to the backend as
 * `event { kind: "location" }` and runs them through the server-side
 * geofence engine.
 */
@CapacitorPlugin(name = "GpsLocation")
class LocationBridgePlugin : Plugin() {

    private val client by lazy {
        LocationServices.getFusedLocationProviderClient(context)
    }

    private var callback: LocationCallback? = null

    @PluginMethod
    fun hasPermission(call: PluginCall) {
        val fine = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_FINE_LOCATION,
        ) == PackageManager.PERMISSION_GRANTED
        val coarse = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_COARSE_LOCATION,
        ) == PackageManager.PERMISSION_GRANTED
        val res = JSObject()
        res.put("fine", fine)
        res.put("coarse", coarse)
        call.resolve(res)
    }

    @PluginMethod
    fun startStream(call: PluginCall) {
        val intervalMs = call.getInt("intervalMs", 30_000)!!.toLong()
        if (callback != null) {
            call.resolve()
            return
        }
        if (ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.ACCESS_FINE_LOCATION,
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            call.reject("location_permission_denied")
            return
        }
        val req = LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, intervalMs)
            .setMinUpdateIntervalMillis(intervalMs / 2)
            .build()
        val cb = object : LocationCallback() {
            override fun onLocationResult(result: LocationResult) {
                val l = result.lastLocation ?: return
                val obj = JSObject()
                obj.put("lat", l.latitude)
                obj.put("lng", l.longitude)
                obj.put("accuracy", l.accuracy)
                obj.put("speed", if (l.hasSpeed()) l.speed else 0f)
                obj.put("ts", System.currentTimeMillis())
                notifyListeners("location", obj)
            }
        }
        callback = cb
        try {
            client.requestLocationUpdates(req, cb, Looper.getMainLooper())
            call.resolve()
        } catch (e: SecurityException) {
            callback = null
            call.reject("location_permission_denied", e)
        }
    }

    @PluginMethod
    fun stopStream(call: PluginCall) {
        callback?.let { client.removeLocationUpdates(it) }
        callback = null
        call.resolve()
    }
}
