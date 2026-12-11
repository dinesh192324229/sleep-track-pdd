<div align="center">

# ☾ SleepTrack
### A Sleep Monitoring and Suggestion Application for Improving Sleep Quality

[![Live App](https://img.shields.io/badge/Live%20User%20App-GitHub%20Pages-2dd4bf?style=for-the-badge)](https://dinesh192324229.github.io/sleep-track-pdd/)
[![Admin Portal](https://img.shields.io/badge/Admin%20Portal-User%20Tracker-fbbf24?style=for-the-badge)](https://dinesh192324229.github.io/sleep-track-pdd/admin.html)
[![Firebase](https://img.shields.io/badge/Cloud%20Backend-Firebase%20%2B%20Firestore-818cf8?style=for-the-badge)](https://console.firebase.google.com/project/sleep-track-8ef0a/overview)
[![Node.js](https://img.shields.io/badge/Local%20Runtime-Node.js%2024%20%2B%20SQLite-38bdf8?style=for-the-badge)](#deployment--running-options)
[![Tests](https://img.shields.io/badge/Automated%20Tests-5%2F5%20Passing-22c55e?style=for-the-badge)](#running-tests)

**SleepTrack** is a full-stack circadian intelligence and sleep-coaching web platform. It monitors nightly sleep sessions, models ultradian sleep stages, quantifies how lifestyle habits impact rest, and delivers personalized, data-backed recommendations — complete with an offline procedural soundscape studio and a separate role-protected Admin User Tracking Portal.

</div>

---

## 🌐 Live Deployed Links

| Portal | Live URL | Purpose |
| :--- | :--- | :--- |
| **User Web Application** | https://dinesh192324229.github.io/sleep-track-pdd/ | Sign In / Create Account, sleep dashboard, analytics, coaching, and soundscapes |
| **Admin Monitoring Portal** | https://dinesh192324229.github.io/sleep-track-pdd/admin.html | Separate admin login to track registered users, sleep scores, and risk alerts |
| **GitHub Repository** | https://github.com/dinesh192324229/sleep-track-pdd | Source code (`main`) and GitHub Pages build (`gh-pages`) |

---

## ⚡ Deployment & Running Options

SleepTrack is engineered with a **Dual-Backend Adapter (`public/backend.js`)** so it runs seamlessly in two modes:

| Option | Stack | Storage | Best For |
| :--- | :--- | :--- | :--- |
| **Option 1: Cloud Serverless Mode (Live on GitHub Pages)** | Static SPA + Firebase Web SDK v11 | **Firebase Auth + Cloud Firestore** (`sleep-track-8ef0a`) | Public HTTPS hosting, multi-device cloud sync, zero server maintenance |
| **Option 2: Local Full-Stack Mode** | Node.js HTTP Server + Zero External Deps | **Built-in `node:sqlite`** (`data/sleeptrack.db`) | Offline demos, local API testing, seeded 14-night cohort preview |

---

## ✨ Complete Feature Suite

### 1. Authentication & Role Separation
- **Split-Screen User Portal (`index.html`):** Clean nocturnal login & registration experience with password visibility toggle, password reset (`sendPasswordResetEmail`), and personal goal onboarding (target hours & wake time).
- **Separate Admin Portal (`admin.html`):** Isolated administrator login enforcing `role === 'admin'` via backend checks and Firestore rules.

### 2. Sleep Monitoring & Circadian Overview
- **Readiness & Quality Rings:** Multi-ring SVG gauge tracking **7-Day Sleep Score (0–100)**, **Sleep Efficiency (%)**, and **Schedule Consistency (%)**.
- **Ultradian Sleep Hypnogram:** Interactive stepped waveform modeling **Awake**, **REM**, **Light**, and **Deep** cycles across each night from bedtime to wake time.
- **24-Hour Circadian Rhythm Dial:** Live biological clock plotting Morning Sunlight, Cognitive Peak, Caffeine Cutoff, Last Heavy Meal, Digital Sunset, and Target Sleep Window with a live current-time hand.
- **Live Bedtime Sleep Timer:** Start/stop sleep session tracker (`Start Bedtime` → `Wake & Log`) that auto-populates the morning log form.
- **Sleep Debt Recovery Plan & Badges:** Multi-day gradual bedtime adjustment plan to clear rolling 7-day sleep debt without weekend oversleeping, plus streak tracking and unlockable badges.

### 3. Analytics, Correlations & Sleep Cycle Planner
- **Sleep Architecture Trends:** Stacked bar charts showing Deep, REM, and Light proportions over recent nights.
- **Bedtime & Wake Consistency Timeline:** Floating sleep-window bands overlaid against target bedtime/wake markers.
- **Personal Habit Impact Matrix:** Computes empirical Sleep Score, duration, and latency deltas for **late caffeine**, **screens <1h before bed**, **daytime exercise**, **late meals**, **evening alcohol**, **high stress**, **wind-down routines**, and **cool vs. warm rooms**.
- **90-Minute Sleep Cycle Planner & Nap Coach:** Calculates ideal lights-out times for 4, 5, or 6 full cycles based on target wake time and onset latency.

### 4. Personalized Coach, What-If Simulator & Soundscape Studio
- **Data-Driven Suggestion Engine:** Generates prioritized recommendations (`High`, `Medium`, `Low`) citing the user's own metrics, with 1-click **Adopt Habit** integration into the **Evening Wind-Down Checklist**.
- **Interactive "What-If" Simulator:** Adjust extra sleep minutes and toggle habits (caffeine cutoff, digital sunset, exercise, cool bedroom, wind-down routine) to project Sleep Score and debt recovery gains.
- **4-7-8 Guided Breathing Orb:** Animated relaxation timer (`4s Inhale • 7s Hold • 8s Exhale`) to ease sleep onset.
- **Offline Web Audio Soundscape Studio:** Real-time synthesizer mixing **Pink Noise**, **Brown Noise**, **Ocean Surf**, and **2.5 Hz Delta Harmonics** with presets (`Heavy Rain`, `Deep Brown Cabin`, `Midnight Shore`, `Delta Drift`) and an auto-fade timer (`15–60 min`).
- **History, Export & Clinical Report:** Searchable sleep log table with edit/delete, **CSV / JSON export**, and a printable/PDF **Sleep Summary Report**.

### 5. Admin User Tracking Dashboard (`admin.html`)
- **Cohort KPIs:** Registered users, 7-day active users, total logged sessions, platform average Sleep Score, and **At-Risk** count (`Score < 68` or `7d Debt ≥ 4h`).
- **Searchable User Monitoring Table:** Filter by status (`At Risk`, `Monitor`, `Optimal`) and inspect any user's hypnogram, 14-day trend, and top coaching recommendations.

---

## 📊 Sleep Quality Scoring Formula (0–100)

| Factor | Max Points | How It Is Calculated |
| :--- | :---: | :--- |
| **Duration Adequacy** | `40` | Ratio of actual sleep minutes to the user's target duration goal (`95%–112%` = full 40 pts). |
| **Sleep Efficiency** | `25` | `(actual_sleep_mins / time_in_bed_mins) × 100`, scaling smoothly up to `93%+`. |
| **Subjective Restfulness** | `20` | Morning self-rated restfulness score (`1–5` scale). |
| **Continuity & Alignment** | `15` | Penalizes onset latency `> 30 min`, multiple awakenings, and bedtime drift `> 45 min`. |

---

## 🏗 System Structure & Architecture

```mermaid
flowchart LR
    UI["Frontend SPA\n(index.html & admin.html)"] --> Router["Unified Backend Adapter\n(public/backend.js)"]
    Router -->|"Firebase Configured\n(GitHub Pages / Cloud)"| FB["Firebase Auth + Cloud Firestore\n(public/firebase-adapter.js)"]
    Router -->|"Local / Demo Mode"| NodeAPI["Node.js REST API\n(src/app.js)"]
    FB --> ClientEngine["Client Sleep Engine\n(public/sleep-engine.js)"]
    NodeAPI --> ServerEngine["Server Analytics & Coach\n(sleepAnalyzer.js + suggestionEngine.js)"]
    NodeAPI --> SQLite[("SQLite DB\n(src/db/database.js)")]
```

### Firestore Data Model (`firestore.rules`)

```text
users/{userId}                        # Profile, goals, role ('user' | 'admin'), activeTimer
  ├── sleep_logs/{logId}              # Nightly logs, computed scores, stages & habit tags
  ├── routine_items/{itemId}          # Personalized evening wind-down checklist items
  ├── routine_completions/{compId}    # Daily routine completion records
  └── suggestion_states/{key}         # Adopted / completed / dismissed coaching states
```

### Repository Directory Structure

```text
├── server.js                        # Local Node.js HTTP server entry point
├── package.json                     # Project scripts (start, dev, test)
├── firebase.json                    # Firebase Hosting & Firestore configuration
├── firestore.rules                  # User & Admin role-based Firestore security rules
├── README.md                        # Project documentation
├── src/
│   ├── app.js                       # HTTP router, REST APIs, static asset server
│   ├── db/database.js               # SQLite schema, scrypt auth, demo & cohort seeder
│   └── services/
│       ├── sleepAnalyzer.js         # Scoring, hypnogram, circadian dial & correlations
│       └── suggestionEngine.js      # Personalized sleep coaching recommendation engine
├── public/
│   ├── index.html                   # User Login & SleepTrack Dashboard SPA
│   ├── admin.html                   # Separate Admin Login & User Tracking Portal
│   ├── styles.css                   # Nocturnal glassmorphism UI & print styles
│   ├── app.js                       # User app controller, simulator & breathing widget
│   ├── admin.js                     # Admin monitoring & user inspection controller
│   ├── charts.js                    # Interactive SVG gauges, hypnogram & circadian dial
│   ├── soundscape.js                # Offline Web Audio API noise & delta wave mixer
│   ├── sleep-engine.js              # Browser-side analytics engine for Firebase mode
│   ├── backend.js                   # Automatic Firebase / Local SQLite API router
│   ├── firebase-adapter.js          # Firebase Auth & Cloud Firestore integration
│   ├── firebase-config.js           # Firebase Web config (project: sleep-track-8ef0a)
│   └── images/
│       ├── login-hero.jpg           # Split-screen login nocturnal illustration
│       ├── dashboard-banner.jpg     # Dashboard sanctuary aurora banner
│       └── soundscape-art.jpg       # Soundscape studio cover artwork
└── tests/
    └── sleeptrack.test.js           # Automated unit & HTTP integration tests
```

---

## 🔧 Local Setup & Running Tests

### Prerequisites
- **Node.js `>= 22.5.0`** (uses built-in `node:sqlite` and `node:test`, zero external `npm install` required).

### Start Locally
```bash
git clone https://github.com/dinesh192324229/sleep-track-pdd.git
cd sleep-track-pdd
npm start
```
- **User App:** http://127.0.0.1:3000/
- **Admin Portal:** http://127.0.0.1:3000/admin

> **Note:** When running in Firebase mode, accounts are stored in **Firebase Authentication** and **Cloud Firestore** (`sleep-track-8ef0a`). To grant an account Admin access in Firestore, open **Firebase Console → Firestore Database → `users` → `{uid}`** and set `role` to `"admin"`.

### Running Tests
```bash
npm test
# Runs: node --test tests/*.test.js
```

---

## 🚀 Deployment Options

1. **GitHub Pages (Currently Live):**
   - Deployed from the `gh-pages` branch (containing `public/`) at **https://dinesh192324229.github.io/sleep-track-pdd/**.
   - To republish updates from `public/`:
     ```bash
     git branch -D gh-pages
     git subtree split --prefix public -b gh-pages
     git push origin gh-pages --force
     ```
2. **Firebase Hosting (Alternative):**
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase deploy --only hosting,firestore:rules
   ```
