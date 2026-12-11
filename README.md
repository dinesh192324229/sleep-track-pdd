# SleepTrack: A Sleep Monitoring and Suggestion Application for Improving Sleep Quality

SleepTrack is a full-stack web application built with Node.js, built-in SQLite (`node:sqlite`), and a custom interactive SVG analytics dashboard. It helps users monitor nightly sleep patterns, discover how daily habits affect their rest, and follow personalized, data-backed recommendations to improve sleep quality.

## Key Features

- **Composite Sleep Scoring (0–100):** Evaluates duration adequacy, sleep efficiency, subjective restfulness, onset latency, awakenings, and schedule alignment.
- **Estimated Sleep Architecture:** Models Deep, REM, and Light sleep percentages based on sleep duration, interruptions, and physiological factors (exercise, alcohol, caffeine, stress, room temperature).
- **Personal Habit Correlation Matrix:** Computes empirical Sleep Score, duration, and latency deltas across logged habits (late caffeine, screens before bed, daytime exercise, late meals, wind-down routines, cool vs. warm bedrooms).
- **Personalized Suggestion Engine:** Generates prioritized recommendations citing the user's own metrics, with 1-click adoption into an interactive **Evening Wind-Down Routine**.
- **90-Minute Sleep Cycle Planner & Live Bedtime Timer:** Calculates ideal lights-out times for 4, 5, or 6 full sleep cycles and includes a live bedtime timer + guided **4-7-8 Breathing Widget**.
- **History, Search & Export:** Full CRUD sleep session log with CSV and JSON export.

## Project Structure

```
├── server.js                        # Application entry point
├── package.json
├── src/
│   ├── app.js                       # HTTP server, static file serving, REST API
│   ├── db/database.js               # SQLite schema, auth hashing, demo seeder
│   └── services/
│       ├── sleepAnalyzer.js         # Scoring, stages, consistency, debt, correlations
│       └── suggestionEngine.js      # Personalized coaching recommendation engine
├── public/
│   ├── index.html                   # Single-page application shell
│   ├── styles.css                   # Nocturnal circadian UI theme
│   ├── charts.js                    # Interactive SVG gauges & charts
│   └── app.js                       # Client state, views, timer, 4-7-8 breathing
└── tests/
    └── sleeptrack.test.js           # Unit and API integration tests
```

## Firebase Backend Setup (Optional Cloud Mode)

SleepTrack works immediately out of the box using the built-in Node.js + SQLite engine (`node server.js`), and also ships with full **Firebase Authentication (Email/Password + Google Sign-In + Password Reset)** and **Cloud Firestore** support:

1. Create a project at [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication → Sign-in method** for **Email/Password** and **Google**.
3. Create a **Cloud Firestore** database and deploy the included security rules (`firestore.rules`).
4. Add a Web App in Project Settings and copy your `firebaseConfig`.
5. Either paste your `firebaseConfig` into `public/firebase-config.js` **or** click **Configure Firebase Project** directly on the SleepTrack Login page!

## Running Locally

Requires **Node.js >= 22.5.0** (tested on Node v24.19.0) with zero external npm dependencies.

```bash
npm start
# or
node server.js
```

Then open **http://127.0.0.1:3000** in your browser and click **Launch Demo Account** (or create your own account).

## Running Tests

```bash
npm test
# or
node --test tests/*.test.js
```
