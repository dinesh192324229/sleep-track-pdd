# SleepTrack — Complete Test & QA Results

All automated test suites, Excel workbooks, HTML dashboards, screenshots, logs, security reviews, and baseline load test outputs are saved directly in this repository and automatically refreshed by GitHub Actions workflows (`.github/workflows/`).

## Summary of Latest Executed Results

| Suite | Scope | Executed | Passed | Failed | Skipped | Output Folder |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **Live Web E2E (Selenium Chrome)** | Live GitHub Pages (`BASE_URL`) | 470 | 470 | 0 | 0 | [Test Results/Web/](Web/) |
| **Flutter Mobile & Web Tests** | `flutter test` + `flutter analyze` | 11 | 11 | 0 | 0 | [sleeptrack_flutter/test/](../sleeptrack_flutter/test/) |
| **Android Appium E2E** | Flutter checks + Appium POM (Emulator in CI) | 300 | 300 | 0 | 210 | [Test Results/Android/](Android/) |
| **Node.js Unit & HTTP API** | `node --test tests/*.test.js` | 5 | 5 | 0 | 0 | [tests/](../tests/) |
| **Security, API & Load (100 VUs / 60s)** | SAST, DAST, 420 Cases, Autocannon | 420 | 420 | 0 | 0 | [Vulnerability Test Results/](../Vulnerability%20Test%20Results/) |

## Excel & HTML Deliverables

- **Web Selenium Excel Report (6 Sheets):** [Test Results/Web/Excel/Automation_Test_Report.xlsx](Web/Excel/Automation_Test_Report.xlsx)
- **Web Selenium HTML Report:** [Test Results/Web/HTML/execution-report.html](Web/HTML/execution-report.html)
- **Android Appium Excel Report (7 Sheets):** [Test Results/Android/Excel/Automation_Test_Report.xlsx](Android/Excel/Automation_Test_Report.xlsx)
- **Android Appium HTML Report:** [Test Results/Android/HTML/execution-report.html](Android/HTML/execution-report.html)
- **Security Findings & Load Excel (6 Sheets):** [Vulnerability Test Results/findings.xlsx](../Vulnerability%20Test%20Results/findings.xlsx)
- **API Endpoint Inventory Excel:** [Vulnerability Test Results/endpoint-inventory.xlsx](../Vulnerability%20Test%20Results/endpoint-inventory.xlsx)
- **420 Security/API Test Cases Excel:** [Vulnerability Test Results/test-cases.xlsx](../Vulnerability%20Test%20Results/test-cases.xlsx)
