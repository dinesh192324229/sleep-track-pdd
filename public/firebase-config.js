/**
 * Firebase Web Configuration for SleepTrack
 *
 * Option 1: Paste your Firebase Project config directly below.
 * Option 2: Click "Connect Firebase" on the Login screen in the browser UI
 *           and paste your config JSON there (saved in localStorage).
 *
 * When unconfigured, SleepTrack automatically uses the local Node.js + SQLite backend.
 */

export const DEFAULT_FIREBASE_CONFIG = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};

const STORAGE_KEY = 'sleeptrack_firebase_config_v1';

export function getActiveFirebaseConfig() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.apiKey && parsed.projectId) {
        return parsed;
      }
    }
  } catch {
    // Ignore invalid stored config
  }
  return DEFAULT_FIREBASE_CONFIG;
}

export function isFirebaseConfigured() {
  const cfg = getActiveFirebaseConfig();
  return Boolean(cfg && cfg.apiKey && cfg.projectId && cfg.authDomain);
}

export function saveFirebaseConfig(configObj) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(configObj));
}

export function clearSavedFirebaseConfig() {
  localStorage.removeItem(STORAGE_KEY);
}
