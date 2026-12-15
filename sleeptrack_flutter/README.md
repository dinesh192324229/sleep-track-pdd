# SleepTrack — Flutter (Android + Web)

Complete Flutter & Dart migration of **SleepTrack: Circadian Sleep Intelligence**, targeting **Android** (`android/`) and **Responsive Web** (`web/`) backed by the shared **Firebase Auth + Cloud Firestore** project (`sleep-track-8ef0a`).

> The original HTML/CSS/JS + Node.js/SQLite project remains untouched at the repository root (`public/`, `src/`, `server.js`, `data/sleeptrack.db`, `tests/`) as a backup.

## Architecture

```text
lib/
  main.dart                 # Firebase initialization & ProviderScope
  app.dart                  # Material 3 dark nocturnal theme & GoRouter
  firebase_options.dart     # Shared Firebase project config (sleep-track-8ef0a)
  core/
    constants/              # Nocturnal glassmorphism color palette
    theme/                  # Material 3 ThemeData
    router/                 # GoRouter routes (/, /auth, /admin-login, /admin)
    services/               # SleepAnalyzer, SuggestionEngine, SoundscapeSynthesizer,
                            # SoundscapeService, ExportService (CSV/JSON), ReportPdfService
    utils/                  # Time math & stats utilities
    widgets/                # AuroraBackground, GlassCard, PillBadge, ResponsiveShell, Charts
  data/
    models/                 # UserProfile, SleepLog, RoutineItem, SleepMetrics, AdminOverview
    repositories/           # SleepRepository (FirebaseAuth + real-time Cloud Firestore streams)
  shared/
    providers/              # Riverpod 3.x providers & reactive DashboardBundle
  features/
    authentication/         # User Login/Register + separate Admin Login
    dashboard/              # Overview Bento KPIs, Hypnogram, Circadian Dial, Recovery Plan
    sleep_tracking/         # Log/Edit Sleep Modal & Bedtime Timer
    sleep_analytics/        # Architecture, Consistency, Habit Impact Matrix
    sleep_cycles/           # 90-Minute Sleep Cycle Planner & Nap Coach
    suggestions/            # Personalized Sleep Coach & filter tabs
    simulator/              # Interactive What-If Simulator
    breathing/              # 4-7-8 Guided Breathing Orb
    soundscape/             # Procedural Pink/Brown/Ocean/Delta Audio Studio
    sleep_history/          # Searchable/filterable history, CSV/JSON export, PDF report
    routine/                # Evening Wind-Down Checklist
    profile/                # Goals, Chronotype, Cutoff & Score Recalculation
    reports/                # Clinical-Style Summary Report & PDF Print/Save
    admin/                  # Role-protected Admin User Monitoring Portal
```

## Running Locally

### Web (Chrome)
```powershell
cd sleeptrack_flutter
flutter run -d chrome
```

### Android (Connected Device or Emulator)
```powershell
cd sleeptrack_flutter
flutter devices
flutter run -d <device-id>
```

## Building Deliverables

### Web Release
```powershell
cd sleeptrack_flutter
flutter build web --release
# Output: build/web/
```

### Android Debug APK, Release APK, and App Bundle (AAB)
```powershell
cd sleeptrack_flutter
flutter build apk --debug
flutter build apk --release
flutter build appbundle --release
# Outputs:
#   build/app/outputs/flutter-apk/app-debug.apk
#   build/app/outputs/flutter-apk/app-release.apk
#   build/app/outputs/bundle/release/app-release.aab
```

## Firebase Connection, Rules & Deployment

1. **Authenticate Firebase CLI & register Android app (optional if adding native `google-services.json`):**
   ```powershell
   firebase login
   cd sleeptrack_flutter
   flutterfire configure --project=sleep-track-8ef0a --platforms=android,web
   ```
2. **Deploy updated Firestore rules & indexes** (from repository root or `sleeptrack_flutter/`):
   ```powershell
   firebase deploy --only firestore:rules,firestore:indexes
   ```
3. **Deploy Flutter Web to Firebase Hosting** (when approved):
   ```powershell
   cd sleeptrack_flutter
   flutter build web --release
   firebase deploy --only hosting
   ```

## SQLite -> Firestore Migration Tool

From the repository root:
```powershell
# Preview migration safely (read-only on data/sleeptrack.db)
node scripts/migrate_sqlite_to_firestore.js --dry-run

# Live idempotent import (requires Firebase service account JSON)
$env:GOOGLE_APPLICATION_CREDENTIALS="C:\path\to\serviceAccount.json"
node scripts/migrate_sqlite_to_firestore.js
```

## Cross-Platform Synchronization Test Checklist

1. Register a new account on Android, log a sleep session, and verify it appears immediately in `Overview` and `Sleep History`.
2. Open the Flutter Web app in Chrome, sign in with the same email/password, and verify the exact same sleep log, score, and routine items appear.
3. Update `Target Bedtime` or `Target Sleep Duration` on Web, save, and verify Android reflects the updated profile and recalculated scores in real time.
4. Repeat starting on Web and verifying on Android.
