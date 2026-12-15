const fs = require('node:fs');
const path = require('node:path');
const ExcelJS = require('exceljs');

async function generateAllWebReports({
  results,
  baseUrl,
  durationMs,
  resultsRoot,
  localReportsDir,
  screenshots,
  logFile,
}) {
  const excelDir = path.join(resultsRoot, 'Excel');
  const jsonDir = path.join(resultsRoot, 'JSON');
  const summaryDir = path.join(resultsRoot, 'Summary');
  for (const d of [excelDir, jsonDir, summaryDir, localReportsDir]) {
    fs.mkdirSync(d, { recursive: true });
  }

  const passed = results.filter((r) => r.status === 'Passed');
  const failed = results.filter((r) => r.status === 'Failed');
  const skipped = results.filter((r) => r.status === 'Skipped');
  const blocked = results.filter((r) => r.status === 'Blocked');
  const executed = results.length - skipped.length - blocked.length;
  const passPct = executed > 0 ? ((passed.length / executed) * 100).toFixed(2) : '0.00';

  const moduleStats = {};
  for (const r of results) {
    if (!moduleStats[r.module]) {
      moduleStats[r.module] = { total: 0, passed: 0, failed: 0, skipped: 0, totalMs: 0 };
    }
    const m = moduleStats[r.module];
    m.total += 1;
    m.totalMs += r.executionTimeMs;
    if (r.status === 'Passed') m.passed += 1;
    else if (r.status === 'Failed') m.failed += 1;
    else m.skipped += 1;
  }

  // 1. Automation_Test_Report.xlsx (6 sheets)
  const wb = new ExcelJS.Workbook();
  const s1 = wb.addWorksheet('Executed Test Cases');
  s1.columns = [
    { header: 'Test ID', key: 'id', width: 18 },
    { header: 'Module', key: 'module', width: 22 },
    { header: 'Test Name', key: 'name', width: 48 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Execution Time (ms)', key: 'executionTimeMs', width: 20 },
    { header: 'Priority', key: 'priority', width: 12 },
    { header: 'Preconditions', key: 'preconditions', width: 32 },
    { header: 'Test Steps', key: 'steps', width: 42 },
    { header: 'Expected Result', key: 'expected', width: 36 },
    { header: 'Actual Result', key: 'actual', width: 42 },
  ];
  s1.getRow(1).font = { bold: true };
  results.forEach((r) => s1.addRow(r));

  const addSubsetSheet = (title, items) => {
    const ws = wb.addWorksheet(title);
    ws.columns = [
      { header: 'Test ID', key: 'id', width: 18 },
      { header: 'Module', key: 'module', width: 22 },
      { header: 'Test Name', key: 'name', width: 48 },
      { header: 'Priority', key: 'priority', width: 12 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Execution Time (ms)', key: 'executionTimeMs', width: 20 },
      { header: 'Actual Result', key: 'actual', width: 48 },
      { header: 'Failure Reason', key: 'error', width: 42 },
    ];
    ws.getRow(1).font = { bold: true };
    items.forEach((r) => ws.addRow(r));
  };

  addSubsetSheet('Passed Tests', passed);
  addSubsetSheet('Failed Tests', failed);
  addSubsetSheet('Skipped Tests', [...skipped, ...blocked]);

  const s5 = wb.addWorksheet('Execution Metrics');
  s5.columns = [
    { header: 'Metric', key: 'metric', width: 30 },
    { header: 'Value', key: 'value', width: 36 },
  ];
  s5.getRow(1).font = { bold: true };
  [
    ['Target BASE_URL', baseUrl],
    ['Timestamp', new Date().toISOString()],
    ['Total Test Cases', results.length],
    ['Executed', executed],
    ['Passed', passed.length],
    ['Failed', failed.length],
    ['Skipped / Blocked', skipped.length + blocked.length],
    ['Pass Rate (%)', `${passPct}%`],
    ['Total Duration (ms)', durationMs],
  ].forEach(([metric, value]) => s5.addRow({ metric, value }));

  const s6 = wb.addWorksheet('Defect Summary');
  s6.columns = [
    { header: 'Module', key: 'module', width: 24 },
    { header: 'Total Cases', key: 'total', width: 14 },
    { header: 'Passed', key: 'passed', width: 12 },
    { header: 'Failed', key: 'failed', width: 12 },
    { header: 'Skipped', key: 'skipped', width: 12 },
    { header: 'Pass Rate (%)', key: 'rate', width: 14 },
  ];
  s6.getRow(1).font = { bold: true };
  Object.entries(moduleStats).forEach(([mod, st]) => {
    const rate = st.total ? ((st.passed / st.total) * 100).toFixed(1) : '0.0';
    s6.addRow({ module: mod, ...st, rate: `${rate}%` });
  });

  const mainXlsx = path.join(excelDir, 'Automation_Test_Report.xlsx');
  await wb.xlsx.writeFile(mainXlsx);

  const writeSingleSheetBook = async (filePath, sheetName, cols, rows) => {
    const book = new ExcelJS.Workbook();
    const ws = book.addWorksheet(sheetName);
    ws.columns = cols;
    ws.getRow(1).font = { bold: true };
    rows.forEach((row) => ws.addRow(row));
    await book.xlsx.writeFile(filePath);
  };

  await writeSingleSheetBook(
    path.join(excelDir, 'Passed_Test_Cases.xlsx'),
    'Passed Tests',
    s1.columns,
    passed
  );
  await writeSingleSheetBook(
    path.join(excelDir, 'Failed_Test_Cases.xlsx'),
    'Failed Tests',
    [...s1.columns, { header: 'Failure Reason', key: 'error', width: 42 }],
    failed
  );
  await writeSingleSheetBook(
    path.join(excelDir, 'Summary_Report.xlsx'),
    'Module Summary',
    s6.columns,
    Object.entries(moduleStats).map(([mod, st]) => ({
      module: mod,
      ...st,
      rate: `${st.total ? ((st.passed / st.total) * 100).toFixed(1) : '0.0'}%`,
    }))
  );

  // Copy main Excel report to selenium-web-e2e/reports as well
  fs.copyFileSync(mainXlsx, path.join(localReportsDir, 'Automation_Test_Report.xlsx'));

  const jsonPayload = {
    generatedAt: new Date().toISOString(),
    baseUrl,
    durationMs,
    metrics: {
      total: results.length,
      executed,
      passed: passed.length,
      failed: failed.length,
      skipped: skipped.length,
      blocked: blocked.length,
      passPercentage: Number(passPct),
    },
    moduleStats,
    screenshots,
    logFile: path.basename(logFile),
    results,
  };
  const jsonPath = path.join(jsonDir, 'execution-results.json');
  fs.writeFileSync(jsonPath, JSON.stringify(jsonPayload, null, 2), 'utf8');
  fs.copyFileSync(jsonPath, path.join(localReportsDir, 'execution-results.json'));

  const summaryMd = [
    '# Live Web Selenium E2E Execution Summary',
    '',
    `- **Deployment URL:** ${baseUrl}`,
    `- **Execution Date:** ${jsonPayload.generatedAt}`,
    `- **Total Test Cases:** ${results.length}`,
    `- **Executed:** ${executed}`,
    `- **Passed:** ${passed.length}`,
    `- **Failed:** ${failed.length}`,
    `- **Skipped / Blocked:** ${skipped.length + blocked.length}`,
    `- **Pass Percentage:** ${passPct}%`,
    `- **Execution Duration:** ${(durationMs / 1000).toFixed(2)}s`,
    '',
    '## Module Breakdown',
    '| Module | Total | Passed | Failed | Pass Rate |',
    '| :--- | :---: | :---: | :---: | :---: |',
    ...Object.entries(moduleStats).map(([mod, st]) => {
      const rate = st.total ? ((st.passed / st.total) * 100).toFixed(1) : '0.0';
      return `| ${mod} | ${st.total} | ${st.passed} | ${st.failed} | ${rate}% |`;
    }),
    '',
    '## Excel Reports Generated',
    '- `Test Results/Web/Excel/Automation_Test_Report.xlsx`',
    '- `Test Results/Web/Excel/Passed_Test_Cases.xlsx`',
    '- `Test Results/Web/Excel/Failed_Test_Cases.xlsx`',
    '- `Test Results/Web/Excel/Summary_Report.xlsx`',
  ].join('\n');

  const summaryPath = path.join(summaryDir, 'summary.md');
  fs.writeFileSync(summaryPath, summaryMd, 'utf8');

  return {
    mainXlsx,
    summaryPath,
    jsonPath,
    metrics: jsonPayload.metrics,
  };
}

module.exports = { generateAllWebReports };
