/**
 * SleepTrack Idempotent SQLite -> Firebase Auth & Cloud Firestore Migration Tool
 *
 * Reads the original SQLite database (data/sleeptrack.db) in READ-ONLY mode and
 * safely imports users, sleep_logs, routine_items, routine_completions, suggestion_states,
 * and active_sleep_timer into Firebase without overwriting existing Firestore records
 * and without exposing password hashes or transferring local session tokens.
 *
 * Usage:
 *   node scripts/migrate_sqlite_to_firestore.js --dry-run
 *   GOOGLE_APPLICATION_CREDENTIALS=path/to/serviceAccount.json node scripts/migrate_sqlite_to_firestore.js
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const args = new Set(process.argv.slice(2));
const isDryRun = args.has('--dry-run') || !process.env.GOOGLE_APPLICATION_CREDENTIALS;
const dbPathArg = process.argv.find((a) => a.startsWith('--db='));
const dbPath = dbPathArg
  ? path.resolve(dbPathArg.slice(5))
  : path.join(__dirname, '..', 'data', 'sleeptrack.db');

function loadPlan() {
  if (!fs.existsSync(dbPath)) {
    throw new Error(`SQLite database not found at ${dbPath}`);
  }

  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    // Explicitly omit password_hash and sessions table.
    const users = db
      .prepare(
        `SELECT id, name, email, role, chronotype, target_duration_mins,
                target_bedtime, target_waketime, caffeine_cutoff, created_at
         FROM users ORDER BY id ASC`
      )
      .all();

    const sleepLogs = db.prepare('SELECT * FROM sleep_logs ORDER BY id ASC').all();
    const routineItems = db.prepare('SELECT * FROM routine_items ORDER BY id ASC').all();
    const routineCompletions = db
      .prepare('SELECT * FROM routine_completions ORDER BY id ASC')
      .all();
    const suggestionStates = db
      .prepare('SELECT * FROM suggestion_states ORDER BY id ASC')
      .all();
    const activeTimers = db.prepare('SELECT * FROM active_sleep_timer').all();

    return {
      users,
      sleepLogs,
      routineItems,
      routineCompletions,
      suggestionStates,
      activeTimers,
    };
  } finally {
    db.close();
  }
}

async function runDryRun(plan) {
  console.log('=== SleepTrack SQLite -> Firestore Migration (DRY RUN) ===');
  console.log(`Source DB (read-only): ${dbPath}`);
  console.log(`Users to migrate: ${plan.users.length}`);
  console.log(`Sleep logs to migrate: ${plan.sleepLogs.length}`);
  console.log(`Routine items to migrate: ${plan.routineItems.length}`);
  console.log(`Routine completions to migrate: ${plan.routineCompletions.length}`);
  console.log(`Suggestion states to migrate: ${plan.suggestionStates.length}`);
  console.log(`Active timers to migrate: ${plan.activeTimers.length}`);
  console.log('\nUser mapping preview (password_hash & sessions intentionally excluded):');

  for (const u of plan.users) {
    const userLogs = plan.sleepLogs.filter((l) => l.user_id === u.id);
    const userRoutines = plan.routineItems.filter((r) => r.user_id === u.id);
    const userComps = plan.routineCompletions.filter((c) => c.user_id === u.id);
    const userSugs = plan.suggestionStates.filter((s) => s.user_id === u.id);
    const timer = plan.activeTimers.find((t) => t.user_id === u.id);
    console.log(
      ` - [sqlite_id=${u.id}] ${u.email} (role=${u.role}) -> ` +
        `${userLogs.length} logs, ${userRoutines.length} routines, ` +
        `${userComps.length} completions, ${userSugs.length} suggestion states, ` +
        `activeTimer=${timer ? 'yes' : 'no'}`
    );
  }

  console.log('\nLimitations:');
  console.log(
    ' 1. Local scrypt password hashes cannot be copied directly into standard Firebase Auth passwords; newly provisioned Firebase Auth accounts require a password reset email.'
  );
  console.log(' 2. Local SQLite session tokens are intentionally skipped.');
  console.log(
    ' 3. Existing Firestore documents (matched by deterministic sqlite_<id> keys or existing user docs) are never overwritten.'
  );
}

async function runLiveMigration(plan) {
  let admin;
  try {
    admin = require('firebase-admin');
  } catch {
    throw new Error(
      'firebase-admin is required for live migration. Install in a temp tool dir or run with --dry-run.'
    );
  }

  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.applicationDefault(),
      projectId: 'sleep-track-8ef0a',
    });
  }

  const auth = admin.auth();
  const db = admin.firestore();

  const stats = {
    authCreated: 0,
    authExisting: 0,
    usersCreated: 0,
    usersSkipped: 0,
    logsCreated: 0,
    logsSkipped: 0,
    routinesCreated: 0,
    routinesSkipped: 0,
    completionsCreated: 0,
    completionsSkipped: 0,
    suggestionsCreated: 0,
    suggestionsSkipped: 0,
  };

  for (const u of plan.users) {
    let fbUser;
    try {
      fbUser = await auth.getUserByEmail(u.email);
      stats.authExisting += 1;
    } catch (err) {
      if (err.code !== 'auth/user-not-found') throw err;
      fbUser = await auth.createUser({
        email: u.email,
        displayName: u.name,
        password: crypto.randomBytes(24).toString('base64url'),
        emailVerified: false,
      });
      stats.authCreated += 1;
    }

    const uid = fbUser.uid;
    const userRef = db.collection('users').doc(uid);
    const userSnap = await userRef.get();
    const timer = plan.activeTimers.find((t) => t.user_id === u.id);

    if (!userSnap.exists) {
      await userRef.set({
        name: u.name,
        email: u.email,
        role: u.role || 'user',
        chronotype: u.chronotype || 'intermediate',
        target_duration_mins: Number(u.target_duration_mins) || 480,
        target_bedtime: u.target_bedtime || '23:00',
        target_waketime: u.target_waketime || '07:00',
        caffeine_cutoff: u.caffeine_cutoff || '14:00',
        activeTimer: timer ? { started_at: timer.started_at, notes: timer.notes || '' } : null,
        created_at: u.created_at || new Date().toISOString(),
        migrated_from_sqlite_id: u.id,
      });
      stats.usersCreated += 1;
    } else {
      stats.usersSkipped += 1;
    }

    const userLogs = plan.sleepLogs.filter((l) => l.user_id === u.id);
    for (const log of userLogs) {
      const docId = `sqlite_${log.id}`;
      const logRef = userRef.collection('sleep_logs').doc(docId);
      const snap = await logRef.get();
      if (snap.exists) {
        stats.logsSkipped += 1;
        continue;
      }
      await logRef.set({
        sleep_date: log.sleep_date,
        bedtime: log.bedtime,
        waketime: log.waketime,
        latency_mins: log.latency_mins,
        awakenings_count: log.awakenings_count,
        awake_mins: log.awake_mins,
        time_in_bed_mins: log.time_in_bed_mins,
        actual_sleep_mins: log.actual_sleep_mins,
        sleep_efficiency: log.sleep_efficiency,
        restfulness: log.restfulness,
        mood: log.mood,
        sleep_score: log.sleep_score,
        deep_pct: log.deep_pct,
        rem_pct: log.rem_pct,
        light_pct: log.light_pct,
        factor_caffeine_late: log.factor_caffeine_late,
        factor_screen_before_bed: log.factor_screen_before_bed,
        factor_exercise: log.factor_exercise,
        factor_late_meal: log.factor_late_meal,
        factor_alcohol: log.factor_alcohol,
        factor_high_stress: log.factor_high_stress,
        factor_wind_down: log.factor_wind_down,
        room_temp: log.room_temp,
        noise_level: log.noise_level,
        notes: log.notes || '',
        created_at: log.created_at || new Date().toISOString(),
        migrated_from_sqlite_id: log.id,
      });
      stats.logsCreated += 1;
    }

    const userRoutines = plan.routineItems.filter((r) => r.user_id === u.id);
    for (const item of userRoutines) {
      const docId = `sqlite_${item.id}`;
      const itemRef = userRef.collection('routine_items').doc(docId);
      const snap = await itemRef.get();
      if (snap.exists) {
        stats.routinesSkipped += 1;
        continue;
      }
      await itemRef.set({
        title: item.title,
        category: item.category || 'mindfulness',
        minutes_before_bed: item.minutes_before_bed ?? 30,
        is_active: item.is_active ?? 1,
        created_at: item.created_at || new Date().toISOString(),
        migrated_from_sqlite_id: item.id,
      });
      stats.routinesCreated += 1;
    }

    const userComps = plan.routineCompletions.filter((c) => c.user_id === u.id);
    for (const comp of userComps) {
      const routineDocId = `sqlite_${comp.routine_item_id}`;
      const compId = `${routineDocId}_${comp.completed_date}`;
      const compRef = userRef.collection('routine_completions').doc(compId);
      const snap = await compRef.get();
      if (snap.exists) {
        stats.completionsSkipped += 1;
        continue;
      }
      await compRef.set({
        routine_item_id: routineDocId,
        completed_date: comp.completed_date,
      });
      stats.completionsCreated += 1;
    }

    const userSugs = plan.suggestionStates.filter((s) => s.user_id === u.id);
    for (const sug of userSugs) {
      const sugRef = userRef.collection('suggestion_states').doc(sug.suggestion_key);
      const snap = await sugRef.get();
      if (snap.exists) {
        stats.suggestionsSkipped += 1;
        continue;
      }
      await sugRef.set({
        status: sug.status,
        updated_at: sug.updated_at || new Date().toISOString(),
      });
      stats.suggestionsCreated += 1;
    }
  }

  console.log('=== SleepTrack Live Migration Complete ===');
  console.log(JSON.stringify(stats, null, 2));
}

(async () => {
  const plan = loadPlan();
  if (isDryRun) {
    await runDryRun(plan);
  } else {
    await runLiveMigration(plan);
  }
})().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
