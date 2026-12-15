import 'package:firebase_core/firebase_core.dart' show FirebaseOptions;
import 'package:flutter/foundation.dart'
    show defaultTargetPlatform, kIsWeb, TargetPlatform;

/// Firebase configuration for SleepTrack (project: sleep-track-8ef0a).
/// Reuses the existing project configuration from public/firebase-config.js.
/// Run `firebase login` followed by `flutterfire configure --project=sleep-track-8ef0a`
/// in `sleeptrack_flutter/` to register a dedicated Android App ID if needed.
class DefaultFirebaseOptions {
  static FirebaseOptions get currentPlatform {
    if (kIsWeb) {
      return web;
    }
    switch (defaultTargetPlatform) {
      case TargetPlatform.android:
        return android;
      default:
        return web;
    }
  }

  static const FirebaseOptions web = FirebaseOptions(
    apiKey: 'AIzaSyCVrA-nmTXpZKk3_ldsbXWu9uzzJUDdP00',
    appId: '1:767129191564:web:510a6f65b0ea4d75eaa7a9',
    messagingSenderId: '767129191564',
    projectId: 'sleep-track-8ef0a',
    authDomain: 'sleep-track-8ef0a.firebaseapp.com',
    storageBucket: 'sleep-track-8ef0a.firebasestorage.app',
    measurementId: 'G-CT8CMC50M4',
  );

  static const FirebaseOptions android = FirebaseOptions(
    apiKey: 'AIzaSyCVrA-nmTXpZKk3_ldsbXWu9uzzJUDdP00',
    appId: '1:767129191564:web:510a6f65b0ea4d75eaa7a9',
    messagingSenderId: '767129191564',
    projectId: 'sleep-track-8ef0a',
    storageBucket: 'sleep-track-8ef0a.firebasestorage.app',
  );
}
