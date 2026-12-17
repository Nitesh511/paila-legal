import CoreLocation
import CoreMotion
import Foundation

/**
 * Records a walk while the screen is locked (PDF 9.1). Started from the app with "When In Use"
 * permission; `allowsBackgroundLocationUpdates` (needs UIBackgroundModes = location) keeps it going
 * in the background and iOS shows the blue location pill.
 *
 * Same storage model as Android's WalkStore: state in UserDefaults, fixes appended to a CSV file
 * (time,lat,lng,accuracy,altitude,speed,segment), so a walk survives the app being killed.
 * CLLocationManager is only touched on the main thread; the point list is guarded by `lock`.
 */
final class WalkRecorder: NSObject, CLLocationManagerDelegate {
  static let shared = WalkRecorder()

  static let idle = "idle"
  static let recording = "recording"
  static let paused = "paused"
  static let stopped = "stopped"

  private enum K {
    static let status = "healthy_walk_status"
    static let id = "healthy_walk_id"
    static let started = "healthy_walk_started_at"
    static let pausedMs = "healthy_walk_paused_ms"
    static let pausedAt = "healthy_walk_paused_at"
    static let segment = "healthy_walk_segment"
    static let segmentStart = "healthy_walk_segment_start"
    static let steps = "healthy_walk_steps"
    static let error = "healthy_walk_error"
    static let all = [status, id, started, pausedMs, pausedAt, segment, segmentStart, steps, error]
  }

  private let defaults = UserDefaults.standard
  private let lock = NSLock()
  private var cache: [[Double]]?
  private var manager: CLLocationManager? // main thread only
  private let pedometer = CMPedometer()
  private var segmentSteps = 0 // live pedometer count since the segment started (guarded by lock)
  private var permissionWaiters: [(String) -> Void] = []

  private lazy var fileURL: URL = {
    let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    return dir.appendingPathComponent("walk-points.csv")
  }()

  private static func nowMs() -> Double { Date().timeIntervalSince1970 * 1000 }

  // MARK: state

  var status: String { defaults.string(forKey: K.status) ?? Self.idle }
  private var segment: Int { defaults.integer(forKey: K.segment) }

  func activeMs() -> Double {
    let started = defaults.double(forKey: K.started)
    if started == 0 { return 0 }
    let s = status
    let end = (s == Self.paused || s == Self.stopped) ? defaults.double(forKey: K.pausedAt) : Self.nowMs()
    return max(0, end - started - defaults.double(forKey: K.pausedMs))
  }

  func state() -> [String: Any] {
    lock.lock()
    let steps = defaults.integer(forKey: K.steps) + segmentSteps
    let count = points().count
    lock.unlock()
    return [
      "status": status,
      "walkId": defaults.string(forKey: K.id) as Any? ?? NSNull(),
      "startedAt": defaults.double(forKey: K.started),
      "activeMs": activeMs(),
      "steps": steps,
      "pointCount": count,
      "segment": segment,
      "error": defaults.string(forKey: K.error) as Any? ?? NSNull(),
    ]
  }

  // MARK: permission

  /**
   * Any thread. The class method needs no manager (so none is made off the main thread, and no
   * main.sync that could deadlock with the JS thread). Deprecated since iOS 14 but still works.
   */
  func permissionStatus() -> String {
    switch CLLocationManager.authorizationStatus() {
    case .authorizedWhenInUse, .authorizedAlways: return "granted"
    case .denied, .restricted: return "denied"
    default: return "undetermined"
    }
  }

  /** Main thread. Resolves once the user has answered (or at once if they already have). */
  func requestPermission(_ done: @escaping (String) -> Void) {
    let current = permissionStatus()
    if current != "undetermined" {
      done(current)
      return
    }
    permissionWaiters.append(done)
    locationManager().requestWhenInUseAuthorization()
  }

  func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
    let s = permissionStatus()
    if s == "undetermined" { return }
    let waiters = permissionWaiters
    permissionWaiters = []
    waiters.forEach { $0(s) }
    if s == "denied" && status == Self.recording { defaults.set("location-permission", forKey: K.error) }
  }

  // MARK: commands (any thread)

  func start(walkId: String, startedAt: Double) {
    lock.lock()
    try? FileManager.default.removeItem(at: fileURL)
    cache = []
    segmentSteps = 0
    K.all.forEach { defaults.removeObject(forKey: $0) }
    defaults.set(Self.recording, forKey: K.status)
    defaults.set(walkId, forKey: K.id)
    defaults.set(startedAt, forKey: K.started)
    defaults.set(Self.nowMs(), forKey: K.segmentStart)
    lock.unlock()
    DispatchQueue.main.async { self.listen() }
  }

  func pause() {
    guard status == Self.recording else { return }
    // status first, so a late pedometer update cannot add to the steps we are about to commit
    defaults.set(Self.paused, forKey: K.status)
    defaults.set(Self.nowMs(), forKey: K.pausedAt)
    commitSegmentSteps()
    DispatchQueue.main.async { self.stopListening() }
  }

  func resume() {
    guard status == Self.paused else { return }
    let now = Self.nowMs()
    defaults.set(defaults.double(forKey: K.pausedMs) + max(0, now - defaults.double(forKey: K.pausedAt)), forKey: K.pausedMs)
    defaults.set(0, forKey: K.pausedAt)
    defaults.set(segment + 1, forKey: K.segment)
    defaults.set(now, forKey: K.segmentStart)
    defaults.set(Self.recording, forKey: K.status)
    DispatchQueue.main.async { self.listen() }
  }

  /** After the app was killed: iOS does not relaunch us for a walk, so start listening again. */
  func ensureRunning() {
    if status == Self.recording { DispatchQueue.main.async { self.listen() } }
  }

  func stop() {
    let s = status
    guard s == Self.recording || s == Self.paused else { return }
    if s == Self.recording { defaults.set(Self.nowMs(), forKey: K.pausedAt) } // freeze the clock
    defaults.set(Self.stopped, forKey: K.status)
    if s == Self.recording { commitSegmentSteps() }
    DispatchQueue.main.async { self.stopListening() }
  }

  func clear() {
    lock.lock()
    try? FileManager.default.removeItem(at: fileURL)
    cache = []
    segmentSteps = 0
    K.all.forEach { defaults.removeObject(forKey: $0) }
    lock.unlock()
    DispatchQueue.main.async { self.stopListening() }
  }

  /**
   * Adds the steps of the segment that just ended to the total. Live updates arrive a few seconds
   * late, so the last value is committed now and then corrected by an exact query for the segment.
   */
  private func commitSegmentSteps() {
    lock.lock()
    let live = segmentSteps
    defaults.set(defaults.integer(forKey: K.steps) + live, forKey: K.steps)
    segmentSteps = 0
    lock.unlock()
    guard CMPedometer.isStepCountingAvailable() else { return }
    let from = Date(timeIntervalSince1970: defaults.double(forKey: K.segmentStart) / 1000)
    pedometer.queryPedometerData(from: from, to: Date()) { [weak self] data, _ in
      guard let self, let data, self.status != Self.idle else { return }
      let exact = data.numberOfSteps.intValue
      if exact <= live { return }
      self.lock.lock()
      self.defaults.set(self.defaults.integer(forKey: K.steps) + exact - live, forKey: K.steps)
      self.lock.unlock()
    }
  }

  // MARK: listening (main thread)

  private func locationManager() -> CLLocationManager {
    if let m = manager { return m }
    let m = CLLocationManager()
    m.delegate = self
    m.desiredAccuracy = kCLLocationAccuracyBest
    m.distanceFilter = kCLDistanceFilterNone
    m.activityType = .fitness
    m.pausesLocationUpdatesAutomatically = false
    manager = m
    return m
  }

  private static var hasLocationBackgroundMode: Bool {
    let modes = Bundle.main.object(forInfoDictionaryKey: "UIBackgroundModes") as? [String] ?? []
    return modes.contains("location")
  }

  private func listen() {
    guard status == Self.recording else { return }
    let m = locationManager()
    // Setting this without the background mode in Info.plist crashes the app, so check first.
    if Self.hasLocationBackgroundMode {
      m.allowsBackgroundLocationUpdates = true
      m.showsBackgroundLocationIndicator = true
    }
    m.startUpdatingLocation()

    if CMPedometer.isStepCountingAvailable() {
      pedometer.stopUpdates()
      let from = Date(timeIntervalSince1970: defaults.double(forKey: K.segmentStart) / 1000)
      // Counts from the segment start, so steps taken while the app was killed are recovered too.
      pedometer.startUpdates(from: from) { [weak self] data, _ in
        guard let self, let data else { return }
        self.lock.lock()
        if self.status == Self.recording { self.segmentSteps = data.numberOfSteps.intValue }
        self.lock.unlock()
      }
    }
  }

  private func stopListening() {
    manager?.stopUpdatingLocation()
    manager?.allowsBackgroundLocationUpdates = false
    pedometer.stopUpdates()
  }

  func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
    guard status == Self.recording else { return }
    let seg = Double(segment)
    lock.lock()
    defer { lock.unlock() }
    var lines = ""
    _ = points() // load from disk once; then append in place (no copy)
    for loc in locations {
      let row: [Double] = [
        loc.timestamp.timeIntervalSince1970 * 1000,
        loc.coordinate.latitude,
        loc.coordinate.longitude,
        loc.horizontalAccuracy >= 0 ? loc.horizontalAccuracy : .nan,
        loc.verticalAccuracy >= 0 ? loc.altitude : .nan,
        loc.speed >= 0 ? loc.speed : .nan,
        seg,
      ]
      cache?.append(row)
      lines += row.map { $0.isNaN ? "" : String($0) }.joined(separator: ",") + "\n"
    }
    append(lines)
  }

  func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
    if (error as? CLError)?.code == .denied { defaults.set("location-permission", forKey: K.error) }
  }

  // MARK: points (call with lock held)

  private func points() -> [[Double]] {
    if let c = cache { return c }
    var list: [[Double]] = []
    if let text = try? String(contentsOf: fileURL, encoding: .utf8) {
      for line in text.split(separator: "\n") {
        let parts = line.split(separator: ",", omittingEmptySubsequences: false)
        guard parts.count == 7 else { continue }
        let row = parts.map { Double($0) ?? .nan }
        if !row[0].isNaN && !row[1].isNaN && !row[2].isNaN && !row[6].isNaN { list.append(row) }
      }
    }
    cache = list
    return list
  }

  private func append(_ text: String) {
    guard let data = text.data(using: .utf8) else { return }
    if let h = try? FileHandle(forWritingTo: fileURL) {
      defer { try? h.close() }
      _ = try? h.seekToEnd()
      try? h.write(contentsOf: data)
    } else {
      try? data.write(to: fileURL)
    }
  }

  func pointsFrom(_ from: Int) -> [[String: Any]] {
    lock.lock()
    let all = points()
    lock.unlock()
    guard from < all.count else { return [] }
    let opt: (Double) -> Any = { v -> Any in
      if v.isNaN { return NSNull() }
      return v
    }
    return all[max(0, from)...].map { r -> [String: Any] in
      ["t": r[0], "lat": r[1], "lng": r[2], "acc": opt(r[3]), "alt": opt(r[4]), "speed": opt(r[5]), "seg": Int(exactly: r[6]) ?? 0]
    }
  }
}
