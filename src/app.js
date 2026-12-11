const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { URL } = require('node:url');
const { createDatabase } = require('./db/database');
const {
  analyzeSleepEntry,
  computeDashboardMetrics,
  computeFactorCorrelations,
  computeSleepCycles,
  generateNightHypnogram,
  computeCircadianSchedule,
  computeRecoveryPlan,
  formatMinutesToHHMM,
} = require('./services/sleepAnalyzer');
const { generateSuggestions } = require('./services/suggestionEngine');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const SESSION_COOKIE = 'sleeptrack_sid';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function sanitizeUser(user) {
  if (!user) return null;
  const { password_hash, ...safe } = user;
  return safe;
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

function sendJson(res, status, data, headers = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(body);
}

function sendText(res, status, text, contentType = 'text/plain; charset=utf-8', headers = {}) {
  res.writeHead(status, {
    'Content-Type': contentType,
    ...headers,
  });
  res.end(text);
}

async function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error('Request payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function createApp(dbPath) {
  const ctx = createDatabase(dbPath);
  const { db, hashPassword, verifyPassword, insertSleepLogRow, seedDefaultRoutine, seedDemoDataForUser, ensureDemoUser } = ctx;

  function createSessionCookie(userId) {
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, userId, expiresAt);
    return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${14 * 24 * 60 * 60}`;
  }

  function getSessionUser(req) {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE];
    if (!token) return null;

    const session = db.prepare('SELECT * FROM sessions WHERE token = ?').get(token);
    if (!session) return null;
    if (new Date(session.expires_at).getTime() < Date.now()) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
      return null;
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(session.user_id);
    return user || null;
  }

  function getRoutineData(userId, dateStr = todayIsoDate()) {
    const items = db
      .prepare('SELECT * FROM routine_items WHERE user_id = ? AND is_active = 1 ORDER BY minutes_before_bed DESC, id ASC')
      .all(userId);
    const completions = db
      .prepare('SELECT routine_item_id FROM routine_completions WHERE user_id = ? AND completed_date = ?')
      .all(userId, dateStr);
    const completedSet = new Set(completions.map((c) => c.routine_item_id));

    // Calculate 7-day completion consistency
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 6);
    const weekAgoStr = weekAgo.toISOString().slice(0, 10);
    const recentCompletions = db
      .prepare('SELECT COUNT(*) AS cnt FROM routine_completions WHERE user_id = ? AND completed_date >= ?')
      .get(userId, weekAgoStr);
    const possible = Math.max(1, items.length * 7);
    const weeklyAdherencePct = items.length ? Math.min(100, Math.round((recentCompletions.cnt / possible) * 100)) : 0;

    return {
      date: dateStr,
      weeklyAdherencePct,
      items: items.map((item) => ({
        ...item,
        completedToday: completedSet.has(item.id),
      })),
    };
  }

  function buildDashboardPayload(user) {
    const logs = db
      .prepare('SELECT * FROM sleep_logs WHERE user_id = ? ORDER BY sleep_date DESC, id DESC LIMIT 90')
      .all(user.id);
    const metrics = computeDashboardMetrics(logs, user);
    const correlations = computeFactorCorrelations(logs);
    const states = db.prepare('SELECT suggestion_key, status FROM suggestion_states WHERE user_id = ?').all(user.id);
    const stateMap = {};
    for (const s of states) stateMap[s.suggestion_key] = s.status;

    const suggestions = generateSuggestions({
      logs,
      metrics,
      correlations,
      userGoals: user,
      stateMap,
    });

    const routine = getRoutineData(user.id);
    const activeTimer = db.prepare('SELECT * FROM active_sleep_timer WHERE user_id = ?').get(user.id) || null;
    const hypnogram = metrics.latestLog ? generateNightHypnogram(metrics.latestLog) : [];
    const circadianSchedule = computeCircadianSchedule(user);
    const recoveryPlan = computeRecoveryPlan(logs, metrics, user);

    return {
      user: sanitizeUser(user),
      metrics,
      correlations,
      suggestions,
      logs,
      routine,
      activeTimer,
      hypnogram,
      circadianSchedule,
      recoveryPlan,
    };
  }

  function serveStatic(reqPath, res) {
    const safePath = reqPath === '/' ? '/index.html' : reqPath === '/admin' ? '/admin.html' : reqPath;
    const normalized = path.normalize(safePath).replace(/^(\.\.[/\\])+/, '');
    const filePath = path.join(PUBLIC_DIR, normalized);

    if (!filePath.startsWith(PUBLIC_DIR)) {
      return sendText(res, 403, 'Forbidden');
    }

    fs.readFile(filePath, (err, content) => {
      if (err) {
        if (err.code === 'ENOENT' && !path.extname(filePath)) {
          // SPA fallback
          fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (err2, html) => {
            if (err2) return sendText(res, 404, 'Not Found');
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(html);
          });
          return;
        }
        return sendText(res, 404, 'Not Found');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      res.end(content);
    });
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const pathname = url.pathname;
      const method = req.method.toUpperCase();

      if (!pathname.startsWith('/api/')) {
        return serveStatic(pathname, res);
      }

      if (pathname === '/api/health' && method === 'GET') {
        return sendJson(res, 200, { ok: true, service: 'SleepTrack', timestamp: new Date().toISOString() });
      }

      if (pathname === '/api/cycles' && method === 'GET') {
        const waketime = url.searchParams.get('waketime') || '07:00';
        const latency = Number(url.searchParams.get('latency') || 15);
        return sendJson(res, 200, { windows: computeSleepCycles(waketime, latency) });
      }

      if (pathname === '/api/simulate' && method === 'POST') {
        const authed = getSessionUser(req);
        if (!authed) return sendJson(res, 401, { error: 'Authentication required.' });
        const body = await readJsonBody(req);
        const logs = db.prepare('SELECT * FROM sleep_logs WHERE user_id = ? ORDER BY sleep_date DESC LIMIT 14').all(authed.id);
        const metrics = computeDashboardMetrics(logs, authed);
        const correlations = computeFactorCorrelations(logs);

        const baseScore = metrics.avgScore || 70;
        const extraMins = Number(body.extraSleepMins) || 0;
        let projectedDelta = (extraMins / 15) * 2.2;

        const addImpact = (key, enabled, fallbackDelta) => {
          if (!enabled) return;
          const corr = correlations.find((c) => c.key === key);
          projectedDelta += corr ? Math.abs(corr.scoreDelta) * 0.75 : fallbackDelta;
        };

        addImpact('factor_caffeine_late', body.cutCaffeine, 4.5);
        addImpact('factor_screen_before_bed', body.cutScreens, 5.0);
        addImpact('factor_exercise', body.addExercise, 4.0);
        addImpact('room_temp_cool', body.coolRoom, 3.0);
        addImpact('factor_wind_down', body.addWindDown, 3.5);

        const projectedScore = Math.min(100, Math.round(baseScore + projectedDelta));
        const projectedDurationMins = Math.min(600, (metrics.avgDurationMins || 420) + extraMins);
        const newDebtMins = Math.max(0, (metrics.sleepDebt7dMins || 0) - extraMins * 7);

        return sendJson(res, 200, {
          baseScore,
          projectedScore,
          scoreGain: Math.max(0, projectedScore - baseScore),
          projectedDurationMins,
          newDebtMins,
        });
      }

      // --- Auth routes ---
      if (pathname === '/api/auth/register' && method === 'POST') {
        const body = await readJsonBody(req);
        const name = String(body.name || '').trim();
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');

        if (!name || !email || password.length < 6) {
          return sendJson(res, 400, { error: 'Name, valid email, and password (6+ chars) are required.' });
        }
        const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
        if (existing) {
          return sendJson(res, 409, { error: 'An account with that email already exists.' });
        }

        const now = new Date().toISOString();
        const info = db
          .prepare(
            `INSERT INTO users (name, email, password_hash, chronotype, target_duration_mins, target_bedtime, target_waketime, caffeine_cutoff, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            name,
            email,
            hashPassword(password),
            body.chronotype || 'intermediate',
            Number(body.target_duration_mins) || 480,
            body.target_bedtime || '23:00',
            body.target_waketime || '07:00',
            body.caffeine_cutoff || '14:00',
            now
          );
        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
        seedDefaultRoutine(user.id);
        const cookie = createSessionCookie(user.id);
        return sendJson(res, 201, { user: sanitizeUser(user) }, { 'Set-Cookie': cookie });
      }

      if (pathname === '/api/auth/login' && method === 'POST') {
        const body = await readJsonBody(req);
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');
        const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
        if (!user || !verifyPassword(password, user.password_hash)) {
          return sendJson(res, 401, { error: 'Invalid email or password.' });
        }
        const cookie = createSessionCookie(user.id);
        return sendJson(res, 200, { user: sanitizeUser(user) }, { 'Set-Cookie': cookie });
      }

      if (pathname === '/api/auth/demo' && method === 'POST') {
        const demoUser = ensureDemoUser();
        const cookie = createSessionCookie(demoUser.id);
        return sendJson(res, 200, { user: sanitizeUser(demoUser) }, { 'Set-Cookie': cookie });
      }

      if (pathname === '/api/auth/logout' && method === 'POST') {
        const cookies = parseCookies(req.headers.cookie);
        if (cookies[SESSION_COOKIE]) {
          db.prepare('DELETE FROM sessions WHERE token = ?').run(cookies[SESSION_COOKIE]);
        }
        return sendJson(
          res,
          200,
          { ok: true },
          { 'Set-Cookie': `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` }
        );
      }

      if (pathname === '/api/admin/login' && method === 'POST') {
        const body = await readJsonBody(req);
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');
        const adminUser = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
        if (!adminUser || !verifyPassword(password, adminUser.password_hash)) {
          return sendJson(res, 401, { error: 'Invalid administrator credentials.' });
        }
        if (adminUser.role !== 'admin') {
          return sendJson(res, 403, { error: 'Access denied. Administrator role is required.' });
        }
        const cookie = createSessionCookie(adminUser.id);
        return sendJson(res, 200, { user: sanitizeUser(adminUser) }, { 'Set-Cookie': cookie });
      }

      // Require authenticated user for remaining routes
      const user = getSessionUser(req);
      if (!user) {
        return sendJson(res, 401, { error: 'Authentication required.' });
      }

      if (pathname === '/api/auth/me' && method === 'GET') {
        return sendJson(res, 200, { user: sanitizeUser(user) });
      }

      // --- Admin User Tracking Endpoints ---
      if (pathname === '/api/admin/overview' && method === 'GET') {
        if (user.role !== 'admin') {
          return sendJson(res, 403, { error: 'Administrator access required.' });
        }
        const trackedUsers = db
          .prepare("SELECT * FROM users WHERE role != 'admin' ORDER BY created_at DESC")
          .all();

        let totalLogs = 0;
        let scoreSum = 0;
        let scoredUsers = 0;
        let atRiskCount = 0;
        let activeUsers7d = 0;
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const sevenStr = sevenDaysAgo.toISOString().slice(0, 10);

        const usersList = trackedUsers.map((u) => {
          const logs = db
            .prepare('SELECT * FROM sleep_logs WHERE user_id = ? ORDER BY sleep_date DESC, id DESC LIMIT 30')
            .all(u.id);
          const metrics = computeDashboardMetrics(logs, u);
          const correlations = computeFactorCorrelations(logs);
          const suggestions = generateSuggestions({ logs, metrics, correlations, userGoals: u, stateMap: {} });

          totalLogs += logs.length;
          if (logs.length > 0) {
            scoreSum += metrics.avgScore;
            scoredUsers += 1;
            if (logs[0].sleep_date >= sevenStr) activeUsers7d += 1;
          }

          let status = 'No Data';
          if (logs.length > 0) {
            if (metrics.avgScore < 68 || metrics.sleepDebt7dMins >= 240) {
              status = 'At Risk';
              atRiskCount += 1;
            } else if (metrics.avgScore < 80 || metrics.consistencyPct < 75) {
              status = 'Monitor';
            } else {
              status = 'Optimal';
            }
          }

          return {
            id: u.id,
            name: u.name,
            email: u.email,
            chronotype: u.chronotype,
            target_duration_mins: u.target_duration_mins,
            totalLogs: logs.length,
            latestSleepDate: logs[0]?.sleep_date || null,
            avgScore: metrics.avgScore,
            avgDurationMins: metrics.avgDurationMins,
            avgEfficiency: metrics.avgEfficiency,
            consistencyPct: metrics.consistencyPct,
            sleepDebt7dMins: metrics.sleepDebt7dMins,
            status,
            topIssue: suggestions[0]?.title || 'On track',
          };
        });

        return sendJson(res, 200, {
          admin: sanitizeUser(user),
          summary: {
            totalUsers: usersList.length,
            activeUsers7d,
            totalLogs,
            platformAvgScore: scoredUsers ? Math.round(scoreSum / scoredUsers) : 0,
            atRiskCount,
          },
          users: usersList,
        });
      }

      const adminUserMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
      if (adminUserMatch && method === 'GET') {
        if (user.role !== 'admin') {
          return sendJson(res, 403, { error: 'Administrator access required.' });
        }
        const targetId = Number(adminUserMatch[1]);
        const target = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
        if (!target) {
          return sendJson(res, 404, { error: 'Tracked user not found.' });
        }
        const logs = db
          .prepare('SELECT * FROM sleep_logs WHERE user_id = ? ORDER BY sleep_date DESC, id DESC LIMIT 30')
          .all(target.id);
        const metrics = computeDashboardMetrics(logs, target);
        const correlations = computeFactorCorrelations(logs);
        const suggestions = generateSuggestions({ logs, metrics, correlations, userGoals: target, stateMap: {} });
        const hypnogram = metrics.latestLog ? generateNightHypnogram(metrics.latestLog) : [];
        return sendJson(res, 200, {
          user: sanitizeUser(target),
          metrics,
          correlations,
          suggestions,
          hypnogram,
          logs,
        });
      }

      if (pathname === '/api/dashboard' && method === 'GET') {
        return sendJson(res, 200, buildDashboardPayload(user));
      }

      if (pathname === '/api/profile' && method === 'PUT') {
        const body = await readJsonBody(req);
        const name = String(body.name || user.name).trim() || user.name;
        const chronotype = ['early', 'intermediate', 'owl'].includes(body.chronotype) ? body.chronotype : user.chronotype;
        const targetDuration = Math.max(240, Math.min(720, Number(body.target_duration_mins) || user.target_duration_mins));
        const targetBedtime = body.target_bedtime || user.target_bedtime;
        const targetWaketime = body.target_waketime || user.target_waketime;
        const caffeineCutoff = body.caffeine_cutoff || user.caffeine_cutoff;

        db.prepare(
          `UPDATE users SET name = ?, chronotype = ?, target_duration_mins = ?, target_bedtime = ?, target_waketime = ?, caffeine_cutoff = ? WHERE id = ?`
        ).run(name, chronotype, targetDuration, targetBedtime, targetWaketime, caffeineCutoff, user.id);

        const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
        // Recompute scores on existing logs to reflect updated goals
        const logs = db.prepare('SELECT * FROM sleep_logs WHERE user_id = ?').all(user.id);
        const updateLogScore = db.prepare('UPDATE sleep_logs SET sleep_score = ? WHERE id = ?');
        for (const l of logs) {
          const recalculated = analyzeSleepEntry(l, updatedUser);
          updateLogScore.run(recalculated.sleep_score, l.id);
        }

        return sendJson(res, 200, { user: sanitizeUser(updatedUser) });
      }

      if (pathname === '/api/demo/reset' && method === 'POST') {
        seedDemoDataForUser(user.id);
        return sendJson(res, 200, buildDashboardPayload(user));
      }

      // --- Sleep Logs CRUD ---
      if (pathname === '/api/logs' && method === 'GET') {
        const limit = Math.min(365, Math.max(1, Number(url.searchParams.get('limit') || 90)));
        const search = String(url.searchParams.get('search') || '').trim().toLowerCase();
        let logs = db
          .prepare('SELECT * FROM sleep_logs WHERE user_id = ? ORDER BY sleep_date DESC, id DESC LIMIT ?')
          .all(user.id, limit);
        if (search) {
          logs = logs.filter(
            (l) =>
              l.sleep_date.includes(search) ||
              l.notes.toLowerCase().includes(search) ||
              l.mood.toLowerCase().includes(search)
          );
        }
        return sendJson(res, 200, { logs });
      }

      if (pathname === '/api/logs/export' && method === 'GET') {
        const format = url.searchParams.get('format') === 'csv' ? 'csv' : 'json';
        const logs = db.prepare('SELECT * FROM sleep_logs WHERE user_id = ? ORDER BY sleep_date DESC, id DESC').all(user.id);
        if (format === 'csv') {
          const headers = [
            'sleep_date',
            'bedtime',
            'waketime',
            'actual_sleep_mins',
            'time_in_bed_mins',
            'sleep_efficiency',
            'latency_mins',
            'awakenings_count',
            'sleep_score',
            'restfulness',
            'mood',
            'deep_pct',
            'rem_pct',
            'light_pct',
            'room_temp',
            'noise_level',
            'notes',
          ];
          const rows = [headers.join(',')];
          for (const l of logs) {
            rows.push(
              headers
                .map((h) => {
                  const v = String(l[h] ?? '').replace(/"/g, '""');
                  return `"${v}"`;
                })
                .join(',')
            );
          }
          return sendText(res, 200, rows.join('\n'), 'text/csv; charset=utf-8', {
            'Content-Disposition': 'attachment; filename="sleeptrack-history.csv"',
          });
        }
        return sendText(res, 200, JSON.stringify({ exportedAt: new Date().toISOString(), logs }, null, 2), 'application/json; charset=utf-8', {
          'Content-Disposition': 'attachment; filename="sleeptrack-history.json"',
        });
      }

      if (pathname === '/api/logs' && method === 'POST') {
        const body = await readJsonBody(req);
        if (!body.sleep_date || !body.bedtime || !body.waketime) {
          return sendJson(res, 400, { error: 'sleep_date, bedtime, and waketime are required.' });
        }
        const created = insertSleepLogRow(user.id, body, user);
        return sendJson(res, 201, { log: created });
      }

      const logMatch = pathname.match(/^\/api\/logs\/(\d+)$/);
      if (logMatch) {
        const logId = Number(logMatch[1]);
        const existing = db.prepare('SELECT * FROM sleep_logs WHERE id = ? AND user_id = ?').get(logId, user.id);
        if (!existing) {
          return sendJson(res, 404, { error: 'Sleep log not found.' });
        }

        if (method === 'PUT') {
          const body = await readJsonBody(req);
          const merged = { ...existing, ...body };
          const analyzed = analyzeSleepEntry(merged, user);
          db.prepare(
            `UPDATE sleep_logs SET
              sleep_date = ?, bedtime = ?, waketime = ?, latency_mins = ?, awakenings_count = ?, awake_mins = ?,
              time_in_bed_mins = ?, actual_sleep_mins = ?, sleep_efficiency = ?, restfulness = ?, mood = ?, sleep_score = ?,
              deep_pct = ?, rem_pct = ?, light_pct = ?,
              factor_caffeine_late = ?, factor_screen_before_bed = ?, factor_exercise = ?, factor_late_meal = ?,
              factor_alcohol = ?, factor_high_stress = ?, factor_wind_down = ?,
              room_temp = ?, noise_level = ?, notes = ?
             WHERE id = ? AND user_id = ?`
          ).run(
            analyzed.sleep_date,
            analyzed.bedtime,
            analyzed.waketime,
            analyzed.latency_mins,
            analyzed.awakenings_count,
            analyzed.awake_mins,
            analyzed.time_in_bed_mins,
            analyzed.actual_sleep_mins,
            analyzed.sleep_efficiency,
            analyzed.restfulness,
            analyzed.mood,
            analyzed.sleep_score,
            analyzed.deep_pct,
            analyzed.rem_pct,
            analyzed.light_pct,
            analyzed.factor_caffeine_late,
            analyzed.factor_screen_before_bed,
            analyzed.factor_exercise,
            analyzed.factor_late_meal,
            analyzed.factor_alcohol,
            analyzed.factor_high_stress,
            analyzed.factor_wind_down,
            analyzed.room_temp,
            analyzed.noise_level,
            analyzed.notes,
            logId,
            user.id
          );
          const updated = db.prepare('SELECT * FROM sleep_logs WHERE id = ?').get(logId);
          return sendJson(res, 200, { log: updated });
        }

        if (method === 'DELETE') {
          db.prepare('DELETE FROM sleep_logs WHERE id = ? AND user_id = ?').run(logId, user.id);
          return sendJson(res, 200, { ok: true, deletedId: logId });
        }
      }

      // --- Live Sleep Timer ---
      if (pathname === '/api/timer' && method === 'GET') {
        const timer = db.prepare('SELECT * FROM active_sleep_timer WHERE user_id = ?').get(user.id) || null;
        return sendJson(res, 200, { activeTimer: timer });
      }

      if (pathname === '/api/timer/start' && method === 'POST') {
        const body = await readJsonBody(req);
        const startedAt = new Date().toISOString();
        const notes = String(body.notes || '').slice(0, 500);
        db.prepare(
          `INSERT INTO active_sleep_timer (user_id, started_at, notes)
           VALUES (?, ?, ?)
           ON CONFLICT(user_id) DO UPDATE SET started_at = excluded.started_at, notes = excluded.notes`
        ).run(user.id, startedAt, notes);
        return sendJson(res, 200, { activeTimer: { user_id: user.id, started_at: startedAt, notes } });
      }

      if (pathname === '/api/timer/stop' && method === 'POST') {
        const timer = db.prepare('SELECT * FROM active_sleep_timer WHERE user_id = ?').get(user.id);
        if (!timer) {
          return sendJson(res, 404, { error: 'No active sleep timer.' });
        }
        db.prepare('DELETE FROM active_sleep_timer WHERE user_id = ?').run(user.id);
        const start = new Date(timer.started_at);
        const end = new Date();
        const bedtime = formatMinutesToHHMM(start.getHours() * 60 + start.getMinutes());
        const waketime = formatMinutesToHHMM(end.getHours() * 60 + end.getMinutes());
        const sleepDate = start.toISOString().slice(0, 10);
        return sendJson(res, 200, {
          draft: {
            sleep_date: sleepDate,
            bedtime,
            waketime: bedtime === waketime ? formatMinutesToHHMM(end.getHours() * 60 + end.getMinutes() + 1) : waketime,
            notes: timer.notes,
          },
        });
      }

      if (pathname === '/api/timer' && method === 'DELETE') {
        db.prepare('DELETE FROM active_sleep_timer WHERE user_id = ?').run(user.id);
        return sendJson(res, 200, { ok: true });
      }

      // --- Suggestions State ---
      const sugMatch = pathname.match(/^\/api\/suggestions\/([a-zA-Z0-9_-]+)\/status$/);
      if (sugMatch && method === 'POST') {
        const key = sugMatch[1];
        const body = await readJsonBody(req);
        const status = ['active', 'adopted', 'dismissed', 'completed'].includes(body.status) ? body.status : 'active';
        const now = new Date().toISOString();
        db.prepare(
          `INSERT INTO suggestion_states (user_id, suggestion_key, status, updated_at)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(user_id, suggestion_key) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at`
        ).run(user.id, key, status, now);

        if (status === 'adopted' && body.routineSuggestion && body.routineSuggestion.title) {
          const exists = db
            .prepare('SELECT id FROM routine_items WHERE user_id = ? AND title = ? AND is_active = 1')
            .get(user.id, body.routineSuggestion.title);
          if (!exists) {
            db.prepare(
              'INSERT INTO routine_items (user_id, title, category, minutes_before_bed, is_active, created_at) VALUES (?, ?, ?, ?, 1, ?)'
            ).run(
              user.id,
              body.routineSuggestion.title,
              body.routineSuggestion.category || 'mindfulness',
              Number(body.routineSuggestion.minutes_before_bed) || 30,
              now
            );
          }
        }
        return sendJson(res, 200, { key, status, routine: getRoutineData(user.id) });
      }

      // --- Wind-down Routine ---
      if (pathname === '/api/routine' && method === 'GET') {
        return sendJson(res, 200, getRoutineData(user.id));
      }

      if (pathname === '/api/routine' && method === 'POST') {
        const body = await readJsonBody(req);
        const title = String(body.title || '').trim();
        if (!title) return sendJson(res, 400, { error: 'Routine title is required.' });
        const now = new Date().toISOString();
        db.prepare(
          'INSERT INTO routine_items (user_id, title, category, minutes_before_bed, is_active, created_at) VALUES (?, ?, ?, ?, 1, ?)'
        ).run(user.id, title.slice(0, 140), body.category || 'mindfulness', Number(body.minutes_before_bed) || 30, now);
        return sendJson(res, 201, getRoutineData(user.id));
      }

      const routineToggleMatch = pathname.match(/^\/api\/routine\/(\d+)\/toggle$/);
      if (routineToggleMatch && method === 'POST') {
        const itemId = Number(routineToggleMatch[1]);
        const item = db.prepare('SELECT * FROM routine_items WHERE id = ? AND user_id = ?').get(itemId, user.id);
        if (!item) return sendJson(res, 404, { error: 'Routine item not found.' });
        const dateStr = todayIsoDate();
        const existing = db
          .prepare('SELECT id FROM routine_completions WHERE routine_item_id = ? AND completed_date = ?')
          .get(itemId, dateStr);
        if (existing) {
          db.prepare('DELETE FROM routine_completions WHERE id = ?').run(existing.id);
        } else {
          db.prepare('INSERT INTO routine_completions (user_id, routine_item_id, completed_date) VALUES (?, ?, ?)').run(
            user.id,
            itemId,
            dateStr
          );
        }
        return sendJson(res, 200, getRoutineData(user.id, dateStr));
      }

      const routineDelMatch = pathname.match(/^\/api\/routine\/(\d+)$/);
      if (routineDelMatch && method === 'DELETE') {
        const itemId = Number(routineDelMatch[1]);
        db.prepare('DELETE FROM routine_items WHERE id = ? AND user_id = ?').run(itemId, user.id);
        return sendJson(res, 200, getRoutineData(user.id));
      }

      return sendJson(res, 404, { error: 'Endpoint not found.' });
    } catch (err) {
      const status = err.message && err.message.includes('Invalid') ? 400 : 500;
      return sendJson(res, status, { error: err.message || 'Internal server error' });
    }
  });

  return { server, ctx };
}

module.exports = {
  createApp,
};
