package com.healthy.walktracker

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.os.Looper

/**
 * Records a walk while the screen is off (PDF 9.1). A foreground service of type `location`,
 * always started from the app while it is open, so "while using the app" permission is enough.
 * The notification shows a running clock (Android ticks it, no wake-ups) and the distance JS sends.
 *
 * Every start command re-reads WalkStore.status: RECORDING listens to GPS + step chip, PAUSED stops
 * listening but keeps the notification, anything else stops the service.
 */
class WalkTrackerService : Service(), LocationListener, SensorEventListener {
  private lateinit var store: WalkStore
  private var locationManager: LocationManager? = null
  private var sensorManager: SensorManager? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    store = WalkStore.get(this)
    createChannel(this)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    // startForeground() must always come first: a service started with startForegroundService()
    // that stops without calling it makes Android crash the app.
    try {
      val n = buildNotification(this, store)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION)
      } else {
        startForeground(NOTIFICATION_ID, n)
      }
      running = true
      if (store.error?.startsWith("service") == true) store.error = null
    } catch (e: Exception) {
      // E.g. restarted by the system while the app is in the background (not allowed without
      // background location), or permission taken away. The walk stays saved; the app resumes it.
      store.error = "service: ${e.javaClass.simpleName}"
      stopListening()
      stopSelf()
      return START_NOT_STICKY
    }
    when (store.status) {
      WalkStore.RECORDING -> startListening()
      WalkStore.PAUSED -> stopListening()
      else -> {
        stopListening()
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
        return START_NOT_STICKY
      }
    }
    return START_STICKY
  }

  override fun onDestroy() {
    running = false
    stopListening()
    super.onDestroy()
  }

  private fun granted(permission: String) = checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED

  private fun startListening() {
    if (locationManager == null) {
      if (!granted(Manifest.permission.ACCESS_FINE_LOCATION)) {
        store.error = "location-permission"
      } else {
        val lm = getSystemService(Context.LOCATION_SERVICE) as LocationManager
        try {
          lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, GPS_INTERVAL_MS, 0f, this, Looper.getMainLooper())
          locationManager = lm
          store.error = null
        } catch (e: SecurityException) {
          store.error = "location-permission"
        } catch (e: IllegalArgumentException) {
          store.error = "no-gps" // the phone has no GPS provider
        }
      }
    }
    if (sensorManager == null) {
      val allowed = Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || granted(Manifest.permission.ACTIVITY_RECOGNITION)
      val sm = getSystemService(Context.SENSOR_SERVICE) as SensorManager
      val sensor = sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)
      if (allowed && sensor != null) {
        sm.registerListener(this, sensor, SensorManager.SENSOR_DELAY_NORMAL, STEP_BATCH_US)
        sensorManager = sm
      }
    }
  }

  private fun stopListening() {
    locationManager?.removeUpdates(this)
    locationManager = null
    sensorManager?.unregisterListener(this)
    sensorManager = null
  }

  // ---- LocationListener (all four methods: they are abstract before Android 11) ----

  override fun onLocationChanged(location: Location) {
    store.add(location)
  }

  @Deprecated("Deprecated in Android")
  override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) = Unit

  override fun onProviderEnabled(provider: String) {
    if (store.error == "gps-off") store.error = null
  }

  override fun onProviderDisabled(provider: String) {
    store.error = "gps-off" // the user switched location off in quick settings
  }

  // ---- step chip ----

  override fun onSensorChanged(event: SensorEvent) {
    store.onStepTotal(event.values[0])
  }

  override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

  companion object {
    private const val CHANNEL_ID = "healthy_walk"
    private const val NOTIFICATION_ID = 4822
    private const val GPS_INTERVAL_MS = 1_000L
    private const val STEP_BATCH_US = 5_000_000

    /** True while the service is in the foreground (same process). */
    @Volatile private var running = false

    /**
     * Starts the service or makes it re-read the walk state. Call only while the app is open.
     * Never throws: Android 12+ refuses foreground services from the background, Android 14+ also
     * needs the location permission at start; both end up in store.error for the app to show.
     */
    fun sync(context: Context) {
      val store = WalkStore.get(context)
      if (store.status != WalkStore.RECORDING && store.status != WalkStore.PAUSED) return
      if (context.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
        store.error = "location-permission"
        return
      }
      try {
        context.startForegroundService(Intent(context, WalkTrackerService::class.java))
      } catch (e: IllegalStateException) {
        store.error = "service: ${e.javaClass.simpleName}"
      } catch (e: SecurityException) {
        store.error = "service: ${e.javaClass.simpleName}"
      }
    }

    fun stop(context: Context) {
      context.stopService(Intent(context, WalkTrackerService::class.java))
      (context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(NOTIFICATION_ID)
    }

    /** Redraws the notification (new distance text). Safe from the background: it starts nothing. */
    fun refreshNotification(context: Context) {
      val store = WalkStore.get(context)
      if (!running || (store.status != WalkStore.RECORDING && store.status != WalkStore.PAUSED)) return
      createChannel(context)
      (context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager)
        .notify(NOTIFICATION_ID, buildNotification(context, store))
    }

    private fun createChannel(context: Context) {
      val channel = NotificationChannel(CHANNEL_ID, "Walk tracking", NotificationManager.IMPORTANCE_LOW).apply {
        description = "Shows time and distance while Healthy records a walk"
        setShowBadge(false)
      }
      (context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).createNotificationChannel(channel)
    }

    private fun buildNotification(context: Context, store: WalkStore): Notification {
      val paused = store.status == WalkStore.PAUSED
      val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
      val tap = launch?.let {
        PendingIntent.getActivity(context, 1, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
      }
      return Notification.Builder(context, CHANNEL_ID)
        .setSmallIcon(R.drawable.healthy_walk_notification)
        .setContentTitle(if (paused) "Walk paused" else "Walk in progress")
        .setContentText(store.notificationText ?: "Recording your route")
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setCategory(Notification.CATEGORY_SERVICE)
        .apply {
          if (paused) {
            setShowWhen(false)
          } else {
            // Android counts the clock up from `when` by itself
            setShowWhen(true)
            setUsesChronometer(true)
            setWhen(System.currentTimeMillis() - store.activeMs())
          }
          if (tap != null) setContentIntent(tap)
        }
        .build()
    }
  }
}
