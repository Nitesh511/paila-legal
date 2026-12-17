package com.healthy.stepcounter

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Starts counting again after the phone restarts or the app is updated (if the user turned it on). */
class StepCounterBootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.action
    if (action != Intent.ACTION_BOOT_COMPLETED && action != Intent.ACTION_MY_PACKAGE_REPLACED) return
    if (!StepStore(context).enabled) return
    try {
      StepCounterService.start(context)
    } catch (e: Exception) {
      // Android may refuse a start in rare cases; the app starts it again when it is opened.
    }
  }
}
