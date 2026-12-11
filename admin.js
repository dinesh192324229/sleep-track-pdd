import { getBackend, clearDemoOverride } from './backend.js';
import { renderHypnogramChart, renderTrendChart } from './charts.js';

const adminState = {
  overview: null,
  statusFilter: 'all',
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
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}

function showToast(msg, isError = false) {
  const container = $('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${isError ? 'error' : ''}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

function showAdminAuth() {
  $('admin-auth-view').classList.remove('hidden');
  $('admin-app-view').classList.add('hidden');
}

function showAdminApp() {
  $('admin-auth-view').classList.add('hidden');
  $('admin-app-view').classList.remove('hidden');
}

async function loadAdminOverview() {
  try {
    const data = await getBackend().getAdminOverview();
    adminState.overview = data;
    showAdminApp();
    renderAdminDashboard();
  } catch {
    showAdminAuth();
  }
}

function renderAdminDashboard() {
  const data = adminState.overview;
  if (!data) return;
  const { admin, summary, users } = data;

  $('admin-signed-label').textContent = `Signed in as ${admin.name} (${admin.email})`;
  $('adm-total-users').textContent = summary.totalUsers;
  $('adm-active-users').textContent = `Active (7d): ${summary.activeUsers7d}`;
  $('adm-total-logs').textContent = summary.totalLogs;
  $('adm-avg-score').textContent = `${summary.platformAvgScore}/100`;
  $('adm-at-risk').textContent = summary.atRiskCount;

  const q = ($('admin-user-search').value || '').trim().toLowerCase();
  const filtered = users.filter((u) => {
    const matchesStatus = adminState.statusFilter === 'all' || u.status === adminState.statusFilter;
    const matchesQuery =
      !q ||
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.topIssue.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const tbody = $('admin-users-tbody');
  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="9" class="muted-text" style="text-align:center;padding:24px;">No tracked users match the current filter.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered
    .map((u) => {
      const statusCls =
        u.status === 'Optimal' ? 'pill-teal' :
        u.status === 'Monitor' ? 'pill-amber' :
        u.status === 'At Risk' ? 'pill-rose' : 'pill-indigo';
      const scoreCls = u.avgScore >= 80 ? 'pill-teal' : u.avgScore >= 68 ? 'pill-indigo' : 'pill-rose';

      return `
        <tr>
          <td>
            <strong>${escapeHtml(u.name)}</strong>
            <div class="muted-text" style="font-size:0.76rem;">${escapeHtml(u.email)}</div>
          </td>
          <td><span class="pill ${statusCls}">${escapeHtml(u.status)}</span></td>
          <td><span class="pill ${scoreCls}">${u.totalLogs ? u.avgScore : '--'}</span></td>
          <td>${u.totalLogs ? formatMins(u.avgDurationMins) : '--'}</td>
          <td>${u.totalLogs ? `${u.consistencyPct}%` : '--'}</td>
          <td>${u.totalLogs ? formatMins(u.sleepDebt7dMins) : '--'}</td>
          <td>
            <div>${u.totalLogs} logs</div>
            <div class="muted-text" style="font-size:0.75rem;">${u.latestSleepDate || 'Never'}</div>
          </td>
          <td class="muted-text" style="max-width:220px;">${escapeHtml(u.topIssue)}</td>
          <td>
            <button type="button" class="btn btn-secondary btn-sm" data-inspect-user="${escapeHtml(u.id)}">Inspect</button>
          </td>
        </tr>
      `;
    })
    .join('');
}

async function inspectUser(userId) {
  try {
    const detail = await getBackend().getAdminUserDetail(userId);
    const { user, metrics, hypnogram, logs, suggestions } = detail;

    $('inspect-user-name').textContent = `${user.name} — Sleep Telemetry`;
    $('inspect-user-meta').textContent = `${user.email} • Chronotype: ${user.chronotype} • Goal: ${formatMins(user.target_duration_mins)} (${user.target_bedtime}–${user.target_waketime})`;

    $('inspect-kpis').innerHTML = `
      <div class="stat-box"><div class="label">7-Day Score</div><div class="val">${metrics.avgScore}/100</div></div>
      <div class="stat-box"><div class="label">Avg Sleep</div><div class="val">${formatMins(metrics.avgDurationMins)}</div></div>
      <div class="stat-box"><div class="label">Efficiency</div><div class="val">${metrics.avgEfficiency}%</div></div>
      <div class="stat-box"><div class="label">7-Day Debt</div><div class="val">${formatMins(metrics.sleepDebt7dMins)}</div></div>
    `;

    renderHypnogramChart($('inspect-hypnogram'), hypnogram, metrics.latestLog);
    renderTrendChart($('inspect-trend'), logs, user.target_duration_mins, 14);

    $('inspect-suggestions').innerHTML = suggestions
      .slice(0, 3)
      .map(
        (s) => `
        <div class="suggestion-card ${s.priority}">
          <div class="suggestion-top">
            <div class="suggestion-title">${escapeHtml(s.title)}</div>
            <span class="pill pill-indigo">${escapeHtml(s.category)}</span>
          </div>
          <p class="suggestion-reason">${escapeHtml(s.reason)}</p>
        </div>`
      )
      .join('') || '<p class="muted-text">No active suggestions.</p>';

    $('admin-user-modal').classList.remove('hidden');
  } catch (err) {
    showToast(err.message, true);
  }
}

function bindEvents() {
  $('admin-toggle-pw').addEventListener('click', () => {
    const input = $('admin-password');
    input.type = input.type === 'password' ? 'text' : 'password';
  });

  $('admin-login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('admin-login-error').classList.add('hidden');
    try {
      clearDemoOverride();
      await getBackend().adminLogin($('admin-email').value, $('admin-password').value);
      await loadAdminOverview();
      showToast('Signed into Admin Console');
    } catch (err) {
      $('admin-login-error').textContent = err.message;
      $('admin-login-error').classList.remove('hidden');
    }
  });

  $('admin-logout-btn').addEventListener('click', async () => {
    await getBackend().logout();
    adminState.overview = null;
    showAdminAuth();
  });

  $('admin-refresh-btn').addEventListener('click', async () => {
    await loadAdminOverview();
    showToast('User metrics refreshed');
  });

  $('admin-user-search').addEventListener('input', renderAdminDashboard);

  $('admin-status-filter').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-status]');
    if (!btn) return;
    adminState.statusFilter = btn.dataset.status;
    $('admin-status-filter').querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    renderAdminDashboard();
  });

  $('admin-users-tbody').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-inspect-user]');
    if (btn) inspectUser(btn.dataset.inspectUser);
  });

  $('close-inspect-btn').addEventListener('click', () => {
    $('admin-user-modal').classList.add('hidden');
  });
}

bindEvents();
loadAdminOverview();
