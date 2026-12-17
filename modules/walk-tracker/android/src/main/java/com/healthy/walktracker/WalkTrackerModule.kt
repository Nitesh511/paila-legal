package com.healthy.walktracker

import android.content.Context
import android.location.LocationManager
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** JS side: modules/walk-tracker/index.ts. Permissions are asked from JS (PermissionsAndroid). */
class WalkTrackerModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  private fun store() = WalkStore.get(context)

  override fun definition() = ModuleDefinition {
    Name("HealthyWalkTracker")

    /** False when location is switched off in the phone's settings. */
    Function("isLocationEnabled") {
      val lm = context.getSystemService(Context.LOCATION_SERVICE) as LocationManager
      lm.isProviderEnabled(LocationManager.GPS_PROVIDER)
    }

    Function("start") { walkId: String, startedAt: Double ->
      store().begin(walkId, startedAt.toLong())
      WalkTrackerService.sync(context)
    }

    Function("pause") {
      store().pause(System.currentTimeMillis())
      WalkTrackerService.sync(context)
    }

    Function("resume") {
      store().resume(System.currentTimeMillis())
      WalkTrackerService.sync(context)
    }

    /** Restarts the service if the system stopped it during a walk (call when the app opens). */
    Function("ensureRunning") {
      val s = store().status
      if (s == WalkStore.RECORDING || s == WalkStore.PAUSED) WalkTrackerService.sync(context)
    }

    /** Stops recording. The points stay until clear(), so JS can save them. */
    Function("stop") {
      store().finish(System.currentTimeMillis())
      WalkTrackerService.stop(context)
    }

    Function("clear") {
      WalkTrackerService.stop(context)
      store().clear()
    }

    Function("getState") {
      val s = store()
      mapOf(
        "status" to s.status,
        "walkId" to s.walkId,
        "startedAt" to s.startedAt.toDouble(),
        "activeMs" to s.activeMs().toDouble(),
        "steps" to s.steps,
        "pointCount" to s.count(),
        "segment" to s.segment,
        "error" to s.error,
      )
    }

    Function("getPoints") { from: Int ->
      store().pointsFrom(from)
    }

    Function("setNotificationText") { text: String ->
      store().notificationText = text
      WalkTrackerService.refreshNotification(context)
    }
  }
}
