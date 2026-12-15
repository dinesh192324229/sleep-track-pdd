function buildCategoryCases(prefix, moduleName, count, specs) {
  const cases = [];
  for (let i = 1; i <= count; i++) {
    const spec = specs[(i - 1) % specs.length];
    const num = String(i).padStart(3, '0');
    cases.push({
      id: `TC_${prefix}_${num}`,
      module: moduleName,
      name: `${spec.title} #${num}`,
      priority: spec.priority || (i <= Math.ceil(count * 0.3) ? 'High' : 'Medium'),
      preconditions: spec.preconditions || 'Live GitHub Pages deployment reachable',
      steps: spec.steps || 'Open BASE_URL in Headless Chrome and verify behavior',
      expected: spec.expected || 'Expected state and DOM assertions pass',
      checkType: spec.checkType,
      arg: spec.arg,
    });
  }
  return cases;
}

function getAllWebTestCases() {
  return [
    ...buildCategoryCases('AUTH', 'Authentication', 25, [
      { title: 'Verify login view loads at BASE_URL', checkType: 'auth_visible', expected: 'Login form and tabs visible' },
      { title: 'Verify Sign In tab active by default', checkType: 'login_tab_active', expected: 'tab-login has active class' },
      { title: 'Verify Create Account tab switches to registration form', checkType: 'switch_register', expected: 'register-form visible' },
      { title: 'Verify Sign In tab switches back to login form', checkType: 'switch_login', expected: 'login-form visible' },
      { title: 'Verify login password toggle unmasks password', checkType: 'toggle_login_pw', expected: 'type switches password <-> text' },
      { title: 'Verify register password toggle unmasks password', checkType: 'toggle_reg_pw', expected: 'type switches password <-> text' },
      { title: 'Verify Forgot Password prompts when email empty', checkType: 'forgot_pw_empty', expected: 'Toast message asks for email' },
      { title: 'Verify Firebase config loaded for sleep-track-8ef0a', checkType: 'firebase_cfg', expected: 'sleep-track-8ef0a active' },
    ]),
    ...buildCategoryCases('AUTHZ', 'Authorization', 25, [
      { title: 'Verify unauthenticated app-view remains hidden', checkType: 'app_hidden_unauth', expected: 'app-view has hidden class' },
      { title: 'Verify Admin Portal separate login screen loads', checkType: 'admin_auth_visible', expected: 'admin-auth-view visible' },
      { title: 'Verify unauthenticated admin-app-view remains hidden', checkType: 'admin_app_hidden', expected: 'admin-app-view has hidden class' },
      { title: 'Verify Admin shield badge enforces role notice', checkType: 'admin_shield', expected: 'Administrator Access Only displayed' },
    ]),
    ...buildCategoryCases('NAV', 'Navigation', 20, [
      { title: 'Verify Admin Portal link navigates to admin.html', checkType: 'nav_to_admin', expected: 'URL ends with admin.html' },
      { title: 'Verify Back to User Login link returns to index.html', checkType: 'nav_admin_to_user', expected: 'URL returns to user login' },
      { title: 'Verify all 6 sidebar nav items exist in DOM', checkType: 'nav_items_exist', expected: '6 .nav-item elements present' },
      { title: 'Verify topbar actions & modal triggers exist in DOM', checkType: 'topbar_controls', expected: 'Report, timer, and Log Sleep buttons present' },
    ]),
    ...buildCategoryCases('UI', 'UI Validation', 30, [
      { title: 'Verify SleepTrack document title rendered', checkType: 'doc_title', expected: 'Title includes SleepTrack' },
      { title: 'Verify aurora canvas ambient backdrop exists', checkType: 'aurora_present', expected: '.aurora-canvas with 3 blobs' },
      { title: 'Verify login hero artwork loads with naturalWidth > 0', checkType: 'hero_img_loaded', expected: 'Image loaded cleanly' },
      { title: 'Verify floating preview stats show SleepTrack metrics', checkType: 'preview_stats', expected: '4 preview metrics rendered' },
      { title: 'Verify glassmorphism stylesheet applied (dark background)', checkType: 'dark_bg_css', expected: 'Computed body bg is #050814' },
    ]),
    ...buildCategoryCases('FORM', 'Forms', 30, [
      { title: 'Verify login email & password inputs accept input', checkType: 'login_inputs_type', expected: 'Inputs reflect entered values' },
      { title: 'Verify registration form includes goal hours & wake time', checkType: 'reg_goal_fields', expected: 'reg-target-hours and reg-waketime present' },
      { title: 'Verify sleep log modal contains timing & restfulness fields', checkType: 'sleep_modal_fields', expected: 'Date, bedtime, waketime, restfulness fields present' },
      { title: 'Verify profile form includes chronotype & caffeine cutoff', checkType: 'profile_form_fields', expected: 'prof-chronotype and prof-caffeine present' },
      { title: 'Verify wind-down routine add form exists', checkType: 'routine_form_fields', expected: 'add-routine-form present' },
    ]),
    ...buildCategoryCases('CRUD', 'CRUD Operations', 35, [
      { title: 'Verify SleepEngine analyzeSleepEntry computes valid score', checkType: 'engine_analyze', expected: 'Score between 10 and 100, 100% stages' },
      { title: 'Verify SleepEngine computeDashboardMetrics aggregates 7d averages', checkType: 'engine_metrics', expected: 'avgScore and sleepDebt7dMins computed' },
      { title: 'Verify SleepEngine computeFactorCorrelations detects habit deltas', checkType: 'engine_correlations', expected: 'Correlations array returned' },
      { title: 'Verify SuggestionEngine generateSuggestions ranks priorities', checkType: 'engine_suggestions', expected: 'Prioritized suggestions returned' },
      { title: 'Verify SleepEngine generateNightHypnogram outputs ultradian cycles', checkType: 'engine_hypnogram', expected: 'Hypnogram segments generated' },
    ]),
    ...buildCategoryCases('VAL', 'Input Validation', 25, [
      { title: 'Verify login email input has required & type=email', checkType: 'attr_login_email', expected: 'required and email type enforced' },
      { title: 'Verify register password enforces minlength=6', checkType: 'attr_reg_pw_min', expected: 'minlength=6 attribute present' },
      { title: 'Verify register target hours enforces min=5 max=11', checkType: 'attr_reg_hours_bounds', expected: 'min=5 and max=11 present' },
      { title: 'Verify SleepEngine rejects invalid HH:MM time strings', checkType: 'engine_invalid_time', expected: 'Throws Invalid time error' },
    ]),
    ...buildCategoryCases('ERR', 'Error Handling', 15, [
      { title: 'Verify invalid credentials trigger visible login error banner', checkType: 'invalid_login_error', expected: 'login-error visible or auth error caught' },
      { title: 'Verify browser console has zero uncaught JS syntax/module errors', checkType: 'no_console_severe', expected: '0 SEVERE console errors' },
    ]),
    ...buildCategoryCases('SESS', 'Session Management', 15, [
      { title: 'Verify FirebaseAuth module loads from gstatic CDN', checkType: 'firebase_cdn_ok', expected: 'firebase-adapter.js exports firebaseBackend' },
      { title: 'Verify sign-out and session clear hooks exist', checkType: 'logout_btn_exists', expected: 'logout-btn and admin-logout-btn exist' },
    ]),
    ...buildCategoryCases('EXPORT', 'File Upload / Export', 15, [
      { title: 'Verify CSV and JSON export buttons exist in History', checkType: 'export_btns_exist', expected: 'export-csv-btn and export-json-btn present' },
      { title: 'Verify Clinical Sleep Report print modal exists', checkType: 'report_modal_exists', expected: 'report-modal and print-report-btn present' },
    ]),
    ...buildCategoryCases('A11Y', 'Accessibility', 15, [
      { title: 'Verify every visible auth input has an associated label', checkType: 'a11y_labels', expected: 'All visible inputs labeled' },
      { title: 'Verify images have descriptive non-empty alt attributes', checkType: 'a11y_img_alt', expected: 'All img tags have alt text' },
      { title: 'Verify modals define role=dialog and aria-modal=true', checkType: 'a11y_modal_roles', expected: 'Dialog ARIA attributes present' },
    ]),
    ...buildCategoryCases('RESP', 'Responsive Design', 15, [
      { title: 'Verify mobile viewport (390x844) has no horizontal overflow', checkType: 'resp_mobile', expected: 'scrollWidth <= innerWidth' },
      { title: 'Verify tablet viewport (768x1024) has no horizontal overflow', checkType: 'resp_tablet', expected: 'scrollWidth <= innerWidth' },
      { title: 'Verify desktop viewport (1440x900) shows split-screen pane', checkType: 'resp_desktop', expected: 'auth-visual-pane visible without overflow' },
    ]),
    ...buildCategoryCases('PERF', 'Performance Smoke Tests', 15, [
      { title: 'Verify main page load completes under 5000ms', checkType: 'perf_load_time', expected: 'Navigation loadEventEnd < 5000ms' },
      { title: 'Verify CSS & JS assets return HTTP 200', checkType: 'perf_assets_200', expected: 'HTTP 200 for core assets' },
    ]),
    ...buildCategoryCases('REG', 'Regression', 20, [
      { title: 'Verify 90-minute cycle calculator computes 4/5/6 cycle windows', checkType: 'engine_cycles', expected: '5 cycles for 07:00 w/ 15m -> 23:15' },
      { title: 'Verify circadian schedule builds 7 biological anchors', checkType: 'engine_circadian', expected: '7 anchors returned' },
      { title: 'Verify sleep debt recovery plan calculates streak & badges', checkType: 'engine_recovery', expected: '4 milestone badges returned' },
      { title: 'Verify SoundscapeEngine presets & channels defined in soundscape.js', checkType: 'soundscape_module', expected: 'SoundscapeEngine class exports start/stop' },
      { title: 'Verify 4-7-8 guided breathing orb controls exist in DOM', checkType: 'breathing_dom', expected: 'breathing-orb and breathing-toggle-btn present' },
    ]),
  ];
}

module.exports = { getAllWebTestCases };
