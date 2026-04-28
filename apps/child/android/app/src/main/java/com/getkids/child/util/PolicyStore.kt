package com.getkids.child.util

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * Tiny SharedPreferences-backed policy cache.
 *
 * The Capacitor JS layer is the source of truth for the policy
 * (it talks to the backend over Socket.io). Native services
 * (AccessibilityService, VPN, ForegroundService) only need the
 * latest snapshot to make local enforcement decisions. The JS
 * layer pushes updates here via [LocationBridgePlugin] /
 * [VpnFilterBridgePlugin] / [AccessibilityBridgePlugin] APIs.
 */
object PolicyStore {
    private const val PREFS = "getkids_policy"
    private const val KEY_BLOCKED_APPS = "blocked_apps"
    private const val KEY_ALLOWED_APPS = "allowed_apps"
    private const val KEY_BLOCKED_DOMAINS = "blocked_domains"
    private const val KEY_ALLOWED_DOMAINS = "allowed_domains"
    private const val KEY_BEDTIME_START = "bedtime_start_min"
    private const val KEY_BEDTIME_END = "bedtime_end_min"
    private const val KEY_DAILY_QUOTA = "daily_quota_minutes"
    private const val KEY_LOCKED = "device_locked"

    private fun prefs(context: Context) =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun setBlockedApps(context: Context, packages: List<String>) {
        prefs(context).edit().putString(KEY_BLOCKED_APPS, JSONArray(packages).toString()).apply()
    }

    fun getBlockedApps(context: Context): Set<String> =
        readStringArray(context, KEY_BLOCKED_APPS).toSet()

    fun setAllowedApps(context: Context, packages: List<String>) {
        prefs(context).edit().putString(KEY_ALLOWED_APPS, JSONArray(packages).toString()).apply()
    }

    fun getAllowedApps(context: Context): Set<String> =
        readStringArray(context, KEY_ALLOWED_APPS).toSet()

    fun setBlockedDomains(context: Context, domains: List<String>) {
        prefs(context).edit().putString(KEY_BLOCKED_DOMAINS, JSONArray(domains).toString()).apply()
    }

    fun getBlockedDomains(context: Context): Set<String> =
        readStringArray(context, KEY_BLOCKED_DOMAINS).toSet()

    fun setAllowedDomains(context: Context, domains: List<String>) {
        prefs(context).edit().putString(KEY_ALLOWED_DOMAINS, JSONArray(domains).toString()).apply()
    }

    fun getAllowedDomains(context: Context): Set<String> =
        readStringArray(context, KEY_ALLOWED_DOMAINS).toSet()

    fun setBedtime(context: Context, startMin: Int?, endMin: Int?) {
        prefs(context).edit()
            .putInt(KEY_BEDTIME_START, startMin ?: -1)
            .putInt(KEY_BEDTIME_END, endMin ?: -1)
            .apply()
    }

    fun getBedtime(context: Context): Pair<Int, Int>? {
        val s = prefs(context).getInt(KEY_BEDTIME_START, -1)
        val e = prefs(context).getInt(KEY_BEDTIME_END, -1)
        if (s < 0 || e < 0) return null
        return s to e
    }

    fun setDailyQuotaMinutes(context: Context, q: Int?) {
        prefs(context).edit().putInt(KEY_DAILY_QUOTA, q ?: -1).apply()
    }

    fun getDailyQuotaMinutes(context: Context): Int? {
        val q = prefs(context).getInt(KEY_DAILY_QUOTA, -1)
        return if (q < 0) null else q
    }

    fun setLocked(context: Context, locked: Boolean) {
        prefs(context).edit().putBoolean(KEY_LOCKED, locked).apply()
    }

    fun isLocked(context: Context): Boolean =
        prefs(context).getBoolean(KEY_LOCKED, false)

    private fun readStringArray(context: Context, key: String): List<String> {
        val raw = prefs(context).getString(key, null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).map { arr.getString(it) }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun toJson(context: Context): JSONObject {
        val p = prefs(context)
        val obj = JSONObject()
        obj.put("blockedApps", JSONArray(getBlockedApps(context).toList()))
        obj.put("allowedApps", JSONArray(getAllowedApps(context).toList()))
        obj.put("blockedDomains", JSONArray(getBlockedDomains(context).toList()))
        obj.put("allowedDomains", JSONArray(getAllowedDomains(context).toList()))
        obj.put("bedtimeStartMin", p.getInt(KEY_BEDTIME_START, -1))
        obj.put("bedtimeEndMin", p.getInt(KEY_BEDTIME_END, -1))
        obj.put("dailyQuotaMinutes", p.getInt(KEY_DAILY_QUOTA, -1))
        obj.put("locked", isLocked(context))
        return obj
    }
}
