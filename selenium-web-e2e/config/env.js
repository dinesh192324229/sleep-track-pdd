const path = require('node:path');

const BASE_URL = (
  process.env.BASE_URL || 'https://dinesh192324229.github.io/sleep-track-pdd/'
).replace(/\/+$/, '') + '/';

module.exports = {
  BASE_URL,
  HEADLESS: process.env.HEADLESS !== 'false',
  RETRY_COUNT: Number(process.env.RETRY_COUNT || 1),
  TIMEOUT_MS: Number(process.env.TIMEOUT_MS || 15000),
  TEST_USER_EMAIL: process.env.TEST_USER_EMAIL || '',
  TEST_USER_PASSWORD: process.env.TEST_USER_PASSWORD || '',
  RESULTS_ROOT: path.resolve(__dirname, '..', '..', 'Test Results', 'Web'),
  LOCAL_REPORTS_DIR: path.resolve(__dirname, '..', 'reports'),
  SCREENSHOTS_DIR: path.resolve(__dirname, '..', '..', 'Test Results', 'Web', 'Screenshots'),
  LOGS_DIR: path.resolve(__dirname, '..', '..', 'Test Results', 'Web', 'Logs'),
};
