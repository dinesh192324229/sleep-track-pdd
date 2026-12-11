/**
 * Firebase Web Configuration for SleepTrack
 * Connected to Firebase project: sleep-track-8ef0a
 */

export const DEFAULT_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCVrA-nmTXpZKk3_ldsbXWu9uzzJUDdP00',
  authDomain: 'sleep-track-8ef0a.firebaseapp.com',
  projectId: 'sleep-track-8ef0a',
  storageBucket: 'sleep-track-8ef0a.firebasestorage.app',
  messagingSenderId: '767129191564',
  appId: '1:767129191564:web:510a6f65b0ea4d75eaa7a9',
  measurementId: 'G-CT8CMC50M4',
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
