const test = require('node:test');
const assert = require('node:assert/strict');
const {
  computeTimeInBedMinutes,
  analyzeSleepEntry,
  computeSleepCycles,
  computeDashboardMetrics,
  computeFactorCorrelations,
  generateNightHypnogram,
  computeCircadianSchedule,
  computeRecoveryPlan,
} = require('../src/services/sleepAnalyzer');
const { generateSuggestions } = require('../src/services/suggestionEngine');
const { createApp } = require('../src/app');

test('computeTimeInBedMinutes handles overnight and same-day windows', () => {
  assert.equal(computeTimeInBedMinutes('23:00', '07:00'), 480);
  assert.equal(computeTimeInBedMinutes('00:30', '07:30'), 420);
  assert.equal(computeTimeInBedMinutes('13:00', '14:30'), 90);
});

test('analyzeSleepEntry computes realistic score, efficiency, and 100% architecture sum', () => {
  const result = analyzeSleepEntry(
    {
      sleep_date: '2026-12-10',
      bedtime: '23:00',
      waketime: '07:00',
      latency_mins: 15,
      awakenings_count: 0,
      awake_mins: 0,
      restfulness: 5,
      mood: 'energized',
      factor_exercise: 1,
      factor_wind_down: 1,
      room_temp: 'cool',
    },
    { target_duration_mins: 480, target_bedtime: '23:00' }
  );

  assert.equal(result.time_in_bed_mins, 480);
  assert.equal(result.actual_sleep_mins, 465);
  assert.ok(result.sleep_score >= 90 && result.sleep_score <= 100);
  const stageSum = Math.round((result.deep_pct + result.rem_pct + result.light_pct) * 10) / 10;
  assert.equal(stageSum, 100);
});

test('computeSleepCycles calculates 90-minute cycle bedtimes accurately', () => {
  const windows = computeSleepCycles('07:00', 15);
  assert.equal(windows.length, 3);
  const fiveCycles = windows.find((w) => w.cycles === 5);
  assert.equal(fiveCycles.sleepHours, 7.5);
  assert.equal(fiveCycles.fallAsleepBy, '23:30');
  assert.equal(fiveCycles.recommendedBedtime, '23:15');
});

test('computeFactorCorrelations & generateSuggestions identify negative habits', () => {
  const goals = { target_duration_mins: 480, target_bedtime: '23:00', target_waketime: '07:00', caffeine_cutoff: '14:00' };
  const logs = [
    analyzeSleepEntry({ sleep_date: '2026-12-01', bedtime: '23:00', waketime: '07:00', latency_mins: 12, restfulness: 5, factor_exercise: 1, room_temp: 'cool' }, goals),
    analyzeSleepEntry({ sleep_date: '2026-12-02', bedtime: '23:05', waketime: '07:05', latency_mins: 15, restfulness: 4, factor_exercise: 1, room_temp: 'cool' }, goals),
    analyzeSleepEntry({ sleep_date: '2026-12-03', bedtime: '00:40', waketime: '06:30', latency_mins: 40, awakenings_count: 2, awake_mins: 25, restfulness: 2, factor_caffeine_late: 1, factor_screen_before_bed: 1, room_temp: 'warm' }, goals),
    analyzeSleepEntry({ sleep_date: '2026-12-04', bedtime: '00:50', waketime: '06:30', latency_mins: 38, awakenings_count: 2, awake_mins: 20, restfulness: 2, factor_caffeine_late: 1, factor_screen_before_bed: 1, room_temp: 'warm' }, goals),
    analyzeSleepEntry({ sleep_date: '2026-12-05', bedtime: '01:00', waketime: '06:40', latency_mins: 35, awakenings_count: 1, awake_mins: 15, restfulness: 2, factor_caffeine_late: 1, factor_screen_before_bed: 1, room_temp: 'warm' }, goals),
  ];

  const metrics = computeDashboardMetrics(logs, goals);
  const correlations = computeFactorCorrelations(logs);
  const suggestions = generateSuggestions({ logs, metrics, correlations, userGoals: goals });

  const screenCorr = correlations.find((c) => c.key === 'factor_screen_before_bed');
  assert.ok(screenCorr && screenCorr.scoreDelta < 0);
  assert.ok(suggestions.some((s) => s.key === 'digital_sunset_curfew'));
  assert.ok(suggestions.some((s) => s.key === 'caffeine_cutoff_rule'));
});

test('Full HTTP API workflow: demo auth, dashboard, log CRUD, timer, routine, export', async () => {
  const { server } = createApp(':memory:');
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Health & unauthenticated guard
    const health = await fetch(`${baseUrl}/api/health`).then((r) => r.json());
    assert.equal(health.ok, true);

    const unauth = await fetch(`${baseUrl}/api/dashboard`);
    assert.equal(unauth.status, 401);

    // 2. Demo login & cookie capture
    const demoRes = await fetch(`${baseUrl}/api/auth/demo`, { method: 'POST' });
    assert.equal(demoRes.status, 200);
    const cookie = demoRes.headers.get('set-cookie').split(';')[0];

    // 3. Dashboard payload has 14 seeded logs, metrics, correlations, suggestions, hypnogram, circadianSchedule, recoveryPlan
    const dash = await fetch(`${baseUrl}/api/dashboard`, { headers: { Cookie: cookie } }).then((r) => r.json());
    assert.equal(dash.logs.length, 14);
    assert.ok(dash.metrics.avgScore > 0);
    assert.ok(dash.suggestions.length >= 2);
    assert.ok(dash.routine.items.length >= 4);
    assert.ok(Array.isArray(dash.hypnogram) && dash.hypnogram.length >= 4);
    assert.ok(Array.isArray(dash.circadianSchedule) && dash.circadianSchedule.length === 7);
    assert.ok(dash.recoveryPlan && Array.isArray(dash.recoveryPlan.badges));

    // 3b. What-If Simulation endpoint
    const simRes = await fetch(`${baseUrl}/api/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ extraSleepMins: 30, cutCaffeine: true, cutScreens: true, coolRoom: true }),
    });
    assert.equal(simRes.status, 200);
    const sim = await simRes.json();
    assert.ok(sim.projectedScore >= sim.baseScore);

    // 4. Create, update, and delete sleep log
    const createRes = await fetch(`${baseUrl}/api/logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        sleep_date: '2026-12-11',
        bedtime: '22:50',
        waketime: '06:55',
        latency_mins: 10,
        restfulness: 5,
        factor_exercise: true,
        room_temp: 'cool',
        notes: 'Integration test night',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.log.notes, 'Integration test night');

    const updateRes = await fetch(`${baseUrl}/api/logs/${created.log.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ restfulness: 3, notes: 'Updated note' }),
    });
    assert.equal(updateRes.status, 200);
    const updated = await updateRes.json();
    assert.equal(updated.log.notes, 'Updated note');

    const delRes = await fetch(`${baseUrl}/api/logs/${created.log.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookie },
    });
    assert.equal(delRes.status, 200);

    // 5. Sleep timer start & stop
    const startTimer = await fetch(`${baseUrl}/api/timer/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ notes: 'Testing timer' }),
    });
    assert.equal(startTimer.status, 200);

    const stopTimer = await fetch(`${baseUrl}/api/timer/stop`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    assert.equal(stopTimer.status, 200);
    const stopJson = await stopTimer.json();
    assert.ok(stopJson.draft.bedtime && stopJson.draft.waketime);

    // 6. Export CSV
    const csvRes = await fetch(`${baseUrl}/api/logs/export?format=csv`, { headers: { Cookie: cookie } });
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('sleep_date,bedtime,waketime'));

    // 7. Static assets & generated artwork
    for (const asset of [
      '/admin',
      '/admin.js',
      '/images/login-hero.jpg',
      '/images/dashboard-banner.jpg',
      '/images/soundscape-art.jpg',
      '/firebase-config.js',
      '/firebase-adapter.js',
      '/backend.js',
      '/sleep-engine.js',
      '/soundscape.js',
    ]) {
      const assetRes = await fetch(`${baseUrl}${asset}`);
      assert.equal(assetRes.status, 200, `Expected 200 for ${asset}`);
    }

    // 8. Admin role enforcement & user tracking endpoints
    const nonAdminAttempt = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'demo@sleeptrack.app', password: 'SleepWell2026!' }),
    });
    assert.equal(nonAdminAttempt.status, 403);

    const adminLoginRes = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@sleeptrack.app', password: 'AdminSleep2026!' }),
    });
    assert.equal(adminLoginRes.status, 200);
    const adminCookie = adminLoginRes.headers.get('set-cookie').split(';')[0];

    const overview = await fetch(`${baseUrl}/api/admin/overview`, { headers: { Cookie: adminCookie } }).then((r) => r.json());
    assert.ok(overview.summary.totalUsers >= 3);
    assert.ok(overview.users.some((u) => u.email === 'liam@sleeptrack.app' && u.status === 'At Risk'));

    const firstUserId = overview.users[0].id;
    const detail = await fetch(`${baseUrl}/api/admin/users/${firstUserId}`, { headers: { Cookie: adminCookie } }).then((r) => r.json());
    assert.ok(detail.user && Array.isArray(detail.logs));
  } finally {
    server.close();
  }
});
