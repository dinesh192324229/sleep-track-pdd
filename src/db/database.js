const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { analyzeSleepEntry } = require('../services/sleepAnalyzer');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, key] = String(storedHash).split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function createDatabase(dbPath = path.join(__dirname, '..', '..', 'data', 'sleeptrack.db')) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      chronotype TEXT NOT NULL DEFAULT 'intermediate',
      target_duration_mins INTEGER NOT NULL DEFAULT 480,
      target_bedtime TEXT NOT NULL DEFAULT '23:00',
      target_waketime TEXT NOT NULL DEFAULT '07:00',
      caffeine_cutoff TEXT NOT NULL DEFAULT '14:00',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sleep_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      sleep_date TEXT NOT NULL,
      bedtime TEXT NOT NULL,
      waketime TEXT NOT NULL,
      latency_mins INTEGER NOT NULL DEFAULT 15,
      awakenings_count INTEGER NOT NULL DEFAULT 0,
      awake_mins INTEGER NOT NULL DEFAULT 0,
      time_in_bed_mins INTEGER NOT NULL,
      actual_sleep_mins INTEGER NOT NULL,
      sleep_efficiency REAL NOT NULL,
      restfulness INTEGER NOT NULL,
      mood TEXT NOT NULL DEFAULT 'okay',
      sleep_score INTEGER NOT NULL,
      deep_pct REAL NOT NULL,
      rem_pct REAL NOT NULL,
      light_pct REAL NOT NULL,
      factor_caffeine_late INTEGER NOT NULL DEFAULT 0,
      factor_screen_before_bed INTEGER NOT NULL DEFAULT 0,
      factor_exercise INTEGER NOT NULL DEFAULT 0,
      factor_late_meal INTEGER NOT NULL DEFAULT 0,
      factor_alcohol INTEGER NOT NULL DEFAULT 0,
      factor_high_stress INTEGER NOT NULL DEFAULT 0,
      factor_wind_down INTEGER NOT NULL DEFAULT 0,
      room_temp TEXT NOT NULL DEFAULT 'comfortable',
      noise_level TEXT NOT NULL DEFAULT 'quiet',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sleep_logs_user_date
      ON sleep_logs(user_id, sleep_date DESC, id DESC);

    CREATE TABLE IF NOT EXISTS routine_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'mindfulness',
      minutes_before_bed INTEGER NOT NULL DEFAULT 30,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS routine_completions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      routine_item_id INTEGER NOT NULL REFERENCES routine_items(id) ON DELETE CASCADE,
      completed_date TEXT NOT NULL,
      UNIQUE(routine_item_id, completed_date)
    );

    CREATE TABLE IF NOT EXISTS suggestion_states (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      suggestion_key TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, suggestion_key)
    );

    CREATE TABLE IF NOT EXISTS active_sleep_timer (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      started_at TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT ''
    );
  `);

  function isoDateOffset(daysAgo) {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    return d.toISOString().slice(0, 10);
  }

  function insertSleepLogRow(userId, rawInput, userGoals) {
    const analyzed = analyzeSleepEntry(rawInput, userGoals);
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT INTO sleep_logs (
        user_id, sleep_date, bedtime, waketime, latency_mins, awakenings_count, awake_mins,
        time_in_bed_mins, actual_sleep_mins, sleep_efficiency, restfulness, mood, sleep_score,
        deep_pct, rem_pct, light_pct,
        factor_caffeine_late, factor_screen_before_bed, factor_exercise, factor_late_meal,
        factor_alcohol, factor_high_stress, factor_wind_down,
        room_temp, noise_level, notes, created_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?
      )
    `);
    const info = stmt.run(
      userId,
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
      now
    );
    return db.prepare('SELECT * FROM sleep_logs WHERE id = ?').get(info.lastInsertRowid);
  }

  function seedDefaultRoutine(userId) {
    const existing = db.prepare('SELECT COUNT(*) AS cnt FROM routine_items WHERE user_id = ?').get(userId);
    if (existing.cnt > 0) return;

    const defaults = [
      { title: 'Caffeine cutoff by 14:00', category: 'caffeine', minutes_before_bed: 540 },
      { title: 'Dim overhead lights & use warm lamps', category: 'light', minutes_before_bed: 60 },
      { title: 'Dock phone outside bed reach (Digital Sunset)', category: 'light', minutes_before_bed: 45 },
      { title: 'Cool bedroom to 18°C & tidy sleep space', category: 'environment', minutes_before_bed: 30 },
      { title: '4-7-8 breathing or 10 min paper reading', category: 'mindfulness', minutes_before_bed: 15 },
    ];
    const now = new Date().toISOString();
    const insert = db.prepare(
      'INSERT INTO routine_items (user_id, title, category, minutes_before_bed, is_active, created_at) VALUES (?, ?, ?, ?, 1, ?)'
    );
    for (const item of defaults) {
      insert.run(userId, item.title, item.category, item.minutes_before_bed, now);
    }
  }

  function seedDemoDataForUser(userId) {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user) return;

    db.prepare('DELETE FROM sleep_logs WHERE user_id = ?').run(userId);

    // 14 realistic nights with meaningful habit patterns so analytics & suggestions shine
    const patterns = [
      { daysAgo: 14, bedtime: '23:15', waketime: '07:05', latency: 18, awakeCount: 1, awakeMins: 10, rest: 4, mood: 'refreshed', caf: 0, scr: 0, ex: 1, meal: 0, alc: 0, str: 0, wind: 1, temp: 'cool', noise: 'quiet', notes: 'Afternoon run + reading before bed.' },
      { daysAgo: 13, bedtime: '00:25', waketime: '07:00', latency: 34, awakeCount: 2, awakeMins: 22, rest: 2, mood: 'groggy', caf: 1, scr: 1, ex: 0, meal: 1, alc: 0, str: 1, wind: 0, temp: 'warm', noise: 'quiet', notes: 'Late coffee at 4 PM and worked on laptop late.' },
      { daysAgo: 12, bedtime: '23:45', waketime: '07:10', latency: 26, awakeCount: 1, awakeMins: 15, rest: 3, mood: 'okay', caf: 0, scr: 1, ex: 0, meal: 0, alc: 0, str: 1, wind: 0, temp: 'comfortable', noise: 'quiet', notes: 'Scrolled news in bed.' },
      { daysAgo: 11, bedtime: '23:00', waketime: '07:00', latency: 14, awakeCount: 0, awakeMins: 0, rest: 5, mood: 'energized', caf: 0, scr: 0, ex: 1, meal: 0, alc: 0, str: 0, wind: 1, temp: 'cool', noise: 'quiet', notes: 'Best sleep of the week. Cool room and herbal tea.' },
      { daysAgo: 10, bedtime: '23:20', waketime: '07:15', latency: 15, awakeCount: 1, awakeMins: 8, rest: 4, mood: 'refreshed', caf: 0, scr: 0, ex: 1, meal: 0, alc: 0, str: 0, wind: 1, temp: 'cool', noise: 'quiet', notes: 'Consistent schedule felt effortless.' },
      { daysAgo: 9, bedtime: '01:10', waketime: '08:45', latency: 20, awakeCount: 2, awakeMins: 28, rest: 2, mood: 'tired', caf: 0, scr: 1, ex: 0, meal: 1, alc: 1, str: 0, wind: 0, temp: 'warm', noise: 'moderate', notes: 'Weekend dinner out, late bedtime.' },
      { daysAgo: 8, bedtime: '00:50', waketime: '08:30', latency: 25, awakeCount: 2, awakeMins: 20, rest: 3, mood: 'okay', caf: 1, scr: 1, ex: 0, meal: 0, alc: 1, str: 0, wind: 0, temp: 'comfortable', noise: 'quiet', notes: 'Sunday shift made falling asleep harder.' },
      { daysAgo: 7, bedtime: '23:35', waketime: '06:50', latency: 32, awakeCount: 1, awakeMins: 18, rest: 3, mood: 'tired', caf: 1, scr: 1, ex: 0, meal: 0, alc: 0, str: 1, wind: 0, temp: 'warm', noise: 'quiet', notes: 'Monday deadline stress + late iced latte.' },
      { daysAgo: 6, bedtime: '23:10', waketime: '07:00', latency: 16, awakeCount: 1, awakeMins: 10, rest: 4, mood: 'refreshed', caf: 0, scr: 0, ex: 1, meal: 0, alc: 0, str: 0, wind: 1, temp: 'cool', noise: 'quiet', notes: '30-min evening walk and warm shower.' },
      { daysAgo: 5, bedtime: '23:55', waketime: '06:45', latency: 28, awakeCount: 2, awakeMins: 25, rest: 2, mood: 'groggy', caf: 1, scr: 1, ex: 0, meal: 1, alc: 0, str: 1, wind: 0, temp: 'warm', noise: 'noisy', notes: 'Street noise + ate dinner at 9:45 PM.' },
      { daysAgo: 4, bedtime: '23:05', waketime: '07:05', latency: 12, awakeCount: 0, awakeMins: 0, rest: 5, mood: 'energized', caf: 0, scr: 0, ex: 1, meal: 0, alc: 0, str: 0, wind: 1, temp: 'cool', noise: 'quiet', notes: '4-7-8 breathing worked in under 12 minutes.' },
      { daysAgo: 3, bedtime: '23:50', waketime: '06:55', latency: 30, awakeCount: 1, awakeMins: 15, rest: 3, mood: 'okay', caf: 1, scr: 1, ex: 0, meal: 0, alc: 0, str: 0, wind: 0, temp: 'comfortable', noise: 'quiet', notes: 'Watched two episodes right before bed.' },
      { daysAgo: 2, bedtime: '00:35', waketime: '07:10', latency: 36, awakeCount: 2, awakeMins: 24, rest: 2, mood: 'tired', caf: 1, scr: 1, ex: 0, meal: 1, alc: 0, str: 1, wind: 0, temp: 'warm', noise: 'quiet', notes: 'Restless first half of night.' },
      { daysAgo: 1, bedtime: '23:15', waketime: '07:00', latency: 17, awakeCount: 1, awakeMins: 9, rest: 4, mood: 'refreshed', caf: 0, scr: 0, ex: 1, meal: 0, alc: 0, str: 0, wind: 1, temp: 'cool', noise: 'quiet', notes: 'Phone docked outside bedroom at 22:30.' },
    ];

    for (const p of patterns) {
      insertSleepLogRow(
        userId,
        {
          sleep_date: isoDateOffset(p.daysAgo),
          bedtime: p.bedtime,
          waketime: p.waketime,
          latency_mins: p.latency,
          awakenings_count: p.awakeCount,
          awake_mins: p.awakeMins,
          restfulness: p.rest,
          mood: p.mood,
          factor_caffeine_late: p.caf,
          factor_screen_before_bed: p.scr,
          factor_exercise: p.ex,
          factor_late_meal: p.meal,
          factor_alcohol: p.alc,
          factor_high_stress: p.str,
          factor_wind_down: p.wind,
          room_temp: p.temp,
          noise_level: p.noise,
          notes: p.notes,
        },
        user
      );
    }

    seedDefaultRoutine(userId);
    const items = db.prepare('SELECT id FROM routine_items WHERE user_id = ?').all(userId);
    const insertComp = db.prepare(
      'INSERT OR IGNORE INTO routine_completions (user_id, routine_item_id, completed_date) VALUES (?, ?, ?)'
    );
    for (const d of [3, 2, 1]) {
      const dateStr = isoDateOffset(d);
      items.slice(0, 4).forEach((it) => insertComp.run(userId, it.id, dateStr));
    }
  }

  function ensureDemoUser() {
    const existing = db.prepare('SELECT * FROM users WHERE email = ?').get('demo@sleeptrack.app');
    if (existing) return existing;

    const now = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, chronotype, target_duration_mins, target_bedtime, target_waketime, caffeine_cutoff, created_at)
         VALUES (?, ?, ?, 'intermediate', 480, '23:00', '07:00', '14:00', ?)`
      )
      .run('Alex Rivera', 'demo@sleeptrack.app', hashPassword('SleepWell2026!'), now);

    const demoUser = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
    seedDemoDataForUser(demoUser.id);
    return demoUser;
  }

  function ensureAdminAndSampleCohort() {
    // Migration guard if upgrading an older database file
    const cols = db.prepare('PRAGMA table_info(users)').all();
    if (!cols.some((c) => c.name === 'role')) {
      db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user';");
    }

    const now = new Date().toISOString();
    const admin = db.prepare('SELECT * FROM users WHERE email = ?').get('admin@sleeptrack.app');
    if (!admin) {
      db.prepare(
        `INSERT INTO users (name, email, password_hash, role, chronotype, target_duration_mins, target_bedtime, target_waketime, caffeine_cutoff, created_at)
         VALUES (?, ?, ?, 'admin', 'intermediate', 480, '23:00', '07:00', '14:00', ?)`
      ).run('SleepTrack Admin', 'admin@sleeptrack.app', hashPassword('AdminSleep2026!'), now);
    }

    // Seed two additional cohort users so Admin User Tracking shows a rich multi-user view
    const cohort = [
      {
        name: 'Maya Patel',
        email: 'maya@sleeptrack.app',
        chronotype: 'early',
        target_duration_mins: 480,
        target_bedtime: '22:15',
        target_waketime: '06:15',
        nights: [
          { daysAgo: 4, bedtime: '22:15', waketime: '06:20', latency: 10, awakeCount: 0, awakeMins: 0, rest: 5, mood: 'energized', ex: 1, wind: 1, temp: 'cool', notes: 'Great deep sleep.' },
          { daysAgo: 3, bedtime: '22:30', waketime: '06:15', latency: 12, awakeCount: 0, awakeMins: 0, rest: 5, mood: 'refreshed', ex: 1, wind: 1, temp: 'cool', notes: 'Steady routine.' },
          { daysAgo: 2, bedtime: '22:20', waketime: '06:25', latency: 11, awakeCount: 1, awakeMins: 5, rest: 4, mood: 'refreshed', ex: 1, wind: 1, temp: 'cool', notes: 'No screens after 9:30 PM.' },
          { daysAgo: 1, bedtime: '22:10', waketime: '06:15', latency: 9, awakeCount: 0, awakeMins: 0, rest: 5, mood: 'energized', ex: 1, wind: 1, temp: 'cool', notes: 'Peak readiness.' },
        ],
      },
      {
        name: 'Liam Chen',
        email: 'liam@sleeptrack.app',
        chronotype: 'owl',
        target_duration_mins: 480,
        target_bedtime: '23:30',
        target_waketime: '07:30',
        nights: [
          { daysAgo: 4, bedtime: '01:25', waketime: '07:00', latency: 42, awakeCount: 3, awakeMins: 30, rest: 2, mood: 'groggy', caf: 1, scr: 1, str: 1, temp: 'warm', notes: 'Late coffee and gaming.' },
          { daysAgo: 3, bedtime: '01:10', waketime: '06:50', latency: 36, awakeCount: 2, awakeMins: 22, rest: 2, mood: 'tired', caf: 1, scr: 1, meal: 1, temp: 'warm', notes: 'Restless night.' },
          { daysAgo: 2, bedtime: '00:50', waketime: '07:05', latency: 33, awakeCount: 2, awakeMins: 18, rest: 2, mood: 'tired', scr: 1, str: 1, temp: 'comfortable', notes: 'High workload stress.' },
          { daysAgo: 1, bedtime: '01:15', waketime: '06:45', latency: 38, awakeCount: 2, awakeMins: 25, rest: 1, mood: 'groggy', caf: 1, scr: 1, alc: 1, temp: 'warm', notes: 'Severe sleep deficit.' },
        ],
      },
    ];

    for (const member of cohort) {
      const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(member.email);
      if (exists) continue;
      const info = db
        .prepare(
          `INSERT INTO users (name, email, password_hash, role, chronotype, target_duration_mins, target_bedtime, target_waketime, caffeine_cutoff, created_at)
           VALUES (?, ?, ?, 'user', ?, ?, ?, ?, '14:00', ?)`
        )
        .run(
          member.name,
          member.email,
          hashPassword('SleepWell2026!'),
          member.chronotype,
          member.target_duration_mins,
          member.target_bedtime,
          member.target_waketime,
          now
        );
      const u = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
      seedDefaultRoutine(u.id);
      for (const n of member.nights) {
        insertSleepLogRow(
          u.id,
          {
            sleep_date: isoDateOffset(n.daysAgo),
            bedtime: n.bedtime,
            waketime: n.waketime,
            latency_mins: n.latency,
            awakenings_count: n.awakeCount,
            awake_mins: n.awakeMins,
            restfulness: n.rest,
            mood: n.mood,
            factor_caffeine_late: n.caf || 0,
            factor_screen_before_bed: n.scr || 0,
            factor_exercise: n.ex || 0,
            factor_late_meal: n.meal || 0,
            factor_alcohol: n.alc || 0,
            factor_high_stress: n.str || 0,
            factor_wind_down: n.wind || 0,
            room_temp: n.temp,
            notes: n.notes,
          },
          u
        );
      }
    }
  }

  ensureAdminAndSampleCohort();
  ensureDemoUser();

  return {
    db,
    hashPassword,
    verifyPassword,
    insertSleepLogRow,
    seedDefaultRoutine,
    seedDemoDataForUser,
    ensureDemoUser,
  };
}

module.exports = {
  createDatabase,
  hashPassword,
  verifyPassword,
};
