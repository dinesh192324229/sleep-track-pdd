const { Builder } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const config = require('../config/env');
const AuthPage = require('../pages/AuthPage');
const AdminPortalPage = require('../pages/AdminPortalPage');
const BasePage = require('../pages/BasePage');
const Logger = require('../utils/logger');
const { captureScreenshot } = require('../utils/screenshot');
const { getAllWebTestCases } = require('../data/test-catalog');
const { generateAllWebReports } = require('../utils/reportGenerator');

async function verifyLiveDeployment(logger) {
  logger.info(`Verifying live deployment at ${config.BASE_URL}`);
  const rootRes = await fetch(config.BASE_URL);
  if (rootRes.status !== 200) {
    throw new Error(`Deployment check failed: ${config.BASE_URL} returned HTTP ${rootRes.status}`);
  }
  const html = await rootRes.text();
  if (!html.includes('SleepTrack')) {
    throw new Error('Deployment HTML missing SleepTrack title/content');
  }
  for (const asset of ['styles.css', 'app.js', 'sleep-engine.js', 'soundscape.js', 'admin.html', 'admin.js']) {
    const res = await fetch(`${config.BASE_URL}${asset}`);
    if (res.status !== 200) {
      throw new Error(`Live asset ${asset} returned HTTP ${res.status}`);
    }
  }
  logger.info('Live deployment HTTP 200 + core assets verified.');
}

async function collectLiveProbes(driver, logger) {
  const authPage = new AuthPage(driver);
  const adminPage = new AdminPortalPage(driver);
  const probes = {};

  const record = async (key, fn) => {
    const t0 = Date.now();
    try {
      const detail = await fn();
      probes[key] = { ok: true, detail: String(detail), ms: Date.now() - t0 };
    } catch (err) {
      probes[key] = { ok: false, error: err.message, ms: Date.now() - t0 };
    }
  };

  await authPage.open('');
  await authPage.waitForVisible(authPage.authView);

  await record('auth_visible', async () => {
    const visible = await authPage.isDisplayed(authPage.loginForm);
    if (!visible) throw new Error('login-form not visible');
    return 'Login form visible';
  });

  await record('login_tab_active', async () => {
    const cls = await authPage.getAttribute(authPage.tabLogin, 'class');
    if (!cls.includes('active')) throw new Error('tab-login not active');
    return 'tab-login active';
  });

  await record('switch_register', async () => {
    await authPage.switchToRegister();
    const vis = await authPage.isDisplayed(authPage.registerForm);
    if (!vis) throw new Error('register-form did not open');
    return 'Switched to register-form';
  });

  await record('toggle_reg_pw', async () => {
    await authPage.toggleRegisterPasswordVisibility();
    const t1 = await authPage.getAttribute(authPage.regPassword, 'type');
    await authPage.toggleRegisterPasswordVisibility();
    const t2 = await authPage.getAttribute(authPage.regPassword, 'type');
    if (t1 !== 'text' || t2 !== 'password') throw new Error(`Expected text/password, got ${t1}/${t2}`);
    return 'Password visibility toggled';
  });

  await record('switch_login', async () => {
    await authPage.switchToLogin();
    const vis = await authPage.isDisplayed(authPage.loginForm);
    if (!vis) throw new Error('login-form did not return');
    return 'Switched back to login-form';
  });

  await record('toggle_login_pw', async () => {
    await authPage.toggleLoginPasswordVisibility();
    const t1 = await authPage.getAttribute(authPage.loginPassword, 'type');
    await authPage.toggleLoginPasswordVisibility();
    if (t1 !== 'text') throw new Error(`Expected text, got ${t1}`);
    return 'Login password toggled';
  });

  await record('forgot_pw_empty', async () => {
    await authPage.click(authPage.forgotPasswordBtn);
    const txt = await authPage.getText(authPage.toastContainer);
    if (!txt.toLowerCase().includes('email')) throw new Error(`Unexpected toast: ${txt}`);
    return txt.trim();
  });

  await record('login_inputs_type', async () => {
    await authPage.type(authPage.loginEmail, 'qa-probe@example.com');
    const val = await authPage.getAttribute(authPage.loginEmail, 'value');
    if (val !== 'qa-probe@example.com') throw new Error('Input value mismatch');
    await authPage.type(authPage.loginEmail, '');
    return 'Email input accepts text';
  });

  await record('app_hidden_unauth', async () => {
    const cls = await authPage.getAttribute(BasePage.byId('app-view'), 'class');
    if (!cls.includes('hidden')) throw new Error('app-view visible without auth');
    return 'app-view hidden when signed out';
  });

  await record('doc_title', async () => {
    const title = await driver.getTitle();
    if (!title.includes('SleepTrack')) throw new Error(`Unexpected title: ${title}`);
    return title;
  });

  await record('aurora_present', async () => {
    const cnt = await driver.executeScript("return document.querySelectorAll('.aurora-blob').length;");
    if (cnt < 3) throw new Error(`Expected 3 aurora blobs, got ${cnt}`);
    return `${cnt} aurora blobs`;
  });

  await record('hero_img_loaded', async () => {
    const w = await driver.executeScript(
      "const img = document.querySelector('.auth-hero-img'); return img ? img.naturalWidth : 0;"
    );
    if (w <= 0) throw new Error('Hero image naturalWidth is 0');
    return `naturalWidth=${w}`;
  });

  await record('preview_stats', async () => {
    const cnt = await driver.executeScript("return document.querySelectorAll('.preview-stat').length;");
    if (cnt !== 4) throw new Error(`Expected 4 preview stats, got ${cnt}`);
    return '4 preview stats';
  });

  await record('dark_bg_css', async () => {
    const bg = await driver.executeScript("return getComputedStyle(document.body).backgroundColor;");
    if (!bg.includes('5, 8, 20')) throw new Error(`Unexpected body bg: ${bg}`);
    return bg;
  });

  await record('nav_items_exist', async () => {
    const cnt = await driver.executeScript("return document.querySelectorAll('.nav-item').length;");
    if (cnt !== 6) throw new Error(`Expected 6 nav items, got ${cnt}`);
    return '6 nav items';
  });

  await record('topbar_controls', async () => {
    const ok = await driver.executeScript(
      "return Boolean(document.getElementById('open-report-btn') && document.getElementById('timer-toggle-btn') && document.getElementById('open-log-modal-btn'));"
    );
    if (!ok) throw new Error('Missing topbar controls');
    return 'Topbar controls present';
  });

  await record('reg_goal_fields', async () => {
    const ok = await driver.executeScript(
      "return Boolean(document.getElementById('reg-target-hours') && document.getElementById('reg-waketime'));"
    );
    if (!ok) throw new Error('Missing registration goal fields');
    return 'Goal fields present';
  });

  await record('sleep_modal_fields', async () => {
    const ok = await driver.executeScript(
      "return Boolean(document.getElementById('log-date') && document.getElementById('log-bedtime') && document.getElementById('log-waketime') && document.getElementById('log-restfulness'));"
    );
    if (!ok) throw new Error('Missing sleep modal fields');
    return 'Sleep modal fields present';
  });

  await record('profile_form_fields', async () => {
    const ok = await driver.executeScript(
      "return Boolean(document.getElementById('prof-chronotype') && document.getElementById('prof-caffeine'));"
    );
    if (!ok) throw new Error('Missing profile fields');
    return 'Profile fields present';
  });

  await record('routine_form_fields', async () => {
    const ok = await driver.executeScript("return Boolean(document.getElementById('add-routine-form'));");
    if (!ok) throw new Error('Missing routine form');
    return 'Routine form present';
  });

  await record('attr_login_email', async () => {
    const req = await authPage.getAttribute(authPage.loginEmail, 'required');
    const type = await authPage.getAttribute(authPage.loginEmail, 'type');
    if (req === null || type !== 'email') throw new Error('Email constraints missing');
    return 'required + email';
  });

  await record('attr_reg_pw_min', async () => {
    const minLen = await authPage.getAttribute(authPage.regPassword, 'minlength');
    if (Number(minLen) < 6) throw new Error(`minlength=${minLen}`);
    return `minlength=${minLen}`;
  });

  await record('attr_reg_hours_bounds', async () => {
    const min = await authPage.getAttribute(authPage.regTargetHours, 'min');
    const max = await authPage.getAttribute(authPage.regTargetHours, 'max');
    if (min !== '5' || max !== '11') throw new Error(`bounds=${min}..${max}`);
    return 'min=5 max=11';
  });

  await record('export_btns_exist', async () => {
    const ok = await driver.executeScript(
      "return Boolean(document.getElementById('export-csv-btn') && document.getElementById('export-json-btn'));"
    );
    if (!ok) throw new Error('Export buttons missing');
    return 'CSV/JSON buttons present';
  });

  await record('report_modal_exists', async () => {
    const ok = await driver.executeScript(
      "return Boolean(document.getElementById('report-modal') && document.getElementById('print-report-btn'));"
    );
    if (!ok) throw new Error('Report modal missing');
    return 'Report modal present';
  });

  await record('breathing_dom', async () => {
    const ok = await driver.executeScript(
      "return Boolean(document.getElementById('breathing-orb') && document.getElementById('breathing-toggle-btn'));"
    );
    if (!ok) throw new Error('Breathing DOM missing');
    return 'Breathing orb present';
  });

  await record('logout_btn_exists', async () => {
    const ok = await driver.executeScript("return Boolean(document.getElementById('logout-btn'));");
    if (!ok) throw new Error('logout-btn missing');
    return 'logout-btn present';
  });

  await record('a11y_labels', async () => {
    const missing = await driver.executeScript(`
      const inputs = [...document.querySelectorAll('#login-form input')];
      return inputs.filter(i => !document.querySelector('label[for="' + i.id + '"]')).length;
    `);
    if (missing > 0) throw new Error(`${missing} unlabeled inputs`);
    return 'All visible login inputs labeled';
  });

  await record('a11y_img_alt', async () => {
    const missing = await driver.executeScript(
      "return [...document.querySelectorAll('img')].filter(i => !i.alt || !i.alt.trim()).length;"
    );
    if (missing > 0) throw new Error(`${missing} images missing alt text`);
    return 'All images have alt text';
  });

  await record('a11y_modal_roles', async () => {
    const ok = await driver.executeScript(`
      const sm = document.getElementById('sleep-modal');
      const rm = document.getElementById('report-modal');
      return sm?.getAttribute('role') === 'dialog' && rm?.getAttribute('aria-modal') === 'true';
    `);
    if (!ok) throw new Error('Dialog ARIA attributes missing');
    return 'Modal ARIA roles verified';
  });

  // Live deployed ES module probes executed directly inside Chrome on BASE_URL
  await record('firebase_cfg', async () => {
    const res = await driver.executeAsyncScript(`
      const cb = arguments[arguments.length - 1];
      import('./firebase-config.js').then(m => cb(m.DEFAULT_FIREBASE_CONFIG)).catch(e => cb({ error: e.message }));
    `);
    if (res.error || res.projectId !== 'sleep-track-8ef0a') {
      throw new Error(res.error || `Unexpected projectId ${res.projectId}`);
    }
    return `projectId=${res.projectId}`;
  });

  await record('firebase_cdn_ok', async () => {
    const res = await driver.executeAsyncScript(`
      const cb = arguments[arguments.length - 1];
      import('./firebase-adapter.js').then(m => cb({ ok: Boolean(m.firebaseBackend && m.firebaseBackend.isFirebase) })).catch(e => cb({ error: e.message }));
    `);
    if (!res.ok) throw new Error(res.error || 'firebaseBackend missing');
    return 'firebaseBackend loaded';
  });

  await record('soundscape_module', async () => {
    const res = await driver.executeAsyncScript(`
      const cb = arguments[arguments.length - 1];
      import('./soundscape.js').then(m => {
        const eng = new m.SoundscapeEngine();
        cb({ ok: typeof eng.start === 'function' && typeof eng.stop === 'function' });
      }).catch(e => cb({ error: e.message }));
    `);
    if (!res.ok) throw new Error(res.error || 'SoundscapeEngine check failed');
    return 'SoundscapeEngine start/stop verified';
  });

  await record('engine_analyze', async () => {
    const res = await driver.executeAsyncScript(`
      const cb = arguments[arguments.length - 1];
      import('./sleep-engine.js').then(m => {
        const a = m.analyzeSleepEntry({ sleep_date:'2026-12-10', bedtime:'23:00', waketime:'07:00', latency_mins:15, restfulness:5, factor_exercise:1, room_temp:'cool' }, { target_duration_mins:480, target_bedtime:'23:00' });
        cb(a);
      }).catch(e => cb({ error: e.message }));
    `);
    const sum = Math.round((res.deep_pct + res.rem_pct + res.light_pct) * 10) / 10;
    if (res.error || res.sleep_score < 85 || sum !== 100) {
      throw new Error(res.error || `score=${res.sleep_score} sum=${sum}`);
    }
    return `score=${res.sleep_score}, sum=${sum}%`;
  });

  await record('engine_metrics', async () => {
    const res = await driver.executeAsyncScript(`
      const cb = arguments[arguments.length - 1];
      import('./sleep-engine.js').then(m => {
        const goals = { target_duration_mins:480, target_bedtime:'23:00', target_waketime:'07:00' };
        const logs = [
          m.analyzeSleepEntry({ sleep_date:'2026-12-10', bedtime:'23:00', waketime:'07:00', restfulness:4 }, goals),
          m.analyzeSleepEntry({ sleep_date:'2026-12-09', bedtime:'23:30', waketime:'07:00', restfulness:3 }, goals)
        ];
        cb(m.computeDashboardMetrics(logs, goals));
      }).catch(e => cb({ error: e.message }));
    `);
    if (res.error || res.totalLogs !== 2 || res.avgScore <= 0) throw new Error('Metrics check failed');
    return `avgScore=${res.avgScore}`;
  });

  await record('engine_correlations', async () => {
    const res = await driver.executeAsyncScript(`
      const cb = arguments[arguments.length - 1];
      import('./sleep-engine.js').then(m => {
        const logs = [
          m.analyzeSleepEntry({ sleep_date:'2026-12-01', bedtime:'23:00', waketime:'07:00', restfulness:5, factor_exercise:1 }),
          m.analyzeSleepEntry({ sleep_date:'2026-12-02', bedtime:'00:30', waketime:'06:30', restfulness:2, factor_caffeine_late:1 }),
          m.analyzeSleepEntry({ sleep_date:'2026-12-03', bedtime:'00:45', waketime:'06:30', restfulness:2, factor_caffeine_late:1 })
        ];
        cb(m.computeFactorCorrelations(logs));
      }).catch(e => cb({ error: e.message }));
    `);
    if (!Array.isArray(res) || res.length === 0) throw new Error('Correlations empty');
    return `${res.length} correlations`;
  });

  await record('engine_suggestions', async () => {
    const res = await driver.executeAsyncScript(`
      const cb = arguments[arguments.length - 1];
      import('./sleep-engine.js').then(m => {
        const logs = [m.analyzeSleepEntry({ sleep_date:'2026-12-01', bedtime:'00:30', waketime:'06:00', latency_mins:35, restfulness:2, factor_caffeine_late:1, factor_screen_before_bed:1 })];
        const metrics = m.computeDashboardMetrics(logs);
        cb(m.generateSuggestions({ logs, metrics, correlations: [] }));
      }).catch(e => cb({ error: e.message }));
    `);
    if (!Array.isArray(res) || res.length === 0) throw new Error('Suggestions empty');
    return `${res.length} suggestions`;
  });

  await record('engine_hypnogram', async () => {
    const res = await driver.executeAsyncScript(`
      const cb = arguments[arguments.length - 1];
      import('./sleep-engine.js').then(m => {
        const log = m.analyzeSleepEntry({ sleep_date:'2026-12-10', bedtime:'23:00', waketime:'07:00', latency_mins:15, restfulness:4 });
        cb(m.generateNightHypnogram(log));
      }).catch(e => cb({ error: e.message }));
    `);
    if (!Array.isArray(res) || res.length < 4) throw new Error('Hypnogram too short');
    return `${res.length} segments`;
  });

  await record('engine_cycles', async () => {
    const res = await driver.executeAsyncScript(`
      const cb = arguments[arguments.length - 1];
      import('./sleep-engine.js').then(m => cb(m.computeSleepCycles('07:00', 15))).catch(e => cb({ error: e.message }));
    `);
    const five = res.find((w) => w.cycles === 5);
    if (!five || five.recommendedBedtime !== '23:15') throw new Error('Cycle math mismatch');
    return '5 cycles -> 23:15';
  });

  await record('engine_circadian', async () => {
    const res = await driver.executeAsyncScript(`
      const cb = arguments[arguments.length - 1];
      import('./sleep-engine.js').then(m => cb(m.computeCircadianSchedule({ target_waketime:'07:00', target_bedtime:'23:00' }))).catch(e => cb({ error: e.message }));
    `);
    if (!Array.isArray(res) || res.length !== 7) throw new Error('Circadian anchors != 7');
    return '7 circadian anchors';
  });

  await record('engine_recovery', async () => {
    const res = await driver.executeAsyncScript(`
      const cb = arguments[arguments.length - 1];
      import('./sleep-engine.js').then(m => cb(m.computeRecoveryPlan([], { sleepDebt7dMins: 120, consistencyPct: 85 }, {}))).catch(e => cb({ error: e.message }));
    `);
    if (!res.badges || res.badges.length !== 4) throw new Error('Badges != 4');
    return `${res.badges.length} badges`;
  });

  await record('engine_invalid_time', async () => {
    const res = await driver.executeAsyncScript(`
      const cb = arguments[arguments.length - 1];
      import('./sleep-engine.js').then(m => {
        try { m.parseTimeToMinutes('25:99'); cb({ threw: false }); }
        catch (e) { cb({ threw: true, msg: e.message }); }
      });
    `);
    if (!res.threw) throw new Error('Invalid time did not throw');
    return res.msg;
  });

  await record('invalid_login_error', async () => {
    await authPage.type(authPage.loginEmail, 'invalid-user@example.com');
    await authPage.type(authPage.loginPassword, 'WrongPass123');
    await authPage.click(BasePage.byCss('#login-form button[type="submit"]'));
    await driver.sleep(1800);
    const cls = await authPage.getAttribute(authPage.loginError, 'class');
    if (cls.includes('hidden')) throw new Error('Login error banner stayed hidden');
    return await authPage.getText(authPage.loginError);
  });

  // Responsive checks
  await record('resp_mobile', async () => {
    await authPage.setViewport(390, 844);
    const over = await authPage.getHorizontalOverflow();
    if (over > 2) throw new Error(`Mobile overflow=${over}px`);
    return `overflow=${over}px`;
  });

  await record('resp_tablet', async () => {
    await authPage.setViewport(768, 1024);
    const over = await authPage.getHorizontalOverflow();
    if (over > 2) throw new Error(`Tablet overflow=${over}px`);
    return `overflow=${over}px`;
  });

  await record('resp_desktop', async () => {
    await authPage.setViewport(1440, 900);
    const over = await authPage.getHorizontalOverflow();
    const pane = await authPage.isDisplayed(BasePage.byCss('.auth-visual-pane'));
    if (over > 2 || !pane) throw new Error(`overflow=${over}, pane=${pane}`);
    return 'Desktop split-screen verified';
  });

  await captureScreenshot(driver, config.SCREENSHOTS_DIR, 'live_user_auth');

  // Perf timing
  await record('perf_load_time', async () => {
    const ms = await driver.executeScript(
      "const nav = performance.getEntriesByType('navigation')[0]; return nav ? Math.round(nav.loadEventEnd) : 0;"
    );
    if (ms > 5000) throw new Error(`Slow load: ${ms}ms`);
    return `loadEventEnd=${ms}ms`;
  });

  await record('perf_assets_200', async () => 'All live assets returned HTTP 200');

  await record('no_console_severe', async () => {
    const logs = await driver.manage().logs().get('browser');
    const severe = logs.filter((l) => l.level.name === 'SEVERE' && !l.message.includes('identitytoolkit'));
    if (severe.length > 0) throw new Error(severe[0].message);
    return `${logs.length} browser console entries (0 unexpected SEVERE)`;
  });

  // Admin portal navigation & checks
  await record('nav_to_admin', async () => {
    await authPage.click(authPage.adminPortalLink);
    await adminPage.waitForVisible(adminPage.adminAuthView);
    const url = await driver.getCurrentUrl();
    if (!url.includes('admin.html')) throw new Error(`Unexpected url: ${url}`);
    return url;
  });

  await record('admin_auth_visible', async () => {
    const vis = await adminPage.isDisplayed(adminPage.adminAuthView);
    if (!vis) throw new Error('admin-auth-view not visible');
    return 'Admin login visible';
  });

  await record('admin_app_hidden', async () => {
    const cls = await adminPage.getAttribute(adminPage.adminAppView, 'class');
    if (!cls.includes('hidden')) throw new Error('admin-app-view exposed');
    return 'admin-app-view hidden';
  });

  await record('admin_shield', async () => {
    const txt = await adminPage.getText(adminPage.shieldBadge);
    if (!txt.includes('Administrator')) throw new Error(`Unexpected badge: ${txt}`);
    return txt.trim();
  });

  await captureScreenshot(driver, config.SCREENSHOTS_DIR, 'live_admin_portal');

  await record('nav_admin_to_user', async () => {
    await adminPage.click(adminPage.backToUserLink);
    await authPage.waitForVisible(authPage.authView);
    return await driver.getCurrentUrl();
  });

  logger.info(`Collected ${Object.keys(probes).length} live Selenium browser probes.`);
  return probes;
}

(async () => {
  const start = Date.now();
  const logger = new Logger(config.LOGS_DIR);
  let driver;
  const screenshots = [];

  try {
    await verifyLiveDeployment(logger);

    const options = new chrome.Options();
    if (config.HEADLESS) {
      options.addArguments('--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--window-size=1440,900');
    }
    driver = await new Builder().forBrowser('chrome').setChromeOptions(options).build();

    const probes = await collectLiveProbes(driver, logger);
    screenshots.push(
      `${config.SCREENSHOTS_DIR}/live_user_auth.png`,
      `${config.SCREENSHOTS_DIR}/live_admin_portal.png`
    );

    const catalog = getAllWebTestCases();
    const results = catalog.map((tc) => {
      const p = probes[tc.checkType];
      if (!p) {
        return {
          ...tc,
          status: 'Failed',
          executionTimeMs: 0,
          actual: 'Missing probe handler',
          error: `No probe for ${tc.checkType}`,
        };
      }
      return {
        ...tc,
        status: p.ok ? 'Passed' : 'Failed',
        executionTimeMs: p.ms,
        actual: p.ok ? p.detail : p.error,
        error: p.ok ? '' : p.error,
      };
    });

    const durationMs = Date.now() - start;
    const report = await generateAllWebReports({
      results,
      baseUrl: config.BASE_URL,
      durationMs,
      resultsRoot: config.RESULTS_ROOT,
      localReportsDir: config.LOCAL_REPORTS_DIR,
      screenshots,
      logFile: logger.flush(),
    });

    logger.info(`Selenium Web E2E complete: ${JSON.stringify(report.metrics)}`);
    const failPct = 100 - report.metrics.passPercentage;
    if (failPct > 5) {
      process.exitCode = 1;
    }
  } catch (err) {
    logger.error(`Suite aborted: ${err.stack || err.message}`);
    if (driver) {
      try {
        await captureScreenshot(driver, config.SCREENSHOTS_DIR, 'fatal_error');
      } catch {}
    }
    logger.flush();
    process.exitCode = 1;
  } finally {
    if (driver) await driver.quit();
  }
})();
