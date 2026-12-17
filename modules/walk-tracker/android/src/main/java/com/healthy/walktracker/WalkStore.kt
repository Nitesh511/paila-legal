package com.healthy.walktracker

import android.content.Context
import android.content.SharedPreferences
import android.location.Location
import java.io.File

/**
 * The walk being recorded, kept on disk so it survives the app (or the whole process) being killed.
 *
 * State lives in SharedPreferences; GPS fixes are appended to a CSV file, one line each:
 *   time,lat,lng,accuracy,altitude,speed,segment
 * `segment` goes up by one after every resume, so JS knows not to join the line across a pause.
 * Nothing here filters or measures: the JS side does that (src/features/tracking/geo.ts).
 */
class WalkStore private constructor(context: Context) {
  private val prefs: SharedPreferences = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
  private val file = File(context.filesDir, "walk-points.csv")
  private var cache: MutableList<DoubleArray>? = null

  // ---- state ----

  val status: String get() = prefs.getString(K_STATUS, IDLE) ?: IDLE
  val walkId: String? get() = prefs.getString(K_ID, null)
  val startedAt: Long get() = prefs.getLong(K_STARTED, 0L)
  val pausedMs: Long get() = prefs.getLong(K_PAUSED_MS, 0L)
  val pausedAt: Long get() = prefs.getLong(K_PAUSED_AT, 0L)
  val segment: Int get() = prefs.getInt(K_SEGMENT, 0)
  var notificationText: String?
    get() = prefs.getString(K_TEXT, null)
    set(value) = prefs.edit().putString(K_TEXT, value).apply()
  var error: String?
    get() = prefs.getString(K_ERROR, null)
    set(value) = prefs.edit().putString(K_ERROR, value).apply()

  /** Time spent walking so far (excludes pauses), ms. */
  fun activeMs(now: Long = System.currentTimeMillis()): Long {
    if (startedAt == 0L) return 0L
    val end = if (status == PAUSED || status == STOPPED) pausedAt else now
    return (end - startedAt - pausedMs).coerceAtLeast(0L)
  }

  @Synchronized
  fun begin(id: String, startedAt: Long) {
    file.delete()
    cache = mutableListOf()
    prefs.edit().clear()
      .putString(K_STATUS, RECORDING)
      .putString(K_ID, id)
      .putLong(K_STARTED, startedAt)
      .putFloat(K_STEP_BASE, -1f)
      .commit()
  }

  @Synchronized
  fun pause(now: Long) {
    if (status != RECORDING) return
    prefs.edit().putString(K_STATUS, PAUSED).putLong(K_PAUSED_AT, now).commit()
  }

  @Synchronized
  fun resume(now: Long) {
    if (status != PAUSED) return
    prefs.edit()
      .putString(K_STATUS, RECORDING)
      .putLong(K_PAUSED_MS, pausedMs + (now - pausedAt).coerceAtLeast(0L))
      .putLong(K_PAUSED_AT, 0L)
      .putInt(K_SEGMENT, segment + 1)
      .putFloat(K_STEP_BASE, -1f) // steps taken while paused do not count
      .commit()
  }

  @Synchronized
  fun finish(now: Long) {
    val e = prefs.edit()
    if (status == RECORDING) e.putLong(K_PAUSED_AT, now) // freeze the clock at the stop time
    else if (status == IDLE) return
    e.putString(K_STATUS, STOPPED).commit()
  }

  @Synchronized
  fun clear() {
    file.delete()
    cache = mutableListOf()
    prefs.edit().clear().commit()
  }

  // ---- steps (hardware counter = total since boot) ----

  val steps: Int get() = prefs.getInt(K_STEPS, 0)

  @Synchronized
  fun onStepTotal(total: Float) {
    if (status != RECORDING) return
    val base = prefs.getFloat(K_STEP_BASE, -1f)
    if (base < 0f || total < base) { // first value, or the phone restarted
      prefs.edit().putFloat(K_STEP_BASE, total).apply()
      return
    }
    val delta = (total - base).toInt()
    if (delta in 1..MAX_STEP_DELTA) prefs.edit().putInt(K_STEPS, steps + delta).putFloat(K_STEP_BASE, total).apply()
    else if (delta > MAX_STEP_DELTA) prefs.edit().putFloat(K_STEP_BASE, total).apply() // glitch: skip it
  }

  // ---- points ----

  @Synchronized
  fun add(loc: Location) {
    if (status != RECORDING) return
    val row = doubleArrayOf(
      loc.time.toDouble(),
      loc.latitude,
      loc.longitude,
      if (loc.hasAccuracy()) loc.accuracy.toDouble() else Double.NaN,
      if (loc.hasAltitude()) loc.altitude else Double.NaN,
      if (loc.hasSpeed()) loc.speed.toDouble() else Double.NaN,
      segment.toDouble(),
    )
    points().add(row)
    file.appendText(row.joinToString(",") { if (it.isNaN()) "" else it.toString() } + "\n")
  }

  @Synchronized
  fun count(): Int = points().size

  /** Points from index `from` on, as plain maps for JS. */
  @Synchronized
  fun pointsFrom(from: Int): List<Map<String, Any?>> {
    val all = points()
    if (from >= all.size) return emptyList()
    return all.subList(from.coerceAtLeast(0), all.size).map { r ->
      mapOf(
        "t" to r[0],
        "lat" to r[1],
        "lng" to r[2],
        "acc" to r[3].takeUnless { it.isNaN() },
        "alt" to r[4].takeUnless { it.isNaN() },
        "speed" to r[5].takeUnless { it.isNaN() },
        "seg" to r[6].toInt(),
      )
    }
  }

  private fun points(): MutableList<DoubleArray> {
    cache?.let { return it }
    val list = mutableListOf<DoubleArray>()
    if (file.exists()) {
      file.forEachLine { line ->
        val parts = line.split(",")
        if (parts.size == 7) {
          val row = DoubleArray(7) { i -> parts[i].toDoubleOrNull() ?: Double.NaN }
          if (!row[0].isNaN() && !row[1].isNaN() && !row[2].isNaN()) list.add(row)
        }
      }
    }
    cache = list
    return list
  }

  companion object {
    const val IDLE = "idle"
    const val RECORDING = "recording"
    const val PAUSED = "paused"
    const val STOPPED = "stopped"

    private const val PREFS = "healthy_walk"
    private const val K_STATUS = "status"
    private const val K_ID = "walk_id"
    private const val K_STARTED = "started_at"
    private const val K_PAUSED_MS = "paused_ms"
    private const val K_PAUSED_AT = "paused_at"
    private const val K_SEGMENT = "segment"
    private const val K_STEPS = "steps"
    private const val K_STEP_BASE = "step_base"
    private const val K_TEXT = "notification_text"
    private const val K_ERROR = "error"
    private const val MAX_STEP_DELTA = 2_000

    @Volatile private var instance: WalkStore? = null

    fun get(context: Context): WalkStore =
      instance ?: synchronized(this) { instance ?: WalkStore(context.applicationContext).also { instance = it } }
  }
}
