/**
 * SleepTrack Firebase Backend Adapter
 * Uses Firebase Auth (Email/Password, Google Sign-In, Password Reset) + Cloud Firestore.
 */

import { getActiveFirebaseConfig } from './firebase-config.js';
import {
  analyzeSleepEntry,
  computeDashboardMetrics,
  computeFactorCorrelations,
  computeSleepCycles,
  generateNightHypnogram,
  computeCircadianSchedule,
  computeRecoveryPlan,
  generateSuggestions,
  formatMinutesToHHMM,
} from './sleep-engine.js';

const FB_VER = '11.1.0';
let fbPromise = null;

async function loadFirebase() {
  if (fbPromise) return fbPromise;
  fbPromise = (async () => {
    const [appMod, authMod, fsMod] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-auth.js`),
      import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-firestore.js`),
    ]);

    const cfg = getActiveFirebaseConfig();
    const existing = appMod.getApps().find((a) => a.name === 'sleeptrack');
    const app = existing || appMod.initializeApp(cfg, 'sleeptrack');
    const auth = authMod.getAuth(app);
    const db = fsMod.getFirestore(app);

    if (cfg.measurementId) {
      import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-analytics.js`)
        .then((anMod) => anMod.isSupported().then((ok) => ok && anMod.getAnalytics(app)))
        .catch(() => {});
    }

    return { app, auth, db, authMod, fsMod };
  })();
  return fbPromise;
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function isoDateOffset(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

async function ensureUserProfileDoc(fb, fbUser, extra = {}) {
  const { db, fsMod } = fb;
  const userRef = fsMod.doc(db, 'users', fbUser.uid);
  const snap = await fsMod.getDoc(userRef);
  if (snap.exists()) return { id: fbUser.uid, ...snap.data() };

  const profile = {
    name: extra.name || fbUser.displayName || (fbUser.email ? fbUser.email.split('@')[0] : 'Sleeper'),
    email: fbUser.email || '',
    role: extra.role || 'user',
    chronotype: extra.chronotype || 'intermediate',
    target_duration_mins: Number(extra.target_duration_mins) || 480,
    target_bedtime: extra.target_bedtime || '23:00',
    target_waketime: extra.target_waketime || '07:00',
    caffeine_cutoff: extra.caffeine_cutoff || '14:00',
    activeTimer: null,
    created_at: new Date().toISOString(),
  };
  await fsMod.setDoc(userRef, profile);

  // Seed default wind-down routine items
  const defaults = [
    { title: 'Caffeine cutoff by 14:00', category: 'caffeine', minutes_before_bed: 540 },
    { title: 'Dim overhead lights & use warm lamps', category: 'light', minutes_before_bed: 60 },
    { title: 'Dock phone outside bed reach (Digital Sunset)', category: 'light', minutes_before_bed: 45 },
    { title: 'Cool bedroom to 18°C & tidy sleep space', category: 'environment', minutes_before_bed: 30 },
    { title: '4-7-8 breathing or 10 min paper reading', category: 'mindfulness', minutes_before_bed: 15 },
  ];
  const routineCol = fsMod.collection(db, 'users', fbUser.uid, 'routine_items');
  for (const item of defaults) {
    await fsMod.addDoc(routineCol, { ...item, is_active: 1, created_at: new Date().toISOString() });
  }
  return { id: fbUser.uid, ...profile };
}

export const firebaseBackend = {
  isFirebase: true,

  async waitForCurrentUser() {
    const fb = await loadFirebase();
    return new Promise((resolve) => {
      const unsub = fb.authMod.onAuthStateChanged(fb.auth, (user) => {
        unsub();
        resolve(user);
      });
    });
  },

  async login(email, password) {
    const fb = await loadFirebase();
    const cred = await fb.authMod.signInWithEmailAndPassword(fb.auth, email, password);
    const user = await ensureUserProfileDoc(fb, cred.user);
    return { user };
  },

  async loginWithGoogle() {
    const fb = await loadFirebase();
    const provider = new fb.authMod.GoogleAuthProvider();
    const cred = await fb.authMod.signInWithPopup(fb.auth, provider);
    const user = await ensureUserProfileDoc(fb, cred.user);
    return { user };
  },

  async register(payload) {
    const fb = await loadFirebase();
    const cred = await fb.authMod.createUserWithEmailAndPassword(fb.auth, payload.email, payload.password);
    if (payload.name) {
      await fb.authMod.updateProfile(cred.user, { displayName: payload.name });
    }
    const user = await ensureUserProfileDoc(fb, cred.user, payload);
    return { user };
  },

  async sendPasswordReset(email) {
    const fb = await loadFirebase();
    await fb.authMod.sendPasswordResetEmail(fb.auth, email);
    return { ok: true };
  },

  async logout() {
    const fb = await loadFirebase();
    await fb.authMod.signOut(fb.auth);
    return { ok: true };
  },

  async getDashboard() {
    const fb = await loadFirebase();
    const current = fb.auth.currentUser || (await this.waitForCurrentUser());
    if (!current) throw new Error('Authentication required.');

    const { db, fsMod } = fb;
    const user = await ensureUserProfileDoc(fb, current);

    const logsQ = fsMod.query(
      fsMod.collection(db, 'users', current.uid, 'sleep_logs'),
      fsMod.orderBy('sleep_date', 'desc')
    );
    const logsSnap = await fsMod.getDocs(logsQ);
    const logs = logsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

    const routineSnap = await fsMod.getDocs(fsMod.collection(db, 'users', current.uid, 'routine_items'));
    const routineItemsRaw = routineSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

    const today = todayIsoDate();
    const compSnap = await fsMod.getDocs(fsMod.collection(db, 'users', current.uid, 'routine_completions'));
    const comps = compSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const doneToday = new Set(comps.filter((c) => c.completed_date === today).map((c) => c.routine_item_id));
    const weekAgoStr = isoDateOffset(6);
    const recentCount = comps.filter((c) => c.completed_date >= weekAgoStr).length;
    const weeklyAdherencePct = routineItemsRaw.length
      ? Math.min(100, Math.round((recentCount / (routineItemsRaw.length * 7)) * 100))
      : 0;

    const statesSnap = await fsMod.getDocs(fsMod.collection(db, 'users', current.uid, 'suggestion_states'));
    const stateMap = {};
    statesSnap.docs.forEach((d) => { stateMap[d.id] = d.data().status; });

    const metrics = computeDashboardMetrics(logs, user);
    const correlations = computeFactorCorrelations(logs);
    const suggestions = generateSuggestions({ logs, metrics, correlations, userGoals: user, stateMap });

    return {
      user,
      metrics,
      correlations,
      suggestions,
      logs,
      routine: {
        date: today,
        weeklyAdherencePct,
        items: routineItemsRaw
          .sort((a, b) => (b.minutes_before_bed || 0) - (a.minutes_before_bed || 0))
          .map((it) => ({ ...it, completedToday: doneToday.has(it.id) })),
      },
      activeTimer: user.activeTimer || null,
      hypnogram: metrics.latestLog ? generateNightHypnogram(metrics.latestLog) : [],
      circadianSchedule: computeCircadianSchedule(user),
      recoveryPlan: computeRecoveryPlan(logs, metrics, user),
    };
  },

  async createLog(payload) {
    const fb = await loadFirebase();
    const uid = fb.auth.currentUser?.uid;
    if (!uid) throw new Error('Not signed in');
    const userSnap = await fb.fsMod.getDoc(fb.fsMod.doc(fb.db, 'users', uid));
    const analyzed = analyzeSleepEntry(payload, userSnap.data() || {});
    analyzed.created_at = new Date().toISOString();
    const ref = await fb.fsMod.addDoc(fb.fsMod.collection(fb.db, 'users', uid, 'sleep_logs'), analyzed);
    return { log: { id: ref.id, ...analyzed } };
  },

  async updateLog(id, payload) {
    const fb = await loadFirebase();
    const uid = fb.auth.currentUser?.uid;
    if (!uid) throw new Error('Not signed in');
    const userSnap = await fb.fsMod.getDoc(fb.fsMod.doc(fb.db, 'users', uid));
    const logRef = fb.fsMod.doc(fb.db, 'users', uid, 'sleep_logs', String(id));
    const prev = (await fb.fsMod.getDoc(logRef)).data() || {};
    const analyzed = analyzeSleepEntry({ ...prev, ...payload }, userSnap.data() || {});
    await fb.fsMod.setDoc(logRef, { ...prev, ...analyzed }, { merge: true });
    return { log: { id, ...prev, ...analyzed } };
  },

  async deleteLog(id) {
    const fb = await loadFirebase();
    const uid = fb.auth.currentUser?.uid;
    await fb.fsMod.deleteDoc(fb.fsMod.doc(fb.db, 'users', uid, 'sleep_logs', String(id)));
    return { ok: true };
  },

  async resetDemoData() {
    const fb = await loadFirebase();
    const uid = fb.auth.currentUser?.uid;
    const userSnap = await fb.fsMod.getDoc(fb.fsMod.doc(fb.db, 'users', uid));
    const user = userSnap.data() || {};

    const existing = await fb.fsMod.getDocs(fb.fsMod.collection(fb.db, 'users', uid, 'sleep_logs'));
    for (const d of existing.docs) await fb.fsMod.deleteDoc(d.ref);

    const sample = [
      { daysAgo: 7, bedtime: '23:35', waketime: '06:50', latency_mins: 32, awakenings_count: 1, awake_mins: 18, restfulness: 3, mood: 'tired', factor_caffeine_late: 1, factor_screen_before_bed: 1, factor_high_stress: 1, room_temp: 'warm', notes: 'Late iced latte + deadline.' },
      { daysAgo: 6, bedtime: '23:10', waketime: '07:00', latency_mins: 16, awakenings_count: 1, awake_mins: 10, restfulness: 4, mood: 'refreshed', factor_exercise: 1, factor_wind_down: 1, room_temp: 'cool', notes: 'Evening walk + cool room.' },
      { daysAgo: 5, bedtime: '23:55', waketime: '06:45', latency_mins: 28, awakenings_count: 2, awake_mins: 25, restfulness: 2, mood: 'groggy', factor_caffeine_late: 1, factor_screen_before_bed: 1, factor_late_meal: 1, room_temp: 'warm', notes: 'Late dinner.' },
      { daysAgo: 4, bedtime: '23:05', waketime: '07:05', latency_mins: 12, awakenings_count: 0, awake_mins: 0, restfulness: 5, mood: 'energized', factor_exercise: 1, factor_wind_down: 1, room_temp: 'cool', notes: '4-7-8 breathing worked fast.' },
      { daysAgo: 3, bedtime: '23:50', waketime: '06:55', latency_mins: 30, awakenings_count: 1, awake_mins: 15, restfulness: 3, mood: 'okay', factor_caffeine_late: 1, factor_screen_before_bed: 1, room_temp: 'comfortable', notes: 'Screens late.' },
      { daysAgo: 2, bedtime: '00:30', waketime: '07:10', latency_mins: 35, awakenings_count: 2, awake_mins: 22, restfulness: 2, mood: 'tired', factor_caffeine_late: 1, factor_screen_before_bed: 1, factor_high_stress: 1, room_temp: 'warm', notes: 'Restless start.' },
      { daysAgo: 1, bedtime: '23:15', waketime: '07:00', latency_mins: 15, awakenings_count: 1, awake_mins: 8, restfulness: 4, mood: 'refreshed', factor_exercise: 1, factor_wind_down: 1, room_temp: 'cool', notes: 'Docked phone early.' },
    ];
    for (const s of sample) {
      const analyzed = analyzeSleepEntry({ ...s, sleep_date: isoDateOffset(s.daysAgo) }, user);
      analyzed.created_at = new Date().toISOString();
      await fb.fsMod.addDoc(fb.fsMod.collection(fb.db, 'users', uid, 'sleep_logs'), analyzed);
    }
    return this.getDashboard();
  },

  async updateProfile(payload) {
    const fb = await loadFirebase();
    const uid = fb.auth.currentUser?.uid;
    const userRef = fb.fsMod.doc(fb.db, 'users', uid);
    await fb.fsMod.setDoc(userRef, payload, { merge: true });
    const updatedUser = (await fb.fsMod.getDoc(userRef)).data();
    const logsSnap = await fb.fsMod.getDocs(fb.fsMod.collection(fb.db, 'users', uid, 'sleep_logs'));
    for (const d of logsSnap.docs) {
      const recalc = analyzeSleepEntry(d.data(), updatedUser);
      await fb.fsMod.updateDoc(d.ref, { sleep_score: recalc.sleep_score });
    }
    return { user: { id: uid, ...updatedUser } };
  },

  async startTimer() {
    const fb = await loadFirebase();
    const uid = fb.auth.currentUser?.uid;
    const timer = { started_at: new Date().toISOString(), notes: '' };
    await fb.fsMod.setDoc(fb.fsMod.doc(fb.db, 'users', uid), { activeTimer: timer }, { merge: true });
    return { activeTimer: timer };
  },

  async stopTimer() {
    const fb = await loadFirebase();
    const uid = fb.auth.currentUser?.uid;
    const userRef = fb.fsMod.doc(fb.db, 'users', uid);
    const snap = await fb.fsMod.getDoc(userRef);
    const timer = snap.data()?.activeTimer;
    if (!timer) throw new Error('No active timer');
    await fb.fsMod.updateDoc(userRef, { activeTimer: null });
    const start = new Date(timer.started_at);
    const end = new Date();
    const bedtime = formatMinutesToHHMM(start.getHours() * 60 + start.getMinutes());
    const waketime = formatMinutesToHHMM(end.getHours() * 60 + end.getMinutes());
    return {
      draft: {
        sleep_date: start.toISOString().slice(0, 10),
        bedtime,
        waketime: bedtime === waketime ? formatMinutesToHHMM(end.getHours() * 60 + end.getMinutes() + 1) : waketime,
        notes: timer.notes || '',
      },
    };
  },

  async setSuggestionStatus(key, status, routineSuggestion) {
    const fb = await loadFirebase();
    const uid = fb.auth.currentUser?.uid;
    await fb.fsMod.setDoc(fb.fsMod.doc(fb.db, 'users', uid, 'suggestion_states', key), {
      status,
      updated_at: new Date().toISOString(),
    });
    if (status === 'adopted' && routineSuggestion?.title) {
      await fb.fsMod.addDoc(fb.fsMod.collection(fb.db, 'users', uid, 'routine_items'), {
        title: routineSuggestion.title,
        category: routineSuggestion.category || 'mindfulness',
        minutes_before_bed: Number(routineSuggestion.minutes_before_bed) || 30,
        is_active: 1,
        created_at: new Date().toISOString(),
      });
    }
    return { key, status };
  },

  async addRoutineItem(payload) {
    const fb = await loadFirebase();
    const uid = fb.auth.currentUser?.uid;
    await fb.fsMod.addDoc(fb.fsMod.collection(fb.db, 'users', uid, 'routine_items'), {
      title: payload.title,
      category: payload.category || 'mindfulness',
      minutes_before_bed: Number(payload.minutes_before_bed) || 30,
      is_active: 1,
      created_at: new Date().toISOString(),
    });
    return { ok: true };
  },

  async toggleRoutineItem(id) {
    const fb = await loadFirebase();
    const uid = fb.auth.currentUser?.uid;
    const today = todayIsoDate();
    const compId = `${id}_${today}`;
    const compRef = fb.fsMod.doc(fb.db, 'users', uid, 'routine_completions', compId);
    const snap = await fb.fsMod.getDoc(compRef);
    if (snap.exists()) await fb.fsMod.deleteDoc(compRef);
    else await fb.fsMod.setDoc(compRef, { routine_item_id: id, completed_date: today });
    return { ok: true };
  },

  async deleteRoutineItem(id) {
    const fb = await loadFirebase();
    const uid = fb.auth.currentUser?.uid;
    await fb.fsMod.deleteDoc(fb.fsMod.doc(fb.db, 'users', uid, 'routine_items', String(id)));
    return { ok: true };
  },

  async getCycles(waketime, latency) {
    return { windows: computeSleepCycles(waketime, latency) };
  },

  async simulate(body, dashboard) {
    const metrics = dashboard?.metrics || {};
    const correlations = dashboard?.correlations || [];
    const baseScore = metrics.avgScore || 70;
    const extraMins = Number(body.extraSleepMins) || 0;
    let delta = (extraMins / 15) * 2.2;
    const addImpact = (key, enabled, fallback) => {
      if (!enabled) return;
      const c = correlations.find((x) => x.key === key);
      delta += c ? Math.abs(c.scoreDelta) * 0.75 : fallback;
    };
    addImpact('factor_caffeine_late', body.cutCaffeine, 4.5);
    addImpact('factor_screen_before_bed', body.cutScreens, 5.0);
    addImpact('factor_exercise', body.addExercise, 4.0);
    addImpact('room_temp_cool', body.coolRoom, 3.0);
    addImpact('factor_wind_down', body.addWindDown, 3.5);
    const projectedScore = Math.min(100, Math.round(baseScore + delta));
    return {
      baseScore,
      projectedScore,
      scoreGain: Math.max(0, projectedScore - baseScore),
      projectedDurationMins: Math.min(600, (metrics.avgDurationMins || 420) + extraMins),
      newDebtMins: Math.max(0, (metrics.sleepDebt7dMins || 0) - extraMins * 7),
    };
  },

  async adminLogin(email, password) {
    const fb = await loadFirebase();
    const cred = await fb.authMod.signInWithEmailAndPassword(fb.auth, email, password);
    const profile = await ensureUserProfileDoc(fb, cred.user);
    if (profile.role !== 'admin') {
      await fb.authMod.signOut(fb.auth);
      throw new Error('Access denied. Administrator role is required in Firestore.');
    }
    return { user: profile };
  },

  async getAdminOverview() {
    const fb = await loadFirebase();
    const current = fb.auth.currentUser || (await this.waitForCurrentUser());
    if (!current) throw new Error('Administrator authentication required.');
    const adminProfile = await ensureUserProfileDoc(fb, current);
    if (adminProfile.role !== 'admin') throw new Error('Administrator role required.');

    const usersSnap = await fb.fsMod.getDocs(fb.fsMod.collection(fb.db, 'users'));
    const allDocs = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((u) => u.role !== 'admin');

    let totalLogs = 0;
    let scoreSum = 0;
    let scoredUsers = 0;
    let atRiskCount = 0;
    let activeUsers7d = 0;
    const sevenStr = isoDateOffset(7);

    const users = [];
    for (const u of allDocs) {
      const logsQ = fb.fsMod.query(
        fb.fsMod.collection(fb.db, 'users', u.id, 'sleep_logs'),
        fb.fsMod.orderBy('sleep_date', 'desc')
      );
      const logsSnap = await fb.fsMod.getDocs(logsQ);
      const logs = logsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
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

      users.push({
        id: u.id,
        name: u.name || 'User',
        email: u.email || '',
        chronotype: u.chronotype || 'intermediate',
        target_duration_mins: u.target_duration_mins || 480,
        totalLogs: logs.length,
        latestSleepDate: logs[0]?.sleep_date || null,
        avgScore: metrics.avgScore,
        avgDurationMins: metrics.avgDurationMins,
        avgEfficiency: metrics.avgEfficiency,
        consistencyPct: metrics.consistencyPct,
        sleepDebt7dMins: metrics.sleepDebt7dMins,
        status,
        topIssue: suggestions[0]?.title || 'On track',
      });
    }

    return {
      admin: adminProfile,
      summary: {
        totalUsers: users.length,
        activeUsers7d,
        totalLogs,
        platformAvgScore: scoredUsers ? Math.round(scoreSum / scoredUsers) : 0,
        atRiskCount,
      },
      users,
    };
  },

  async getAdminUserDetail(userId) {
    const fb = await loadFirebase();
    const userSnap = await fb.fsMod.getDoc(fb.fsMod.doc(fb.db, 'users', String(userId)));
    if (!userSnap.exists()) throw new Error('User not found.');
    const target = { id: userSnap.id, ...userSnap.data() };
    const logsQ = fb.fsMod.query(
      fb.fsMod.collection(fb.db, 'users', String(userId), 'sleep_logs'),
      fb.fsMod.orderBy('sleep_date', 'desc')
    );
    const logsSnap = await fb.fsMod.getDocs(logsQ);
    const logs = logsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const metrics = computeDashboardMetrics(logs, target);
    const correlations = computeFactorCorrelations(logs);
    const suggestions = generateSuggestions({ logs, metrics, correlations, userGoals: target, stateMap: {} });
    const hypnogram = metrics.latestLog ? generateNightHypnogram(metrics.latestLog) : [];
    return { user: target, metrics, correlations, suggestions, hypnogram, logs };
  },
};
