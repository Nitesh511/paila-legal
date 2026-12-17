Pod::Spec.new do |s|
  s.name           = 'HealthyWalkTracker'
  s.version        = '1.0.0'
  s.summary        = 'Records GPS walks in the background with When In Use permission.'
  s.description    = 'Local Expo module of the Healthy app: CLLocationManager + CMPedometer walk recorder.'
  s.license        = 'MIT'
  s.author         = 'Healthy'
  s.homepage       = 'https://example.invalid/healthy'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'CoreLocation', 'CoreMotion'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
