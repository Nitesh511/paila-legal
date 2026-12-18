package com.healthy.stepcounter

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import android.os.IBinder
import android.os.SystemClock
import java.text.NumberFormat

/**
 * Keeps the phone's step-counter chip switched on so it counts all day, even when the app is closed.
 * The chip does the counting (very low battery use); Android only lets an app keep it on from a
 * foreground service, which must show a notification. The notification shows today's steps.
 */
class StepCounterService : Service(), SensorEventListener {
  private lateinit var store: StepStore
  private var sensorManager: SensorManager? = null
  private var lastNotified = -1
  private var lastNotifiedAt = 0L

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    store = StepStore(this)
    createChannel()
    try {
      goForeground(store.today())
    } catch (e: Exception) {
      // Not allowed to run (e.g. Physical activity permission was taken away): stop quietly.
      store.enabled = false
      stopSelf()
      return
    }
    val sm = getSystemService(Context.SENSOR_SERVICE) as SensorManager
    val sensor = sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)
    if (sensor == null) {
      store.enabled = false
      stopSelf()
      return
    }
    // Let the chip batch steps for up to a minute while the screen is off: fewer wake-ups, same count.
    sm.registerListener(this, sensor, SensorManager.SENSOR_DELAY_NORMAL, MAX_BATCH_US)
    sensorManager = sm
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int = START_STICKY

  override fun onDestroy() {
    sensorManager?.unregisterListener(this)
    sensorManager = null
    super.onDestroy()
  }

  override fun onSensorChanged(event: SensorEvent) {
    val today = store.onSensorTotal(event.values[0])
    if (today < 0) return // counting was switched off; the service is on its way down
    val now = SystemClock.elapsedRealtime()
    if (today != lastNotified && now - lastNotifiedAt > NOTIFY_GAP_MS) {
      lastNotified = today
      lastNotifiedAt = now
      notificationManager().notify(NOTIFICATION_ID, buildNotification(today))
    }
  }

  override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

  private fun goForeground(steps: Int) {
    val notification = buildNotification(steps)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH)
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
  }

  private fun buildNotification(steps: Int): Notification {
    val launch = packageManager.getLaunchIntentForPackage(packageName)
    val tap = launch?.let {
      PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }
    return Notification.Builder(this, CHANNEL_ID)
      .setSmallIcon(R.drawable.healthy_step_notification)
      .setContentTitle("${NumberFormat.getIntegerInstance().format(steps)} steps today")
      .setContentText("Counting your steps")
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setShowWhen(false)
      .setCategory(Notification.CATEGORY_STATUS)
      .apply { if (tap != null) setContentIntent(tap) }
      .build()
  }

  private fun createChannel() {
    val channel = NotificationChannel(CHANNEL_ID, "Step counter", NotificationManager.IMPORTANCE_LOW).apply {
      description = "Shows today's steps while Healthy counts them"
      setShowBadge(false)
    }
    notificationManager().createNotificationChannel(channel)
  }

  private fun notificationManager() = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  companion object {
    private const val CHANNEL_ID = "healthy_step_counter"
    private const val NOTIFICATION_ID = 4821
    private const val MAX_BATCH_US = 60_000_000
    private const val NOTIFY_GAP_MS = 10_000L

    fun start(context: Context) {
      context.startForegroundService(Intent(context, StepCounterService::class.java))
    }

    fun stop(context: Context) {
      context.stopService(Intent(context, StepCounterService::class.java))
    }
  }
}
