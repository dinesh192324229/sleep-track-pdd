const path = require('node:path');

module.exports = {
  APPIUM_HOST: process.env.APPIUM_HOST || '127.0.0.1',
  APPIUM_PORT: Number(process.env.APPIUM_PORT || 4723),
  PLATFORM_NAME: 'Android',
  AUTOMATION_NAME: 'UiAutomator2',
  DEVICE_NAME: process.env.ANDROID_DEVICE_NAME || 'Android Emulator',
  PLATFORM_VERSION: process.env.ANDROID_PLATFORM_VERSION || '14',
  APK_PATH:
    process.env.APK_PATH ||
    path.resolve(
      __dirname,
      '..',
      '..',
      'sleeptrack_flutter',
      'build',
      'app',
      'outputs',
      'flutter-apk',
      'app-debug.apk'
    ),
  APP_PACKAGE: 'com.sleeptrack.sleeptrack',
  APP_ACTIVITY: '.MainActivity',
  RETRY_COUNT: Number(process.env.RETRY_COUNT || 1),
  RESULTS_ROOT: path.resolve(__dirname, '..', '..', 'Test Results', 'Android'),
  LOCAL_REPORTS_DIR: path.resolve(__dirname, '..', 'reports'),
};
