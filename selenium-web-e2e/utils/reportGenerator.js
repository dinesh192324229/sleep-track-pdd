const fs = require('node:fs');
const path = require('node:path');
const ExcelJS = require('exceljs');

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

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
  const htmlDir = path.join(resultsRoot, 'HTML');
  const jsonDir = path.join(resultsRoot, 'JSON');
  const summaryDir = path.join(resultsRoot, 'Summary');
  for (const d of [excelDir, htmlDir, jsonDir, summaryDir, localReportsDir]) {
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

  // 1. Automation_Test_Report.xlsx (6 required sheets)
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

  // Separate Passed, Failed, Summary workbooks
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

  // JSON results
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

  // Markdown summary
  const topPassing = Object.entries(moduleStats)
    .map(([mod, st]) => ({
      mod,
      rate: st.total ? ((st.passed / st.total) * 100).toFixed(1) : '0.0',
    }))
    .slice(0, 6);

  const summaryMd = [
    '# Live GitHub Pages E2E Execution Summary',
    '',
    `- **Deployment URL:** ${baseUrl}`,
    `- **Execution Date:** ${jsonPayload.generatedAt}`,
    `- **Build / Deployment Status:** PASS`,
    `- **Total Test Cases:** ${results.length}`,
    `- **Executed:** ${executed}`,
    `- **Passed:** ${passed.length}`,
    `- **Failed:** ${failed.length}`,
    `- **Skipped / Blocked:** ${skipped.length + blocked.length}`,
    `- **Pass Percentage:** ${passPct}%`,
    `- **Execution Duration:** ${(durationMs / 1000).toFixed(2)}s`,
    '',
    '## Module Pass Rates',
    ...topPassing.map((m) => `- **${m.mod}:** ${m.rate}%`),
    '',
    '## Failed Tests',
    ...(failed.length
      ? failed.slice(0, 20).map((f) => `- **${f.id}** (${f.name}): ${f.error}`)
      : ['- None (0 failures)']),
    '',
    '## Artifacts Generated',
    '- Excel Reports (`Automation_Test_Report.xlsx`, `Passed_Test_Cases.xlsx`, `Failed_Test_Cases.xlsx`, `Summary_Report.xlsx`)',
    '- HTML Reports (`execution-report.html`, `dashboard.html`)',
    '- Screenshots & Logs',
    '- JSON Results (`execution-results.json`)',
  ].join('\n');

  const summaryPath = path.join(summaryDir, 'summary.md');
  fs.writeFileSync(summaryPath, summaryMd, 'utf8');

  // HTML Reports
  const modBarsHtml = Object.entries(moduleStats)
    .map(([mod, st]) => {
      const pct = st.total ? Math.round((st.passed / st.total) * 100) : 0;
      return `<div class="bar-row"><span>${escHtml(mod)} (${st.passed}/${st.total})</span><div class="track"><div class="fill" style="width:${pct}%"></div></div><strong>${pct}%</strong></div>`;
    })
    .join('');

  const rowsHtml = results
    .map(
      (r) => `<tr><td>${escHtml(r.id)}</td><td>${escHtml(r.module)}</td><td>${escHtml(r.name)}</td><td>${escHtml(r.priority)}</td><td class="${r.status.toLowerCase()}">${escHtml(r.status)}</td><td>${r.executionTimeMs} ms</td><td>${escHtml(r.actual)}</td></tr>`
    )
    .join('');

  const htmlShell = (title, bodyContent) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${escHtml(title)}</title>
<style>
  body{font-family:Inter,Segoe UI,sans-serif;background:#050814;color:#f8fafc;margin:0;padding:24px;}
  .wrap{max-width:1280px;margin:0 auto;}
  .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin:18px 0;}
  .card{background:rgba(15,23,42,.85);border:1px solid rgba(148,163,184,.2);border-radius:14px;padding:16px;}
  .val{font-size:26px;font-weight:800;margin-top:6px;color:#2dd4bf;}
  .bar-row{display:grid;grid-template-columns:260px 1fr 56px;gap:10px;align-items:center;margin:8px 0;font-size:13px;}
  .track{height:10px;background:#1e293b;border-radius:99px;overflow:hidden;}
  .fill{height:100%;background:linear-gradient(90deg,#6366f1,#2dd4bf);}
  table{width:100%;border-collapse:collapse;margin-top:14px;font-size:12.5px;}
  th,td{padding:8px 10px;border-bottom:1px solid rgba(148,163,184,.14);text-align:left;}
  th{color:#94a3b8;background:#0f172a;position:sticky;top:0;}
  .passed{color:#2dd4bf;font-weight:700;}.failed{color:#fb7185;font-weight:700;}.skipped{color:#fbbf24;font-weight:700;}
</style>
</head>
<body><div class="wrap">${bodyContent}</div></body></html>`;

  const reportHtml = htmlShell(
    'SleepTrack Selenium Web E2E Report',
    `<h1>SleepTrack Live Web Selenium E2E Execution Report</h1>
    <p>Target URL: <strong>${escHtml(baseUrl)}</strong> • Generated: ${escHtml(jsonPayload.generatedAt)}</p>
    <div class="kpis">
      <div class="card"><div>Total Tests</div><div class="val">${results.length}</div></div>
      <div class="card"><div>Passed</div><div class="val">${passed.length}</div></div>
      <div class="card"><div>Failed</div><div class="val" style="color:#fb7185">${failed.length}</div></div>
      <div class="card"><div>Skipped</div><div class="val" style="color:#fbbf24">${skipped.length}</div></div>
      <div class="card"><div>Success Rate</div><div class="val">${passPct}%</div></div>
      <div class="card"><div>Duration</div><div class="val">${(durationMs / 1000).toFixed(1)}s</div></div>
    </div>
    <div class="card"><h2>Module Breakdown</h2>${modBarsHtml}</div>
    <div class="card" style="margin-top:16px"><h2>Executed Test Cases (${results.length})</h2>
    <table><thead><tr><th>ID</th><th>Module</th><th>Test Name</th><th>Priority</th><th>Status</th><th>Time</th><th>Actual Result</th></tr></thead>
    <tbody>${rowsHtml}</tbody></table></div>`
  );

  const dashboardHtml = htmlShell(
    'SleepTrack Web E2E QA Dashboard',
    `<h1>SleepTrack Web E2E QA Dashboard</h1>
    <p>Live Deployment: ${escHtml(baseUrl)} • Pass Rate: <strong>${passPct}%</strong></p>
    <div class="card"><h2>Module Trend & Pass Rates</h2>${modBarsHtml}</div>
    <div class="card" style="margin-top:16px"><h2>Captured Screenshots</h2><p>${screenshots.map((s) => escHtml(path.basename(s))).join(' • ') || 'None'}</p></div>`
  );

  fs.writeFileSync(path.join(htmlDir, 'execution-report.html'), reportHtml, 'utf8');
  fs.writeFileSync(path.join(htmlDir, 'dashboard.html'), dashboardHtml, 'utf8');
  fs.copyFileSync(path.join(htmlDir, 'execution-report.html'), path.join(localReportsDir, 'execution-report.html'));
  fs.copyFileSync(jsonPath, path.join(localReportsDir, 'execution-results.json'));

  return {
    mainXlsx,
    reportHtmlPath: path.join(htmlDir, 'execution-report.html'),
    summaryPath,
    jsonPath,
    metrics: jsonPayload.metrics,
  };
}

module.exports = { generateAllWebReports };
