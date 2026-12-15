const fs = require('node:fs');
const path = require('node:path');
const ExcelJS = require('exceljs');

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function generateAndroidReports({
  results,
  deviceInfo,
  durationMs,
  resultsRoot,
  localReportsDir,
  screenshots,
  logFile,
}) {
  const excelDir = path.join(resultsRoot, 'Excel');
  const htmlDir = path.join(resultsRoot, 'HTML');
  const jsonDir = path.join(resultsRoot, 'JSON');
  const summaryDir = path.join(resultsRoot, 'Summary');
  for (const d of [excelDir, htmlDir, jsonDir, summaryDir, localReportsDir]) {
    fs.mkdirSync(d, { recursive: true });
  }

  const passed = results.filter((r) => r.status === 'Passed');
  const failed = results.filter((r) => r.status === 'Failed');
  const skipped = results.filter((r) => r.status === 'Skipped' || r.status === 'Blocked');
  const executed = results.length - skipped.length;
  const passPct = executed > 0 ? ((passed.length / executed) * 100).toFixed(2) : '0.00';

  const modStats = {};
  for (const r of results) {
    if (!modStats[r.module]) modStats[r.module] = { total: 0, passed: 0, failed: 0, skipped: 0 };
    modStats[r.module].total += 1;
    if (r.status === 'Passed') modStats[r.module].passed += 1;
    else if (r.status === 'Failed') modStats[r.module].failed += 1;
    else modStats[r.module].skipped += 1;
  }

  // 7-Sheet Automation_Test_Report.xlsx
  const wb = new ExcelJS.Workbook();
  const s1 = wb.addWorksheet('Executed Test Cases');
  s1.columns = [
    { header: 'Test ID', key: 'id', width: 18 },
    { header: 'Module', key: 'module', width: 22 },
    { header: 'Test Name', key: 'name', width: 48 },
    { header: 'Priority', key: 'priority', width: 12 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Execution Time', key: 'executionTimeMs', width: 16 },
    { header: 'Actual Result', key: 'actual', width: 46 },
  ];
  s1.getRow(1).font = { bold: true };
  results.forEach((r) => s1.addRow(r));

  const addSheet = (name, rows) => {
    const ws = wb.addWorksheet(name);
    ws.columns = [
      { header: 'Test ID', key: 'id', width: 18 },
      { header: 'Module', key: 'module', width: 22 },
      { header: 'Test Name', key: 'name', width: 48 },
      { header: 'Priority', key: 'priority', width: 12 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Actual Result', key: 'actual', width: 46 },
      { header: 'Failure Reason', key: 'error', width: 42 },
    ];
    ws.getRow(1).font = { bold: true };
    rows.forEach((r) => ws.addRow(r));
  };

  addSheet('Passed Tests', passed);
  addSheet('Failed Tests', failed);
  addSheet('Skipped Tests', skipped);

  const s5 = wb.addWorksheet('Execution Metrics');
  s5.columns = [
    { header: 'Metric', key: 'metric', width: 28 },
    { header: 'Value', key: 'value', width: 38 },
  ];
  s5.getRow(1).font = { bold: true };
  [
    ['Device', deviceInfo.device],
    ['Android Version', deviceInfo.androidVersion],
    ['APK Version', deviceInfo.appVersion],
    ['Total Test Cases', results.length],
    ['Executed', executed],
    ['Passed', passed.length],
    ['Failed', failed.length],
    ['Skipped / Blocked', skipped.length],
    ['Pass Percentage', `${passPct}%`],
    ['Duration (ms)', durationMs],
  ].forEach(([metric, value]) => s5.addRow({ metric, value }));

  const s6 = wb.addWorksheet('Defect Summary');
  s6.columns = [
    { header: 'Test ID', key: 'id', width: 18 },
    { header: 'Module', key: 'module', width: 22 },
    { header: 'Failure Reason', key: 'error', width: 52 },
  ];
  s6.getRow(1).font = { bold: true };
  failed.forEach((f) => s6.addRow(f));

  const s7 = wb.addWorksheet('Pass Rate Summary');
  s7.columns = [
    { header: 'Module', key: 'module', width: 24 },
    { header: 'Total', key: 'total', width: 12 },
    { header: 'Passed', key: 'passed', width: 12 },
    { header: 'Failed', key: 'failed', width: 12 },
    { header: 'Skipped', key: 'skipped', width: 12 },
    { header: 'Pass Rate (%)', key: 'rate', width: 16 },
  ];
  s7.getRow(1).font = { bold: true };
  Object.entries(modStats).forEach(([mod, st]) => {
    const denom = st.total - st.skipped;
    const rate = denom > 0 ? ((st.passed / denom) * 100).toFixed(1) : '0.0';
    s7.addRow({ module: mod, ...st, rate: `${rate}%` });
  });

  await wb.xlsx.writeFile(path.join(excelDir, 'Automation_Test_Report.xlsx'));

  const writeBook = async (filePath, sheet, cols, rows) => {
    const b = new ExcelJS.Workbook();
    const ws = b.addWorksheet(sheet);
    ws.columns = cols;
    ws.getRow(1).font = { bold: true };
    rows.forEach((r) => ws.addRow(r));
    await b.xlsx.writeFile(filePath);
  };

  await writeBook(path.join(excelDir, 'Passed_Test_Cases.xlsx'), 'Passed Tests', s1.columns, passed);
  await writeBook(path.join(excelDir, 'Failed_Test_Cases.xlsx'), 'Failed Tests', s1.columns, failed);
  await writeBook(
    path.join(excelDir, 'Execution_Summary.xlsx'),
    'Pass Rate Summary',
    s7.columns,
    Object.entries(modStats).map(([mod, st]) => {
      const denom = st.total - st.skipped;
      return { module: mod, ...st, rate: `${denom > 0 ? ((st.passed / denom) * 100).toFixed(1) : '0.0'}%` };
    })
  );

  const jsonPayload = {
    generatedAt: new Date().toISOString(),
    deviceInfo,
    durationMs,
    metrics: {
      total: results.length,
      executed,
      passed: passed.length,
      failed: failed.length,
      skipped: skipped.length,
      passPercentage: Number(passPct),
    },
    modStats,
    screenshots,
    logFile: path.basename(logFile),
    results,
  };
  const jsonPath = path.join(jsonDir, 'execution-results.json');
  fs.writeFileSync(jsonPath, JSON.stringify(jsonPayload, null, 2), 'utf8');

  const summaryMd = [
    '# Android Appium E2E Execution Summary',
    '',
    `- **Execution Date:** ${jsonPayload.generatedAt}`,
    `- **APK Version:** ${deviceInfo.appVersion}`,
    `- **Device:** ${deviceInfo.device}`,
    `- **Android Version:** ${deviceInfo.androidVersion}`,
    `- **Total Test Cases:** ${results.length}`,
    `- **Executed:** ${executed}`,
    `- **Passed:** ${passed.length}`,
    `- **Failed:** ${failed.length}`,
    `- **Skipped / Blocked:** ${skipped.length}`,
    `- **Pass Percentage:** ${passPct}%`,
    `- **Execution Duration:** ${(durationMs / 1000).toFixed(2)}s`,
  ].join('\n');

  fs.writeFileSync(path.join(summaryDir, 'summary.md'), summaryMd, 'utf8');

  const modBars = Object.entries(modStats)
    .map(([mod, st]) => {
      const pct = st.total ? Math.round((st.passed / st.total) * 100) : 0;
      return `<div style="margin:6px 0"><span>${esc(mod)} (${st.passed}/${st.total}) — ${pct}%</span></div>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"/><title>Android Appium E2E Report</title>
<style>body{font-family:Inter,Segoe UI,sans-serif;background:#050814;color:#f8fafc;padding:24px;}
.card{background:#0f172a;border:1px solid rgba(148,163,184,.2);border-radius:14px;padding:16px;margin-bottom:14px;}
table{width:100%;border-collapse:collapse;font-size:12.5px;}th,td{padding:8px;border-bottom:1px solid rgba(148,163,184,.14);text-align:left;}
</style></head><body>
<h1>SleepTrack Android Appium E2E Execution Report</h1>
<div class="card"><p>Device: ${esc(deviceInfo.device)} | Android: ${esc(deviceInfo.androidVersion)} | APK: ${esc(deviceInfo.appVersion)}</p>
<p>Total: ${results.length} | Executed: ${executed} | Passed: ${passed.length} | Failed: ${failed.length} | Skipped: ${skipped.length} | Pass Rate: <strong>${passPct}%</strong></p></div>
<div class="card"><h2>Module Breakdown</h2>${modBars}</div>
<div class="card"><h2>Test Cases</h2><table><thead><tr><th>ID</th><th>Module</th><th>Name</th><th>Priority</th><th>Status</th><th>Actual</th></tr></thead>
<tbody>${results.map((r) => `<tr><td>${esc(r.id)}</td><td>${esc(r.module)}</td><td>${esc(r.name)}</td><td>${esc(r.priority)}</td><td>${esc(r.status)}</td><td>${esc(r.actual)}</td></tr>`).join('')}</tbody></table></div>
</body></html>`;

  fs.writeFileSync(path.join(htmlDir, 'execution-report.html'), html, 'utf8');
  fs.writeFileSync(path.join(htmlDir, 'dashboard.html'), html, 'utf8');
  fs.writeFileSync(path.join(htmlDir, 'trends.html'), html, 'utf8');
  fs.copyFileSync(path.join(htmlDir, 'execution-report.html'), path.join(localReportsDir, 'execution-report.html'));
  fs.copyFileSync(jsonPath, path.join(localReportsDir, 'execution-results.json'));

  return jsonPayload.metrics;
}

module.exports = { generateAndroidReports };
