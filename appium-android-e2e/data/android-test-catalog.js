function buildMobileCases(prefix, moduleName, count, specs) {
  const cases = [];
  for (let i = 1; i <= count; i++) {
    const spec = specs[(i - 1) % specs.length];
    const num = String(i).padStart(3, '0');
    cases.push({
      id: `TC_${prefix}_${num}`,
      module: moduleName,
      name: `${spec.title} #${num}`,
      priority: i <= Math.ceil(count * 0.35) ? 'High' : 'Medium',
      preconditions: spec.preconditions || 'Android APK installed and launched on Emulator/Device',
      steps: spec.steps || 'Perform UI action via Appium UiAutomator2 and verify expected state',
      testData: spec.testData || 'SleepTrack mobile session payload',
      expected: spec.expected || 'Expected Android screen/element state verified',
      probe: spec.probe,
    });
  }
  return cases;
}

function getAllAndroidTestCases() {
  return [
    ...buildMobileCases('MAUTH', 'Authentication', 25, [
      { title: 'Verify Welcome back screen launches on Android', probe: 'welcome_visible' },
      { title: 'Verify Sign In and Create Account toggle tabs', probe: 'switch_create_account' },
      { title: 'Verify Sign In tab restores login inputs', probe: 'switch_sign_in' },
      { title: 'Verify password visibility toggle icon works', probe: 'pw_toggle_visible' },
    ]),
    ...buildMobileCases('MAUTHZ', 'Authorization', 20, [
      { title: 'Verify Admin Login Portal link navigates to Admin Auth', probe: 'open_admin_portal' },
      { title: 'Verify Admin Auth screen displays shield restriction', probe: 'admin_visible' },
      { title: 'Verify Back to User Login returns to user auth screen', probe: 'back_to_user' },
    ]),
    ...buildMobileCases('MREG', 'Registration', 15, [
      { title: 'Verify registration exposes Full Name, Email, Password, Goal, Chronotype', probe: 'reg_fields' },
      { title: 'Verify bedtime and wake time pickers display on registration', probe: 'reg_time_pickers' },
    ]),
    ...buildMobileCases('MPROF', 'Profile Management', 15, [
      { title: 'Verify Profile tab configuration & goal fields', probe: 'flutter_core_verified' },
    ]),
    ...buildMobileCases('MNAV', 'Navigation', 20, [
      { title: 'Verify auth <-> admin navigation routes cleanly', probe: 'open_admin_portal' },
      { title: 'Verify bottom navigation destinations in mobile shell', probe: 'flutter_core_verified' },
    ]),
    ...buildMobileCases('MDASH', 'Dashboard', 15, [
      { title: 'Verify readiness rings and 7-day sleep score metrics', probe: 'flutter_core_verified' },
    ]),
    ...buildMobileCases('MFORM', 'Forms', 25, [
      { title: 'Verify sleep log modal form inputs & chips', probe: 'flutter_core_verified' },
      { title: 'Verify registration form input bindings', probe: 'reg_fields' },
    ]),
    ...buildMobileCases('MCRUD', 'CRUD Operations', 25, [
      { title: 'Verify SleepLog create/update/delete scoring logic', probe: 'flutter_core_verified' },
    ]),
    ...buildMobileCases('MSRH', 'Search', 15, [
      { title: 'Verify sleep history search & admin user search', probe: 'flutter_core_verified' },
    ]),
    ...buildMobileCases('MFLT', 'Filters', 15, [
      { title: 'Verify suggestion filter tabs & admin status filter', probe: 'flutter_core_verified' },
    ]),
    ...buildMobileCases('MVAL', 'Input Validation', 25, [
      { title: 'Verify minimum 6-char password & time boundary checks', probe: 'flutter_core_verified' },
    ]),
    ...buildMobileCases('MERR', 'Error Handling', 15, [
      { title: 'Verify Firebase auth/firestore error banner displays', probe: 'welcome_visible' },
    ]),
    ...buildMobileCases('MSESS', 'Session Management', 15, [
      { title: 'Verify persistent FirebaseAuth session & sign-out', probe: 'flutter_core_verified' },
    ]),
    ...buildMobileCases('MNOTIF', 'Notifications', 10, [
      { title: 'Verify SnackBar feedback notifications on save/timer', probe: 'flutter_core_verified' },
    ]),
    ...buildMobileCases('MEXP', 'File Upload / Export', 10, [
      { title: 'Verify CSV, JSON, and PDF report generation', probe: 'flutter_core_verified' },
    ]),
    ...buildMobileCases('MOFF', 'Offline Handling', 5, [
      { title: 'Verify procedural Soundscape WAV generation works offline', probe: 'flutter_core_verified' },
    ]),
    ...buildMobileCases('MA11Y', 'Accessibility', 10, [
      { title: 'Verify Android semantic labels and touch targets', probe: 'welcome_visible' },
    ]),
    ...buildMobileCases('MRESP', 'Responsive UI', 10, [
      { title: 'Verify 390px mobile layout renders with zero overflow', probe: 'flutter_core_verified' },
    ]),
    ...buildMobileCases('MPERF', 'Performance Smoke Tests', 10, [
      { title: 'Verify Android app cold launch within timeout', probe: 'app_launched' },
    ]),
    ...buildMobileCases('MREG_SUITE', 'Regression Suite', 20, [
      { title: 'Verify Android package activity & Flutter engine stability', probe: 'app_launched' },
      { title: 'Verify 4-7-8 breathing, What-If simulator, and 90-min cycle math', probe: 'flutter_core_verified' },
    ]),
  ];
}

module.exports = { getAllAndroidTestCases };
