/**
 * SleepTrack Unified Backend Client
 * Automatically uses Firebase Auth + Cloud Firestore when configured,
 * and falls back seamlessly to the local Node.js + SQLite API for instant demo/offline use.
 */

import { isFirebaseConfigured } from './firebase-config.js';
import { firebaseBackend } from './firebase-adapter.js';

async function httpJson(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

const localBackend = {
  isFirebase: false,
  login: (email, password) => httpJson('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  loginWithGoogle: async () => {
    throw new Error('Google Sign-In requires Firebase to be connected. Click "Connect Firebase" below or use Demo Mode.');
  },
  register: (payload) => httpJson('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  sendPasswordReset: async () => {
    throw new Error('Password reset emails require Firebase Auth. Click "Connect Firebase" to enable.');
  },
  demoLogin: () => httpJson('/api/auth/demo', { method: 'POST' }),
  logout: () => httpJson('/api/auth/logout', { method: 'POST' }),
  getDashboard: () => httpJson('/api/dashboard'),
  createLog: (payload) => httpJson('/api/logs', { method: 'POST', body: JSON.stringify(payload) }),
  updateLog: (id, payload) => httpJson(`/api/logs/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteLog: (id) => httpJson(`/api/logs/${id}`, { method: 'DELETE' }),
  resetDemoData: () => httpJson('/api/demo/reset', { method: 'POST' }),
  updateProfile: (payload) => httpJson('/api/profile', { method: 'PUT', body: JSON.stringify(payload) }),
  startTimer: () => httpJson('/api/timer/start', { method: 'POST', body: JSON.stringify({}) }),
  stopTimer: () => httpJson('/api/timer/stop', { method: 'POST' }),
  setSuggestionStatus: (key, status, routineSuggestion) =>
    httpJson(`/api/suggestions/${key}/status`, { method: 'POST', body: JSON.stringify({ status, routineSuggestion }) }),
  addRoutineItem: (payload) => httpJson('/api/routine', { method: 'POST', body: JSON.stringify(payload) }),
  toggleRoutineItem: (id) => httpJson(`/api/routine/${id}/toggle`, { method: 'POST' }),
  deleteRoutineItem: (id) => httpJson(`/api/routine/${id}`, { method: 'DELETE' }),
  getCycles: (waketime, latency) =>
    httpJson(`/api/cycles?waketime=${encodeURIComponent(waketime)}&latency=${encodeURIComponent(latency)}`),
  simulate: (body) => httpJson('/api/simulate', { method: 'POST', body: JSON.stringify(body) }),
  adminLogin: (email, password) =>
    httpJson('/api/admin/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  getAdminOverview: () => httpJson('/api/admin/overview'),
  getAdminUserDetail: (id) => httpJson(`/api/admin/users/${encodeURIComponent(id)}`),
};

export function getBackend() {
  if (sessionStorage.getItem('sleeptrack_force_demo') === '1') {
    return localBackend;
  }
  return isFirebaseConfigured() ? firebaseBackend : localBackend;
}

export async function loginDemoMode() {
  sessionStorage.setItem('sleeptrack_force_demo', '1');
  return localBackend.demoLogin();
}

export function clearDemoOverride() {
  sessionStorage.removeItem('sleeptrack_force_demo');
}
