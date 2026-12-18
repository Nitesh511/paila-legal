package com.healthy.stepcounter

import android.content.Context
import android.content.SharedPreferences
import android.provider.Settings
import java.time.LocalDate

/**
 * Turns the hardware step counter (a running total since the phone booted) into steps per local day.
 *
 * Each sensor event gives the total since boot. We keep the last total we saw and add the difference
 * to today's bucket, so every step is counted exactly once. After a reboot the total starts again
 * from 0, so the new total itself is the difference.
 */
class StepStore(context: Context) {
  private val appContext = context.applicationContext
  private val prefs: SharedPreferences = appContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  var enabled: Boolean
    get() = prefs.getBoolean(KEY_ENABLED, false)
    set(value) {
      prefs.edit().putBoolean(KEY_ENABLED, value).apply()
    }

  fun stepsFor(day: String): Int = prefs.getInt(DAY_PREFIX + day, 0)

  fun today(): Int = stepsFor(LocalDate.now().toString())

  /** Seeds a day once (e.g. steps already shown before the counter started). Never lowers a value. */
  fun seed(day: String, steps: Int) {
    if (steps > stepsFor(day)) prefs.edit().putInt(DAY_PREFIX + day, steps).apply()
  }

  /**
   * Called with every sensor value. Returns today's total, or -1 when counting is off (a late
   * sensor event after stop / delete my data must not write anything back).
   */
  fun onSensorTotal(total: Float): Int = synchronized(LOCK) { record(total) }

  private fun record(total: Float): Int {
    if (!enabled) return -1
    val raw = total.toLong()
    val boot = bootCount()
    val lastRaw = prefs.getLong(KEY_LAST_RAW, -1L)
    val lastBoot = prefs.getInt(KEY_LAST_BOOT, -1)
    val today = LocalDate.now().toString()
    val editor = prefs.edit()

    val delta: Long = when {
      lastRaw < 0 -> 0L // first value ever: only remember where we start
      boot != lastBoot || raw < lastRaw -> raw // the phone restarted: the counter began again at 0
      else -> raw - lastRaw
    }
    // A huge jump is a sensor glitch, not walking: start again from here without adding it.
    var todayTotal = stepsFor(today)
    if (delta in 1..MAX_DELTA) {
      todayTotal += delta.toInt()
      editor.putInt(DAY_PREFIX + today, todayTotal)
    }
    editor.putLong(KEY_LAST_RAW, raw).putInt(KEY_LAST_BOOT, boot)
    if (prefs.getString(KEY_LAST_PRUNE, null) != today) {
      prune(editor, today)
      editor.putString(KEY_LAST_PRUNE, today)
    }
    editor.apply()
    return todayTotal
  }

  /**
   * Forgets everything: per-day steps, baseline and the enabled flag (delete my data). Locks on the
   * shared LOCK, as the service's sensor events use their own StepStore instance.
   */
  fun clearAll() {
    synchronized(LOCK) { prefs.edit().clear().commit() }
  }

  /** Forget the last sensor total, so the next value is a fresh start (used when counting starts again). */
  fun resetBaseline() {
    prefs.edit().remove(KEY_LAST_RAW).remove(KEY_LAST_BOOT).apply()
  }

  private fun prune(editor: SharedPreferences.Editor, today: String) {
    val oldest = LocalDate.parse(today).minusDays(KEEP_DAYS).toString()
    for (key in prefs.all.keys) {
      if (key.startsWith(DAY_PREFIX) && key.removePrefix(DAY_PREFIX) < oldest) editor.remove(key)
    }
  }

  private fun bootCount(): Int =
    try {
      Settings.Global.getInt(appContext.contentResolver, Settings.Global.BOOT_COUNT)
    } catch (e: Exception) {
      -1
    }

  companion object {
    /** One lock for every StepStore instance (module and service each make their own). */
    private val LOCK = Any()
    private const val PREFS = "healthy_step_counter"
    private const val KEY_ENABLED = "enabled"
    private const val KEY_LAST_RAW = "last_raw"
    private const val KEY_LAST_BOOT = "last_boot"
    private const val KEY_LAST_PRUNE = "last_prune"
    private const val DAY_PREFIX = "day_"
    private const val MAX_DELTA = 100_000L
    private const val KEEP_DAYS = 90L
  }
}
