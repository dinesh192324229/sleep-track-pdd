# SleepTrack — Test & QA Results (Excel Reports)

All automated test suites generate structured Excel (`.xlsx`) reports saved directly in this project folder and uploaded as artifacts by GitHub Actions (`.github/workflows/`), with full summary tables published in GitHub Actions Summaries.

## Latest Executed Suites (~300 Test Cases Each)

| Suite | Scope | Total Cases | Output Excel Workbook |
| :--- | :--- | :---: | :--- |
| **Live Web E2E (Selenium Chrome)** | Live GitHub Pages (`BASE_URL`) | 300 | [Test Results/Web/Excel/Automation_Test_Report.xlsx](Web/Excel/Automation_Test_Report.xlsx) |
| **Android Appium E2E** | Flutter mobile + Appium POM (Emulator in CI) | 320 | [Test Results/Android/Excel/Automation_Test_Report.xlsx](Android/Excel/Automation_Test_Report.xlsx) |
| **Security, API & Load (100 VUs / 60s)** | SAST, DAST, Functional API & Autocannon | 300 | [Vulnerability Test Results/test-cases.xlsx](../Vulnerability%20Test%20Results/test-cases.xlsx) |
| **Flutter Unit & Widget Suite** | `flutter test` (`sleeptrack_flutter/test/`) | 11 | [sleeptrack_flutter/test/](../sleeptrack_flutter/test/) |
| **Node.js Unit & HTTP API Suite** | `node --test tests/*.test.js` | 5 | [tests/sleeptrack.test.js](../tests/sleeptrack.test.js) |

## All Saved Excel Workbooks

- **Web Selenium:**
  - [Test Results/Web/Excel/Automation_Test_Report.xlsx](Web/Excel/Automation_Test_Report.xlsx) (6 sheets)
  - [Test Results/Web/Excel/Passed_Test_Cases.xlsx](Web/Excel/Passed_Test_Cases.xlsx)
  - [Test Results/Web/Excel/Failed_Test_Cases.xlsx](Web/Excel/Failed_Test_Cases.xlsx)
  - [Test Results/Web/Excel/Summary_Report.xlsx](Web/Excel/Summary_Report.xlsx)
- **Android Appium:**
  - [Test Results/Android/Excel/Automation_Test_Report.xlsx](Android/Excel/Automation_Test_Report.xlsx) (7 sheets)
  - [Test Results/Android/Excel/Passed_Test_Cases.xlsx](Android/Excel/Passed_Test_Cases.xlsx)
  - [Test Results/Android/Excel/Failed_Test_Cases.xlsx](Android/Excel/Failed_Test_Cases.xlsx)
  - [Test Results/Android/Excel/Execution_Summary.xlsx](Android/Excel/Execution_Summary.xlsx)
- **Security, Endpoint Inventory & Load Testing:**
  - [Vulnerability Test Results/findings.xlsx](../Vulnerability%20Test%20Results/findings.xlsx) (6 sheets)
  - [Vulnerability Test Results/endpoint-inventory.xlsx](../Vulnerability%20Test%20Results/endpoint-inventory.xlsx)
  - [Vulnerability Test Results/test-cases.xlsx](../Vulnerability%20Test%20Results/test-cases.xlsx)
