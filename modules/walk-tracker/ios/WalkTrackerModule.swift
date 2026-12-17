import CoreLocation
import ExpoModulesCore

/** JS side: modules/walk-tracker/index.ts. Same API as the Android module (setNotificationText is a no-op). */
public class WalkTrackerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("HealthyWalkTracker")

    Function("isLocationEnabled") { () -> Bool in
      CLLocationManager.locationServicesEnabled()
    }

    Function("getPermission") { () -> String in
      WalkRecorder.shared.permissionStatus()
    }

    AsyncFunction("requestPermission") { (promise: Promise) in
      WalkRecorder.shared.requestPermission { promise.resolve($0) }
    }.runOnQueue(.main)

    Function("start") { (walkId: String, startedAt: Double) in
      WalkRecorder.shared.start(walkId: walkId, startedAt: startedAt)
    }

    Function("pause") {
      WalkRecorder.shared.pause()
    }

    Function("resume") {
      WalkRecorder.shared.resume()
    }

    Function("ensureRunning") {
      WalkRecorder.shared.ensureRunning()
    }

    Function("stop") {
      WalkRecorder.shared.stop()
    }

    Function("clear") {
      WalkRecorder.shared.clear()
    }

    Function("getState") { () -> [String: Any] in
      WalkRecorder.shared.state()
    }

    Function("getPoints") { (from: Int) -> [[String: Any]] in
      WalkRecorder.shared.pointsFrom(from)
    }

    Function("setNotificationText") { (_: String) in
      // iOS shows the blue location pill instead of a notification.
    }
  }
}
