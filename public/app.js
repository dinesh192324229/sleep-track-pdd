import {
  renderScoreGauge,
  renderHypnogramChart,
  renderCircadianDial,
  renderTrendChart,
  renderArchitectureChart,
  renderConsistencyChart,
} from './charts.js';
import { SoundscapeEngine } from './soundscape.js';
import { getBackend, loginDemoMode, clearDemoOverride } from './backend.js';
import {
  isFirebaseConfigured,
  getActiveFirebaseConfig,
  saveFirebaseConfig,
  clearSavedFirebaseConfig,
} from './firebase-config.js';

const state = {
  dashboard: null,
  currentPage: 'overview',
  trendDays: 7,
  suggestionFilter: 'active',
  timerInterval: null,
  breathingInterval: null,
  breathingRunning: false,
  breathingCycles: 0,
};

const PAGE_TITLES = {
  overview: ['Sleep Overview', 'Circadian readiness, ultradian hypnogram, and recovery intelligence'],
  analytics: ['Hypnogram & Cycles', 'Sleep architecture, schedule drift, and habit correlations'],
  suggestions: ['Coach & What-If Simulator', 'Project improvements, tailored coaching, and 4-7-8 breathing'],
  soundscape: ['Soundscape Studio', 'Procedural pink/brown noise, ocean surf & delta wave mixer'],
  history: ['Sleep History', 'Search, edit, or export your recorded sleep sessions'],
  profile: ['Goals & Firebase', 'Customize sleep duration targets, chronotype, and Firebase sync'],
};

function $(id) {
  return document.getElementById(id);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatMins(mins) {
  const m = Math.max(0, Math.round(Number(mins) || 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return `${h}h ${String(rem).padStart(2, '0')}m`;
}

function showToast(msg, isError = false) {
  const container = $('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${isError ? 'error' : ''}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3600);
}

const soundEngine = new SoundscapeEngine(({ playing, statusText }) => {
  const btn = $('sound-master-btn');
  const status = $('sound-timer-status');
  const navDot = $('nav-sound-active');
  const eq = $('sound-eq-bars');
  if (btn) btn.textContent = playing ? '⏹ Stop Soundscape' : '▶ Play Soundscape';
  if (status) status.textContent = statusText;
  if (navDot) navDot.classList.toggle('hidden', !playing);
  if (eq) eq.classList.toggle('playing', playing);
});

function updateBackendBadges() {
  const backend = getBackend();
  const fbActive = backend.isFirebase;
  const dot = $('backend-mode-dot');
  const label = $('backend-mode-label');
  const heroTag = $('hero-backend-tag');
  const profStatus = $('profile-firebase-status');
  const sideSub = $('sidebar-backend-sub');

  if (dot) dot.classList.toggle('running', fbActive);
  if (label) label.textContent = fbActive ? 'Firebase Cloud' : 'Local / Demo';
  if (heroTag) heroTag.textContent = fbActive ? '🔥 Firebase Auth + Firestore' : '⚡ Local SQLite Engine';
  if (profStatus) {
    profStatus.textContent = fbActive
      ? `Connected to Firebase project "${getActiveFirebaseConfig().projectId}"`
      : 'Currently running on Local SQLite / Demo Mode';
  }
  if (sideSub) sideSub.textContent = fbActive ? 'Firebase Cloud Sync' : 'Circadian Suite';
}

// --- Navigation & Shell ---
function setPage(page) {
  state.currentPage = page;
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.page === page);
  });
  document.querySelectorAll('.page').forEach((sec) => {
    sec.classList.toggle('active', sec.id === `page-${page}`);
  });
  const [title, sub] = PAGE_TITLES[page] || ['SleepTrack', ''];
  $('page-title').textContent = title;
  $('page-subtitle').textContent = sub;
  $('sidebar').classList.remove('open');
}

function showAuth() {
  $('auth-view').classList.remove('hidden');
  $('app-view').classList.add('hidden');
  stopTimerTicker();
  updateBackendBadges();
}

function showApp() {
  $('auth-view').classList.add('hidden');
  $('app-view').classList.remove('hidden');
  updateBackendBadges();
}

async function refreshDashboard() {
  updateBackendBadges();
  try {
    const data = await getBackend().getDashboard();
    state.dashboard = data;
    showApp();
    renderAll();
    runSimulation();
  } catch {
    showAuth();
  }
}

function computeLiveCircadianPhase(user) {
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const [cH, cM] = (user.caffeine_cutoff || '14:00').split(':').map(Number);
  const cutoff = cH * 60 + cM;
  const [bH, bM] = (user.target_bedtime || '23:00').split(':').map(Number);
  const bed = bH * 60 + bM;
  const [wH, wM] = (user.target_waketime || '07:00').split(':').map(Number);
  const wake = wH * 60 + wM;

  if (mins >= wake && mins < wake + 120) return ['☀ Morning Cortisol & Sunlight Window', 'pill-amber'];
  if (mins >= wake + 120 && mins < cutoff) return [`⚡ Peak Focus • Caffeine Cutoff ${user.caffeine_cutoff}`, 'pill-teal'];
  if (mins >= cutoff && mins < bed - 60) return ['🍵 Caffeine Cutoff Active • Herbal Tea Only', 'pill-indigo'];
  if (mins >= bed - 60 && mins < bed) return ['🌙 Melatonin Rise • Start Wind-Down', 'pill-indigo'];
  return ['💤 Rest & Recovery Window', 'pill-teal'];
}

function greetingForHour() {
  const h = new Date().getHours();
  if (h < 12) return 'Good Morning';
  if (h < 17) return 'Good Afternoon';
  return 'Good Evening';
}

// --- Render All Views ---
function renderAll() {
  const d = state.dashboard;
  if (!d) return;

  const { user, metrics, correlations, suggestions, logs, routine, activeTimer, hypnogram, circadianSchedule, recoveryPlan } = d;

  $('user-avatar').textContent = (user.name || 'U').charAt(0).toUpperCase();
  $('user-name-label').textContent = user.name;
  $('user-goal-label').textContent = `Goal: ${(user.target_duration_mins / 60).toFixed(1)}h • Wake ${user.target_waketime}`;
  $('sidebar-streak-val').textContent = `${recoveryPlan?.streak || 0}-Night Streak`;

  // Hero Sanctuary Banner
  $('hero-greeting').textContent = `${greetingForHour()}, ${user.name.split(' ')[0]}`;
  const optimalBed = metrics.cycleWindows?.[1]?.recommendedBedtime || user.target_bedtime;
  $('hero-insight-line').textContent = logs.length
    ? `Your 7-day Sleep Score averages ${metrics.avgScore}/100 with ${metrics.avgEfficiency}% efficiency. Aim for lights-out by ${optimalBed} tonight for 5 restorative 90-min cycles.`
    : 'Welcome! Log your first night of sleep or click "Seed Sample Data" in History to preview full analytics.';

  const [phaseLabel, phaseCls] = computeLiveCircadianPhase(user);
  const livePill = $('circadian-live-pill');
  livePill.textContent = phaseLabel;
  livePill.className = `pill ${phaseCls}`;

  const highCount = suggestions.filter((s) => s.status === 'active' && s.priority === 'high').length;
  const badge = $('nav-badge-suggestions');
  badge.textContent = highCount;
  badge.classList.toggle('hidden', highCount === 0);

  renderTimerState(activeTimer);

  // Overview Hero Rings
  renderScoreGauge($('score-gauge-mount'), metrics.avgScore, metrics.avgEfficiency, metrics.consistencyPct);
  $('ring-val-score').textContent = metrics.avgScore;
  $('ring-val-eff').textContent = `${metrics.avgEfficiency}%`;
  $('ring-val-cons').textContent = `${metrics.consistencyPct}%`;

  const delta = metrics.scoreTrendDelta;
  const trendPill = $('score-trend-pill');
  trendPill.textContent = `${delta >= 0 ? '+' : ''}${delta} pts vs prior`;
  trendPill.className = `pill ${delta >= 0 ? 'pill-teal' : 'pill-rose'}`;

  $('score-verdict').textContent =
    metrics.avgScore >= 85 ? 'Optimal Recovery' :
    metrics.avgScore >= 72 ? 'Good Quality' :
    metrics.avgScore >= 55 ? 'Moderate — Room to Improve' : 'Needs Attention';

  $('latest-night-meta').textContent = metrics.latestLog
    ? `Last night: ${metrics.latestLog.sleep_score}/100 (${formatMins(metrics.latestLog.actual_sleep_mins)})`
    : 'No nights logged yet';

  $('kpi-avg-duration').textContent = formatMins(metrics.avgDurationMins);
  $('kpi-duration-sub').textContent = `Target: ${formatMins(user.target_duration_mins)}`;
  const durDelta = metrics.avgDurationMins - user.target_duration_mins;
  $('kpi-dur-delta').textContent = `${durDelta >= 0 ? '+' : ''}${durDelta}m`;
  const durPct = Math.min(100, Math.round((metrics.avgDurationMins / Math.max(1, user.target_duration_mins)) * 100));
  $('kpi-duration-bar').style.width = `${durPct}%`;

  $('kpi-consistency').textContent = `${metrics.consistencyPct}%`;
  $('kpi-consistency-sub').textContent = `Bed drift: ±${metrics.bedtimeStdDevMins}m • Wake: ±${metrics.waketimeStdDevMins}m`;
  $('kpi-consistency-bar').style.width = `${metrics.consistencyPct}%`;

  $('kpi-sleep-debt').textContent = formatMins(metrics.sleepDebt7dMins);
  $('kpi-debt-sub').textContent = `Social jetlag: ${metrics.socialJetlagMins}m`;
  $('kpi-debt-badge').textContent = metrics.sleepDebt7dMins > 180 ? 'High Debt' : 'Manageable';
  const debtPct = Math.min(100, Math.round((metrics.sleepDebt7dMins / 420) * 100));
  $('kpi-debt-bar').style.width = `${debtPct}%`;

  if (metrics.latestLog) {
    $('hypnogram-subtitle').textContent = `${metrics.latestLog.sleep_date} • ${metrics.latestLog.bedtime} → ${metrics.latestLog.waketime}`;
    $('hypnogram-score-pill').textContent = `Score ${metrics.latestLog.sleep_score}`;
  }
  renderHypnogramChart($('hypnogram-mount'), hypnogram, metrics.latestLog);
  $('target-wake-badge').textContent = `Wake ${user.target_waketime}`;
  renderCircadianDial($('circadian-dial-mount'), circadianSchedule, user.target_bedtime, user.target_waketime);

  renderTrendChart($('trend-chart-mount'), logs, user.target_duration_mins, state.trendDays);
  renderArchitectureChart($('architecture-chart-mount'), logs);
  renderConsistencyChart($('consistency-chart-mount'), logs, user.target_bedtime, user.target_waketime);

  renderRecoveryPlan(recoveryPlan);
  renderMiniRoutine(routine);

  const topActive = suggestions.filter((s) => s.status !== 'dismissed').slice(0, 3);
  renderSuggestionsList($('overview-suggestions-list'), topActive, true);
  renderLatestNight(metrics.latestLog);
  renderCorrelations(correlations);

  const filteredSug = suggestions.filter((s) => {
    if (state.suggestionFilter === 'active') return s.status === 'active';
    if (state.suggestionFilter === 'adopted') return s.status === 'adopted' || s.status === 'completed';
    return true;
  });
  renderSuggestionsList($('full-suggestions-list'), filteredSug, false);
  renderFullRoutine(routine);
  renderHistoryTable(logs);

  $('prof-name').value = user.name;
  $('prof-chronotype').value = user.chronotype;
  $('prof-duration').value = (user.target_duration_mins / 60).toFixed(1);
  $('prof-bedtime').value = user.target_bedtime;
  $('prof-waketime').value = user.target_waketime;
  $('prof-caffeine').value = user.caffeine_cutoff;

  if (!$('calc-waketime').dataset.touched) {
    $('calc-waketime').value = user.target_waketime;
    $('calc-latency').value = Math.max(10, metrics.avgLatencyMins || 15);
    renderCycleList($('cycle-calc-results'), metrics.cycleWindows);
  }
}

function renderRecoveryPlan(plan) {
  const el = $('recovery-plan-mount');
  if (!plan) return;
  const scheduleHtml = plan.schedule.length
    ? `<div class="muted-text">To clear ${formatMins(plan.debtMins)} of debt smoothly without weekend oversleeping:</div>
       <div class="recovery-steps">${plan.schedule
         .map((s) => `<div class="recovery-pill"><strong>${escapeHtml(s.dayLabel)}:</strong> Bed by ${s.recommendedBedtime} (+${s.extraMins}m)</div>`)
         .join('')}</div>`
    : `<div class="recovery-pill" style="margin-bottom:12px;">✨ Sleep debt is cleared! Maintain your steady bedtime.</div>`;

  const badgesHtml = `<div class="badges-row">${plan.badges
    .map(
      (b) => `
      <div class="badge-tile ${b.unlocked ? 'unlocked' : ''}">
        <span style="font-size:1.1rem;">${b.icon}</span>
        <div>
          <div style="font-size:0.79rem;font-weight:600;">${escapeHtml(b.name)}</div>
          <div class="muted-text" style="font-size:0.71rem;">${escapeHtml(b.detail)}</div>
        </div>
      </div>`
    )
    .join('')}</div>`;

  el.innerHTML = scheduleHtml + badgesHtml;
}

function renderCycleList(container, windows = []) {
  container.innerHTML = windows
    .map(
      (w) => `
      <div class="cycle-row ${w.cycles === 5 ? 'optimal' : ''}">
        <div>
          <div style="font-weight:600;font-size:0.88rem;">${escapeHtml(w.label)}</div>
          <div class="muted-text">${w.cycles} cycles • ${w.sleepHours}h sleep (asleep by ${w.fallAsleepBy})</div>
        </div>
        <div class="cycle-time">${w.recommendedBedtime}</div>
      </div>
    `
    )
    .join('');
}

function renderMiniRoutine(routine) {
  const items = routine?.items || [];
  const doneCount = items.filter((i) => i.completedToday).length;
  $('mini-routine-count').textContent = `${doneCount}/${items.length} done tonight`;
  $('mini-routine-list').innerHTML = items.slice(0, 4).map(
    (item) => `
      <div class="routine-item ${item.completedToday ? 'done' : ''}">
        <button type="button" class="routine-check ${item.completedToday ? 'checked' : ''}" data-toggle-routine="${item.id}">
          ${item.completedToday ? '✓' : ''}
        </button>
        <span class="routine-title">${escapeHtml(item.title)}</span>
      </div>
    `
  ).join('') || '<p class="muted-text">No wind-down habits configured yet.</p>';
}

function renderFullRoutine(routine) {
  const items = routine?.items || [];
  $('routine-adherence-label').textContent = `7-day adherence: ${routine?.weeklyAdherencePct || 0}%`;
  $('full-routine-list').innerHTML = items.map(
    (item) => `
      <div class="routine-item ${item.completedToday ? 'done' : ''}">
        <button type="button" class="routine-check ${item.completedToday ? 'checked' : ''}" data-toggle-routine="${item.id}">
          ${item.completedToday ? '✓' : ''}
        </button>
        <div style="flex:1;">
          <div class="routine-title">${escapeHtml(item.title)}</div>
          <div class="routine-timing">${item.minutes_before_bed}m before bed • ${escapeHtml(item.category)}</div>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" data-delete-routine="${item.id}" title="Remove">✕</button>
      </div>
    `
  ).join('') || '<p class="muted-text">Add a nightly habit below to build consistency.</p>';
}

function renderSuggestionsList(container, items, compact) {
  if (!items.length) {
    container.innerHTML = '<p class="muted-text">No suggestions in this view right now.</p>';
    return;
  }

  container.innerHTML = items.map((s) => {
    const prioClass = s.priority === 'high' ? 'pill-rose' : s.priority === 'medium' ? 'pill-amber' : 'pill-teal';
    const statusLabel = s.status === 'adopted' ? '<span class="pill pill-indigo">In Routine</span>' :
                        s.status === 'completed' ? '<span class="pill pill-teal">Completed</span>' : '';
    const actionsHtml = compact
      ? ''
      : `<ul class="suggestion-actions-list">${s.actions.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>`;

    return `
      <article class="suggestion-card ${s.priority}">
        <div class="suggestion-top">
          <div class="suggestion-title">${escapeHtml(s.title)}</div>
          <div class="btn-group-inline">
            <span class="pill ${prioClass}">${s.priority.toUpperCase()}</span>
            <span class="pill pill-indigo">${escapeHtml(s.category)}</span>
            ${statusLabel}
          </div>
        </div>
        <p class="suggestion-reason">${escapeHtml(s.reason)}</p>
        ${actionsHtml}
        <div class="suggestion-footer">
          <span class="muted-text">Estimated gain: <strong>${escapeHtml(s.impactEstimate)}</strong></span>
          <div class="btn-group-inline">
            ${s.status !== 'adopted' ? `<button type="button" class="btn btn-secondary btn-sm" data-sug-key="${s.key}" data-sug-status="adopted">Adopt Habit</button>` : ''}
            ${s.status !== 'completed' ? `<button type="button" class="btn btn-ghost btn-sm" data-sug-key="${s.key}" data-sug-status="completed">Done</button>` : ''}
            ${s.status !== 'dismissed' ? `<button type="button" class="btn btn-ghost btn-sm" data-sug-key="${s.key}" data-sug-status="dismissed">Dismiss</button>` : ''}
          </div>
        </div>
      </article>
    `;
  }).join('');
}

function renderLatestNight(log) {
  const el = $('latest-night-detail');
  if (!log) {
    $('latest-night-date').textContent = 'No sessions recorded';
    el.innerHTML = '<p class="muted-text">Click "+ Log Sleep" in the top bar to record your first night.</p>';
    return;
  }

  $('latest-night-date').textContent = `${log.sleep_date} • ${log.bedtime} → ${log.waketime}`;
  const factors = [];
  if (log.factor_exercise) factors.push('<span class="pill pill-teal">🏃 Exercise</span>');
  if (log.factor_wind_down) factors.push('<span class="pill pill-teal">🧘 Wind-Down</span>');
  if (log.factor_caffeine_late) factors.push('<span class="pill pill-rose">☕ Late Caffeine</span>');
  if (log.factor_screen_before_bed) factors.push('<span class="pill pill-amber">📱 Late Screens</span>');
  if (log.factor_late_meal) factors.push('<span class="pill pill-amber">🍽 Late Meal</span>');
  if (log.factor_alcohol) factors.push('<span class="pill pill-rose">🍷 Alcohol</span>');
  if (log.factor_high_stress) factors.push('<span class="pill pill-rose">⚡ High Stress</span>');

  el.innerHTML = `
    <div class="night-summary-grid">
      <div class="stat-box"><div class="label">Actual Sleep</div><div class="val">${formatMins(log.actual_sleep_mins)}</div></div>
      <div class="stat-box"><div class="label">Efficiency</div><div class="val">${log.sleep_efficiency}%</div></div>
      <div class="stat-box"><div class="label">Latency</div><div class="val">${log.latency_mins}m</div></div>
    </div>
    <div class="muted-text">Estimated Sleep Architecture</div>
    <div class="stage-bar">
      <div class="stage-deep" style="width:${log.deep_pct}%" title="Deep ${log.deep_pct}%"></div>
      <div class="stage-rem" style="width:${log.rem_pct}%" title="REM ${log.rem_pct}%"></div>
      <div class="stage-light" style="width:${log.light_pct}%" title="Light ${log.light_pct}%"></div>
    </div>
    <div class="stage-legend">
      <span><span class="legend-dot" style="background:#2dd4bf"></span>Deep ${log.deep_pct}%</span>
      <span><span class="legend-dot" style="background:#a78bfa"></span>REM ${log.rem_pct}%</span>
      <span><span class="legend-dot" style="background:#38bdf8"></span>Light ${log.light_pct}%</span>
    </div>
    <div class="tags-wrap">
      <span class="pill pill-indigo">Mood: ${escapeHtml(log.mood)}</span>
      <span class="pill pill-indigo">Room: ${escapeHtml(log.room_temp)}</span>
      ${factors.join('')}
    </div>
    ${log.notes ? `<p class="muted-text" style="margin-top:10px;">“${escapeHtml(log.notes)}”</p>` : ''}
  `;
}

function renderCorrelations(correlations) {
  const el = $('correlations-mount');
  if (!correlations || !correlations.length) {
    el.innerHTML = '<p class="muted-text">Log at least 3–5 nights with varied evening factors to compute personal habit correlations.</p>';
    return;
  }

  el.innerHTML = correlations.map((c) => {
    const pos = c.scoreDelta >= 0;
    const width = Math.min(100, Math.max(8, Math.abs(c.scoreDelta) * 5));
    const sign = pos ? '+' : '';
    return `
      <div class="corr-row">
        <div class="corr-top">
          <span>${escapeHtml(c.label)} <span class="muted-text">(${c.occurrences}/${c.totalLogs} nights)</span></span>
          <span class="pill ${pos ? 'pill-teal' : 'pill-rose'}">${sign}${c.scoreDelta} score pts</span>
        </div>
        <div class="corr-bar-track">
          <div class="corr-bar-fill ${pos ? 'pos' : 'neg'}" style="width:${width}%"></div>
        </div>
        <div class="muted-text">
          Duration impact: ${c.durationDeltaMins >= 0 ? '+' : ''}${c.durationDeltaMins}m •
          Fall-asleep latency: ${c.latencyDeltaMins >= 0 ? '+' : ''}${c.latencyDeltaMins}m
        </div>
      </div>
    `;
  }).join('');
}

function renderHistoryTable(logs) {
  const query = ($('history-search').value || '').trim().toLowerCase();
  const filtered = query
    ? logs.filter((l) =>
        l.sleep_date.includes(query) ||
        l.mood.toLowerCase().includes(query) ||
        (l.notes || '').toLowerCase().includes(query)
      )
    : logs;

  const body = $('history-table-body');
  if (!filtered.length) {
    body.innerHTML = '<tr><td colspan="8" class="muted-text" style="text-align:center;padding:24px;">No matching sleep sessions found.</td></tr>';
    return;
  }

  body.innerHTML = filtered.map((l) => {
    const scoreClass = l.sleep_score >= 80 ? 'pill-teal' : l.sleep_score >= 65 ? 'pill-indigo' : 'pill-rose';
    const tags = [];
    if (l.factor_exercise) tags.push('Ex');
    if (l.factor_wind_down) tags.push('Wind');
    if (l.factor_caffeine_late) tags.push('Caf');
    if (l.factor_screen_before_bed) tags.push('Screen');
    if (l.factor_alcohol) tags.push('Alc');

    return `
      <tr>
        <td><strong>${escapeHtml(l.sleep_date)}</strong></td>
        <td>${l.bedtime} – ${l.waketime}</td>
        <td>${formatMins(l.actual_sleep_mins)}</td>
        <td>${l.sleep_efficiency}%</td>
        <td><span class="pill ${scoreClass}">${l.sleep_score}</span></td>
        <td class="muted-text">${l.deep_pct}% / ${l.rem_pct}% / ${l.light_pct}%</td>
        <td class="muted-text">${tags.join(', ') || '—'}</td>
        <td>
          <div class="btn-group-inline">
            <button type="button" class="btn btn-ghost btn-sm" data-edit-log="${escapeHtml(l.id)}">Edit</button>
            <button type="button" class="btn btn-ghost btn-sm" data-delete-log="${escapeHtml(l.id)}">Delete</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// --- Client-Side Export (works for both SQLite & Firebase!) ---
function downloadLogs(format) {
  const logs = state.dashboard?.logs || [];
  let content, mime, filename;
  if (format === 'csv') {
    const headers = ['sleep_date', 'bedtime', 'waketime', 'actual_sleep_mins', 'time_in_bed_mins', 'sleep_efficiency', 'latency_mins', 'awakenings_count', 'sleep_score', 'restfulness', 'mood', 'deep_pct', 'rem_pct', 'light_pct', 'room_temp', 'noise_level', 'notes'];
    const rows = [headers.join(',')];
    for (const l of logs) {
      rows.push(headers.map((h) => `"${String(l[h] ?? '').replace(/"/g, '""')}"`).join(','));
    }
    content = rows.join('\n');
    mime = 'text/csv;charset=utf-8';
    filename = 'sleeptrack-history.csv';
  } else {
    content = JSON.stringify({ exportedAt: new Date().toISOString(), logs }, null, 2);
    mime = 'application/json;charset=utf-8';
    filename = 'sleeptrack-history.json';
  }
  const blob = new Blob([content], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

// --- What-If Simulator ---
async function runSimulation() {
  if (!state.dashboard) return;
  const extraMins = Number($('sim-extra-mins').value) || 0;
  $('sim-extra-label').textContent = `+${extraMins} min`;
  try {
    const res = await getBackend().simulate(
      {
        extraSleepMins: extraMins,
        cutCaffeine: $('sim-caffeine').checked,
        cutScreens: $('sim-screens').checked,
        addExercise: $('sim-exercise').checked,
        coolRoom: $('sim-cool').checked,
        addWindDown: $('sim-winddown').checked,
      },
      state.dashboard
    );
    $('sim-projected-score').textContent = `${res.projectedScore}/100`;
    $('sim-score-gain').textContent = `+${res.scoreGain} pts`;
    $('sim-proj-dur').textContent = formatMins(res.projectedDurationMins);
    $('sim-proj-debt').textContent = formatMins(res.newDebtMins);
  } catch {
    // Ignore transient simulation errors
  }
}

// --- Printable Sleep Report ---
function openReportModal() {
  const d = state.dashboard;
  if (!d) return;
  const { user, metrics, correlations, suggestions } = d;
  const topCorr = correlations.slice(0, 4);
  const topSug = suggestions.filter((s) => s.status !== 'dismissed').slice(0, 3);

  $('report-content').innerHTML = `
    <div style="border-bottom:1px solid var(--border-subtle);padding-bottom:12px;">
      <h2 style="margin-bottom:4px;">SleepTrack Summary Report — ${escapeHtml(user.name)}</h2>
      <p class="muted-text">Generated ${new Date().toLocaleDateString()} • Goal: ${formatMins(user.target_duration_mins)} (${user.target_bedtime}–${user.target_waketime})</p>
    </div>
    <div class="report-grid">
      <div class="stat-box"><div class="label">7-Day Score</div><div class="val">${metrics.avgScore}/100</div></div>
      <div class="stat-box"><div class="label">Avg Sleep</div><div class="val">${formatMins(metrics.avgDurationMins)}</div></div>
      <div class="stat-box"><div class="label">Efficiency</div><div class="val">${metrics.avgEfficiency}%</div></div>
      <div class="stat-box"><div class="label">Consistency</div><div class="val">${metrics.consistencyPct}%</div></div>
    </div>
    <div>
      <h4 style="margin-bottom:8px;">Observed Habit Impacts</h4>
      <ul class="suggestion-actions-list">
        ${topCorr.map((c) => `<li><strong>${escapeHtml(c.label)}:</strong> ${c.scoreDelta >= 0 ? '+' : ''}${c.scoreDelta} Sleep Score pts (${c.durationDeltaMins >= 0 ? '+' : ''}${c.durationDeltaMins}m sleep)</li>`).join('') || '<li>Not enough varied logs yet.</li>'}
      </ul>
    </div>
    <div>
      <h4 style="margin-bottom:8px;">Priority Improvement Actions</h4>
      <ul class="suggestion-actions-list">
        ${topSug.map((s) => `<li><strong>${escapeHtml(s.title)}:</strong> ${escapeHtml(s.reason)}</li>`).join('')}
      </ul>
    </div>
  `;
  $('report-modal').classList.remove('hidden');
}

// --- Firebase Config Modal ---
function openFirebaseModal() {
  const cfg = getActiveFirebaseConfig();
  if (cfg && cfg.apiKey) {
    $('fb-config-json').value = JSON.stringify(cfg, null, 2);
  }
  $('fb-config-error').classList.add('hidden');
  $('firebase-modal').classList.remove('hidden');
}

function parseFirebaseConfigText(raw) {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error('Please paste your Firebase config JSON.');
  try {
    return JSON.parse(trimmed);
  } catch {
    // Allow JS object literal format copied directly from Firebase Console (unquoted keys, trailing commas)
    const normalized = trimmed
      .replace(/^.*?\{/s, '{')
      .replace(/\}[^}]*$/s, '}')
      .replace(/(['"])?([a-zA-Z0-9_]+)(['"])?\s*:/g, '"$2":')
      .replace(/'/g, '"')
      .replace(/,\s*}/g, '}');
    return JSON.parse(normalized);
  }
}

// --- Sleep Timer ---
function stopTimerTicker() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
}

function renderTimerState(activeTimer) {
  stopTimerTicker();
  const dot = $('timer-status-dot');
  const label = $('timer-label');
  const btn = $('timer-toggle-btn');

  if (!activeTimer) {
    dot.classList.remove('running');
    label.textContent = 'Sleep Timer';
    btn.textContent = 'Start Bedtime';
    return;
  }

  dot.classList.add('running');
  btn.textContent = 'Wake & Log';
  const startedMs = new Date(activeTimer.started_at).getTime();

  const tick = () => {
    const secs = Math.max(0, Math.floor((Date.now() - startedMs) / 1000));
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    label.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };
  tick();
  state.timerInterval = setInterval(tick, 1000);
}

// --- Log / Edit Modal ---
function setRestfulness(val) {
  const v = Number(val) || 4;
  $('log-restfulness').value = v;
  document.querySelectorAll('#restfulness-picker button').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.val) === v);
  });
}

function openSleepModal(prefill = null) {
  const user = state.dashboard?.user;
  const today = new Date().toISOString().slice(0, 10);

  $('modal-title').textContent = prefill?.id ? 'Edit Sleep Session' : 'Log Sleep Session';
  $('log-id').value = prefill?.id || '';
  $('log-date').value = prefill?.sleep_date || today;
  $('log-bedtime').value = prefill?.bedtime || user?.target_bedtime || '23:00';
  $('log-waketime').value = prefill?.waketime || user?.target_waketime || '07:00';
  $('log-latency').value = prefill?.latency_mins ?? 15;
  $('log-awakenings').value = prefill?.awakenings_count ?? 0;
  $('log-awake-mins').value = prefill?.awake_mins ?? 0;
  setRestfulness(prefill?.restfulness ?? 4);
  $('log-mood').value = prefill?.mood || 'refreshed';
  $('log-temp').value = prefill?.room_temp || 'cool';
  $('log-noise').value = prefill?.noise_level || 'quiet';
  $('fac-caffeine').checked = Boolean(prefill?.factor_caffeine_late);
  $('fac-screen').checked = Boolean(prefill?.factor_screen_before_bed);
  $('fac-exercise').checked = Boolean(prefill?.factor_exercise);
  $('fac-meal').checked = Boolean(prefill?.factor_late_meal);
  $('fac-alcohol').checked = Boolean(prefill?.factor_alcohol);
  $('fac-stress').checked = Boolean(prefill?.factor_high_stress);
  $('fac-winddown').checked = Boolean(prefill?.factor_wind_down);
  $('log-notes').value = prefill?.notes || '';

  $('sleep-modal').classList.remove('hidden');
}

function closeSleepModal() {
  $('sleep-modal').classList.add('hidden');
}

// --- 4-7-8 Guided Breathing ---
function stopBreathing() {
  if (state.breathingInterval) {
    clearInterval(state.breathingInterval);
    state.breathingInterval = null;
  }
  state.breathingRunning = false;
  $('breathing-orb').className = 'breathing-orb';
  $('breathing-phase').textContent = 'Ready';
  $('breathing-count').textContent = '4·7·8';
  $('breathing-toggle-btn').textContent = 'Start 4-7-8 Session';
}

function startBreathing() {
  if (state.breathingRunning) {
    stopBreathing();
    return;
  }
  state.breathingRunning = true;
  $('breathing-toggle-btn').textContent = 'Stop Session';

  const phases = [
    { name: 'Inhale', cls: 'inhale', secs: 4 },
    { name: 'Hold', cls: 'hold', secs: 7 },
    { name: 'Exhale', cls: 'exhale', secs: 8 },
  ];
  let phaseIdx = 0;
  let remaining = phases[0].secs;

  const updateUI = () => {
    const p = phases[phaseIdx];
    $('breathing-orb').className = `breathing-orb ${p.cls}`;
    $('breathing-phase').textContent = p.name;
    $('breathing-count').textContent = remaining;
  };
  updateUI();

  state.breathingInterval = setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      phaseIdx += 1;
      if (phaseIdx >= phases.length) {
        phaseIdx = 0;
        state.breathingCycles += 1;
        $('breathing-cycles-label').textContent = `${state.breathingCycles} cycle${state.breathingCycles === 1 ? '' : 's'} completed`;
      }
      remaining = phases[phaseIdx].secs;
    }
    updateUI();
  }, 1000);
}

// --- Event Wiring ---
function bindEvents() {
  $('tab-login').addEventListener('click', () => {
    $('tab-login').classList.add('active');
    $('tab-register').classList.remove('active');
    $('login-form').classList.remove('hidden');
    $('register-form').classList.add('hidden');
    $('auth-heading').textContent = 'Welcome back';
    $('auth-subheading').textContent = 'Sign in to view your sleep quality insights';
  });
  $('tab-register').addEventListener('click', () => {
    $('tab-register').classList.add('active');
    $('tab-login').classList.remove('active');
    $('register-form').classList.remove('hidden');
    $('login-form').classList.add('hidden');
    $('auth-heading').textContent = 'Create your account';
    $('auth-subheading').textContent = 'Start building healthier circadian habits tonight';
  });

  document.querySelectorAll('[data-toggle-pw]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = $(btn.dataset.togglePw);
      if (!input) return;
      input.type = input.type === 'password' ? 'text' : 'password';
    });
  });

  $('google-signin-btn').addEventListener('click', async () => {
    try {
      clearDemoOverride();
      await getBackend().loginWithGoogle();
      await refreshDashboard();
      showToast('Signed in with Google');
    } catch (err) {
      showToast(err.message, true);
      if (!isFirebaseConfigured()) openFirebaseModal();
    }
  });

  $('forgot-password-btn').addEventListener('click', async () => {
    const email = $('login-email').value.trim();
    if (!email) {
      showToast('Enter your email address above first.', true);
      return;
    }
    try {
      await getBackend().sendPasswordReset(email);
      showToast(`Password reset email sent to ${email}`);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  $('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('login-error').classList.add('hidden');
    try {
      clearDemoOverride();
      await getBackend().login($('login-email').value, $('login-password').value);
      await refreshDashboard();
      showToast('Welcome back to SleepTrack');
    } catch (err) {
      $('login-error').textContent = err.message;
      $('login-error').classList.remove('hidden');
    }
  });

  $('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('reg-error').classList.add('hidden');
    try {
      clearDemoOverride();
      await getBackend().register({
        name: $('reg-name').value,
        email: $('reg-email').value,
        password: $('reg-password').value,
        target_duration_mins: Math.round(Number($('reg-target-hours').value) * 60),
        target_waketime: $('reg-waketime').value,
      });
      await refreshDashboard();
      showToast('Account created! Log your first night of sleep.');
    } catch (err) {
      $('reg-error').textContent = err.message;
      $('reg-error').classList.remove('hidden');
    }
  });

  $('demo-login-btn').addEventListener('click', async () => {
    try {
      await loginDemoMode();
      await refreshDashboard();
      showToast('Signed into Demo Account (14 nights loaded)');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  $('logout-btn').addEventListener('click', async () => {
    soundEngine.stop();
    await getBackend().logout();
    clearDemoOverride();
    state.dashboard = null;
    showAuth();
  });

  // Firebase config modal triggers
  $('open-firebase-modal-btn').addEventListener('click', openFirebaseModal);
  $('connect-firebase-link').addEventListener('click', openFirebaseModal);
  $('profile-firebase-btn').addEventListener('click', openFirebaseModal);
  $('close-fb-modal-btn').addEventListener('click', () => $('firebase-modal').classList.add('hidden'));

  $('clear-fb-config-btn').addEventListener('click', () => {
    clearSavedFirebaseConfig();
    clearDemoOverride();
    $('firebase-modal').classList.add('hidden');
    updateBackendBadges();
    showToast('Switched to Local SQLite backend');
  });

  $('firebase-config-form').addEventListener('submit', (e) => {
    e.preventDefault();
    $('fb-config-error').classList.add('hidden');
    try {
      const cfg = parseFirebaseConfigText($('fb-config-json').value);
      if (!cfg.apiKey || !cfg.projectId || !cfg.authDomain) {
        throw new Error('Config must include apiKey, authDomain, and projectId.');
      }
      saveFirebaseConfig(cfg);
      clearDemoOverride();
      $('firebase-modal').classList.add('hidden');
      updateBackendBadges();
      showToast(`Firebase project "${cfg.projectId}" connected!`);
    } catch (err) {
      $('fb-config-error').textContent = err.message;
      $('fb-config-error').classList.remove('hidden');
    }
  });

  // Navigation
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => setPage(btn.dataset.page));
  });
  document.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => setPage(btn.dataset.goto));
  });
  $('mobile-menu-btn').addEventListener('click', () => {
    $('sidebar').classList.toggle('open');
  });

  $('trend-range-toggle').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-days]');
    if (!btn) return;
    state.trendDays = Number(btn.dataset.days);
    $('trend-range-toggle').querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    if (state.dashboard) {
      renderTrendChart($('trend-chart-mount'), state.dashboard.logs, state.dashboard.user.target_duration_mins, state.trendDays);
    }
  });

  $('suggestion-filter-tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-filter]');
    if (!btn) return;
    state.suggestionFilter = btn.dataset.filter;
    $('suggestion-filter-tabs').querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    renderAll();
  });

  ['sim-extra-mins', 'sim-caffeine', 'sim-screens', 'sim-exercise', 'sim-cool', 'sim-winddown'].forEach((id) => {
    $(id).addEventListener('input', runSimulation);
  });

  // Soundscape Studio
  $('sound-master-btn').addEventListener('click', () => {
    if (soundEngine.playing) {
      soundEngine.stop();
    } else {
      soundEngine.start(Number($('sound-fade-select').value) || 0);
    }
  });

  ['pink', 'brown', 'ocean', 'delta'].forEach((ch) => {
    $(`vol-${ch}`).addEventListener('input', (e) => {
      const val = Number(e.target.value);
      $(`val-${ch}`).textContent = val;
      soundEngine.setChannelVolume(ch, val);
    });
  });

  const PRESETS = {
    rain: { pink: 75, brown: 25, ocean: 15, delta: 0 },
    cabin: { pink: 15, brown: 80, ocean: 0, delta: 20 },
    ocean: { pink: 25, brown: 20, ocean: 80, delta: 10 },
    focus: { pink: 20, brown: 35, ocean: 15, delta: 70 },
  };
  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = PRESETS[btn.dataset.preset];
      if (!p) return;
      Object.entries(p).forEach(([ch, val]) => {
        $(`vol-${ch}`).value = val;
        $(`val-${ch}`).textContent = val;
        soundEngine.setChannelVolume(ch, val);
      });
      if (!soundEngine.playing) {
        soundEngine.start(Number($('sound-fade-select').value) || 0);
      }
      showToast(`Applied "${btn.textContent}" soundscape`);
    });
  });

  $('open-report-btn').addEventListener('click', openReportModal);
  $('close-report-btn').addEventListener('click', () => $('report-modal').classList.add('hidden'));
  $('print-report-btn').addEventListener('click', () => window.print());

  $('timer-toggle-btn').addEventListener('click', async () => {
    try {
      if (!state.dashboard?.activeTimer) {
        await getBackend().startTimer();
        showToast('Bedtime sleep timer started. Rest well!');
        await refreshDashboard();
      } else {
        const res = await getBackend().stopTimer();
        await refreshDashboard();
        openSleepModal(res.draft);
      }
    } catch (err) {
      showToast(err.message, true);
    }
  });

  $('open-log-modal-btn').addEventListener('click', () => openSleepModal());
  $('hero-quick-log-btn').addEventListener('click', () => openSleepModal());
  $('close-modal-btn').addEventListener('click', closeSleepModal);
  $('cancel-modal-btn').addEventListener('click', closeSleepModal);
  document.querySelectorAll('#restfulness-picker button').forEach((btn) => {
    btn.addEventListener('click', () => setRestfulness(btn.dataset.val));
  });

  $('sleep-log-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('log-id').value;
    const payload = {
      sleep_date: $('log-date').value,
      bedtime: $('log-bedtime').value,
      waketime: $('log-waketime').value,
      latency_mins: Number($('log-latency').value),
      awakenings_count: Number($('log-awakenings').value),
      awake_mins: Number($('log-awake-mins').value),
      restfulness: Number($('log-restfulness').value),
      mood: $('log-mood').value,
      room_temp: $('log-temp').value,
      noise_level: $('log-noise').value,
      factor_caffeine_late: $('fac-caffeine').checked,
      factor_screen_before_bed: $('fac-screen').checked,
      factor_exercise: $('fac-exercise').checked,
      factor_late_meal: $('fac-meal').checked,
      factor_alcohol: $('fac-alcohol').checked,
      factor_high_stress: $('fac-stress').checked,
      factor_wind_down: $('fac-winddown').checked,
      notes: $('log-notes').value,
    };

    try {
      if (id) {
        await getBackend().updateLog(id, payload);
        showToast('Sleep log updated');
      } else {
        await getBackend().createLog(payload);
        showToast('Sleep log saved & insights updated');
      }
      closeSleepModal();
      await refreshDashboard();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.body.addEventListener('click', async (e) => {
    const toggleRoutineBtn = e.target.closest('[data-toggle-routine]');
    if (toggleRoutineBtn) {
      try {
        await getBackend().toggleRoutineItem(toggleRoutineBtn.dataset.toggleRoutine);
        await refreshDashboard();
      } catch (err) {
        showToast(err.message, true);
      }
      return;
    }

    const delRoutineBtn = e.target.closest('[data-delete-routine]');
    if (delRoutineBtn) {
      try {
        await getBackend().deleteRoutineItem(delRoutineBtn.dataset.deleteRoutine);
        await refreshDashboard();
      } catch (err) {
        showToast(err.message, true);
      }
      return;
    }

    const sugBtn = e.target.closest('[data-sug-key]');
    if (sugBtn) {
      const key = sugBtn.dataset.sugKey;
      const status = sugBtn.dataset.sugStatus;
      const sug = state.dashboard?.suggestions?.find((s) => s.key === key);
      try {
        await getBackend().setSuggestionStatus(key, status, status === 'adopted' ? sug?.routineSuggestion : undefined);
        showToast(
          status === 'adopted' ? 'Added to your Wind-Down Routine!' :
          status === 'completed' ? 'Suggestion marked completed' : 'Suggestion dismissed'
        );
        await refreshDashboard();
      } catch (err) {
        showToast(err.message, true);
      }
      return;
    }

    const editLogBtn = e.target.closest('[data-edit-log]');
    if (editLogBtn) {
      const log = state.dashboard?.logs?.find((l) => String(l.id) === String(editLogBtn.dataset.editLog));
      if (log) openSleepModal(log);
      return;
    }

    const delLogBtn = e.target.closest('[data-delete-log]');
    if (delLogBtn) {
      try {
        await getBackend().deleteLog(delLogBtn.dataset.deleteLog);
        showToast('Sleep log deleted');
        await refreshDashboard();
      } catch (err) {
        showToast(err.message, true);
      }
    }
  });

  $('add-routine-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await getBackend().addRoutineItem({
        title: $('new-routine-title').value,
        minutes_before_bed: Number($('new-routine-mins').value) || 30,
        category: 'mindfulness',
      });
      $('new-routine-title').value = '';
      showToast('Wind-down habit added');
      await refreshDashboard();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  $('breathing-toggle-btn').addEventListener('click', startBreathing);

  const updateCycles = async () => {
    $('calc-waketime').dataset.touched = '1';
    try {
      const w = $('calc-waketime').value || '07:00';
      const l = $('calc-latency').value || 15;
      const data = await getBackend().getCycles(w, l);
      renderCycleList($('cycle-calc-results'), data.windows);
    } catch {
      // Ignore partial time input
    }
  };
  $('calc-waketime').addEventListener('input', updateCycles);
  $('calc-latency').addEventListener('input', updateCycles);

  $('history-search').addEventListener('input', () => {
    if (state.dashboard) renderHistoryTable(state.dashboard.logs);
  });

  $('export-csv-btn').addEventListener('click', () => downloadLogs('csv'));
  $('export-json-btn').addEventListener('click', () => downloadLogs('json'));

  $('reset-demo-btn').addEventListener('click', async () => {
    try {
      state.dashboard = await getBackend().resetDemoData();
      renderAll();
      showToast('Sample sleep dataset loaded');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  $('profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await getBackend().updateProfile({
        name: $('prof-name').value,
        chronotype: $('prof-chronotype').value,
        target_duration_mins: Math.round(Number($('prof-duration').value) * 60),
        target_bedtime: $('prof-bedtime').value,
        target_waketime: $('prof-waketime').value,
        caffeine_cutoff: $('prof-caffeine').value,
      });
      showToast('Sleep goals updated & historical scores recalculated');
      await refreshDashboard();
    } catch (err) {
      showToast(err.message, true);
    }
  });
}

bindEvents();
refreshDashboard();
