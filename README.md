# ☾ SleepTrack: A Sleep Monitoring and Suggestion Application for Improving Sleep Quality

[![Live Demo](https://img.shields.io/badge/Live%20App-GitHub%20Pages-2dd4bf?style=for-the-badge)](https://dinesh192324229.github.io/sleep-track-pdd/)
[![Backend](https://img.shields.io/badge/Backend-Firebase%20%2B%20Node.js-818cf8?style=for-the-badge)](https://console.firebase.google.com/project/sleep-track-8ef0a/overview)
[![Database](https://img.shields.io/badge/Database-Cloud%20Firestore%20%26%20SQLite-fbbf24?style=for-the-badge)](#architecture)
[![Tests](https://img.shields.io/badge/Tests-5%2F5%20Passing-22c55e?style=for-the-badge)](#running-tests)

**SleepTrack** is a full-stack circadian intelligence and sleep-coaching web application designed to help users monitor nightly rest, uncover how lifestyle habits impact sleep architecture, and take data-backed actions to improve sleep quality.

> **Live Website:** https://dinesh192324229.github.io/sleep-track-pdd/  
> **Admin Monitoring Portal:** https://dinesh192324229.github.io/sleep-track-pdd/admin.html

---

## ✨ Key Features

### 1. User Sleep Monitoring & Circadian Dashboard
- **Readiness & Quality Rings:** Multi-ring SVG dashboard gauge tracking **7-Day Sleep Score (0–100)**, **Sleep Efficiency (%)**, and **Schedule Consistency (%)**.
- **Ultradian Sleep Hypnogram:** Stepped sleep-stage waveform modeling **Awake**, **REM**, **Light**, and **Deep** cycles across each night from bedtime to wake time.
- **24-Hour Circadian Rhythm Dial:** Live biological clock mapping Morning Sunlight, Cognitive Peak, Caffeine Cutoff, Last Heavy Meal, Digital Sunset, and Target Sleep Window with a real-time clock hand.
- **Sleep Debt Recovery Plan & Streaks:** Multi-day gradual bedtime adjustment plan to clear rolling 7-day sleep debt without weekend oversleeping, paired with logging streaks and milestone badges.
- **Live Bedtime Timer & Quick Logger:** One-click bedtime timer (`Start Bedtime` → `Wake & Log`) plus detailed session logging for latency, awakenings, morning mood, room temperature, noise level, and lifestyle factors.

### 2. Analytics, Habit Correlations & "What-If" Simulator
- **Personal Habit Impact Matrix:** Calculates empirical Sleep Score, duration, and latency deltas when factors like **late caffeine**, **screens <1h before bed**, **daytime exercise**, **late meals**, **alcohol**, **stress**, or **cool bedrooms** are logged.
- **90-Minute Sleep Cycle Planner & Nap Coach:** Computes optimal bedtimes for 4, 5, or 6 full 90-minute ultradian cycles based on desired wake time and fall-asleep latency.
- **Interactive "What-If" Simulator:** Toggle habit changes and extra sleep minutes to preview projected Sleep Score gains and weekly sleep debt reduction.

### 3. Personalized Coaching & Ambient Soundscape Studio
- **Evidence-Based Suggestion Engine:** Generates prioritized recommendations (`High`, `Medium`, `Low`) citing the user's own metrics, with one-click **Adopt Habit** integration into their **Evening Wind-Down Checklist**.
- **4-7-8 Guided Breathing Orb:** Interactive visual breathing timer (`4s Inhale • 7s Hold • 8s Exhale`) to lower heart rate and reduce sleep onset latency.
- **Offline Web Audio Soundscape Studio:** Real-time procedural synthesizer blending **Pink Noise**, **Brown Noise**, **Ocean Surf**, and **2.5 Hz Delta Harmonics** with quick presets and an auto-fade sleep timer (15–60 min).
- **History, Search & Clinical Report:** Searchable sleep log table with **CSV / JSON export** and a printable/PDF **Sleep Summary Report**.

### 4. Separate Admin Login & User Tracking Portal (`/admin.html`)
- **Role-Protected Admin Console:** Dedicated login screen isolated from standard user sign-in.
- **Platform Cohort Metrics:** Tracks total registered users, 7-day active users, total logged sessions, platform average sleep score, and **At-Risk** alerts (`Score < 68` or `Sleep Debt ≥ 4h`).
- **User Telemetry Inspection:** Click **Inspect** on any user to view their hypnogram, 14-day sleep score trend, and top coaching priorities.

---

## 📊 Sleep Score Model (0–100)

| Component | Weight | Evaluation Criteria |
| :--- | :---: | :--- |
| **Duration Adequacy** | `40 pts` | Compares actual asleep minutes against the user's personal sleep duration goal. |
| **Sleep Efficiency** | `25 pts` | Percentage of time in bed spent actually asleep (`actual_sleep / time_in_bed`, optimal ≥ 92%). |
| **Subjective Restfulness** | `20 pts` | Morning self-reported refreshment rating (`1–5`). |
| **Continuity & Alignment** | `15 pts` | Accounts for sleep onset latency (`>30m`), nighttime awakenings, and bedtime drift from target. |

---

## 🏗 Architecture

SleepTrack supports **two seamless backends** through a unified client adapter (`public/backend.js`):

1. **Serverless Cloud Mode (Firebase — Active on GitHub Pages & Production):**
   - **Firebase Authentication** (`Email/Password` + password reset)
   - **Cloud Firestore** (`users/{uid}/sleep_logs`, `routine_items`, `routine_completions`, `suggestion_states`) protected by role-based security rules (`firestore.rules`)
   - **Client-side Sleep Intelligence Engine** (`public/sleep-engine.js`)
2. **Local Full-Stack Mode (Node.js + Built-in SQLite):**
   - Zero-dependency HTTP server (`server.js`, `src/app.js`)
   - Built-in `node:sqlite` persistence (`src/db/database.js`) with scrypt password hashing & HTTP-only cookie sessions

---

## 📁 Project Structure

```text
├── server.js                        # Local Node.js HTTP entry point
├── package.json                     # Project scripts & metadata
├── firebase.json                    # Firebase Hosting & Firestore config
├── firestore.rules                  # User & Admin Firestore security rules
├── src/
│   ├── app.js                       # REST API routes & static server
│   ├── db/database.js               # SQLite schema & cohort seeder
│   └── services/
│       ├── sleepAnalyzer.js         # Scoring, hypnogram, circadian & correlations
│       └── suggestionEngine.js      # Personalized coaching generator
├── public/
│   ├── index.html                   # User Login & SleepTrack SPA
│   ├── admin.html                   # Separate Admin Login & User Tracking Portal
│   ├── styles.css                   # Nocturnal glassmorphism design system
│   ├── app.js                       # User app controller & simulator
│   ├── admin.js                     # Admin monitoring controller
│   ├── charts.js                    # Interactive SVG gauges, hypnogram & dial
│   ├── soundscape.js                # Web Audio API procedural noise synthesizer
│   ├── sleep-engine.js              # Browser-side analytics & suggestion engine
│   ├── backend.js                   # Automatic Firebase / Local API router
│   ├── firebase-adapter.js          # Firebase Auth & Firestore data layer
│   ├── firebase-config.js           # Firebase Web configuration (sleep-track-8ef0a)
│   └── images/                      # Custom nocturnal artwork assets
└── tests/
    └── sleeptrack.test.js           # Unit & HTTP integration test suite
```

---

## 🔥 Firebase Setup & Admin Role

This project is pre-connected to Firebase project **`sleep-track-8ef0a`**:
- **Authentication:** `Email/Password` enabled in Firebase Auth.
- **Firestore:** `(default)` database active with `firestore.rules` enforcing `request.auth.uid == userId || isAdmin()`.

### Promoting an Admin User in Firestore
1. Register an account on the User App (`index.html`).
2. Open **Firebase Console → Firestore Database → `users` → `{uid}`**.
3. Edit the `role` field from `"user"` to `"admin"`.
4. Sign in with that email on `admin.html` to track all registered users.

---

## 💻 Running Locally & Testing

Requires **Node.js >= 22.5.0** (uses built-in `node:sqlite` and `node:test`, zero external `npm install` needed).

```bash
# Start local server
npm start
# App:   http://127.0.0.1:3000/
# Admin: http://127.0.0.1:3000/admin

# Run automated unit & API integration tests
npm test
```

---

## 🚀 Deployment

- **GitHub Pages:** Published from the `gh-pages` branch (containing `public/` static assets + Firebase client SDK).
- **Firebase Hosting (Optional):**
  ```bash
  npm install -g firebase-tools
  firebase login
  firebase deploy --only hosting,firestore:rules
  ```
