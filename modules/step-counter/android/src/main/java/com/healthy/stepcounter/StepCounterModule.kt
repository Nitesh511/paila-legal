package com.healthy.stepcounter

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorManager
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** JS side: modules/step-counter/index.ts. */
class StepCounterModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("HealthyStepCounter")

    /** True when the phone has a step-counter chip. */
    Function("isAvailable") {
      val sm = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
      sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) != null
    }

    /** True when the user turned counting on (it restarts by itself after a reboot). */
    Function("isEnabled") {
      StepStore(context).enabled
    }

    /** Starts counting. `seedDay`/`seedSteps` keep steps already shown for today. */
    Function("start") { seedDay: String, seedSteps: Int ->
      val store = StepStore(context)
      if (!store.enabled) store.resetBaseline()
      store.seed(seedDay, seedSteps)
      store.enabled = true
      StepCounterService.start(context)
    }

    Function("stop") {
      StepStore(context).enabled = false
      StepCounterService.stop(context)
    }

    /** Stops counting and deletes every stored day (delete my data). */
    Function("clearData") {
      StepCounterService.stop(context)
      StepStore(context).clearAll()
    }

    /** Steps per day for the given 'YYYY-MM-DD' days. */
    Function("getSteps") { days: List<String> ->
      val store = StepStore(context)
      days.associateWith { store.stepsFor(it) }
    }
  }
}
