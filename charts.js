/**
 * SleepTrack Flagship Interactive SVG Charting Suite
 */

function formatMins(mins) {
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function timeToOffsetFrom20(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  let total = h * 60 + m;
  if (total < 720) total += 1440;
  return total - 1200;
}

function attachTooltip(container, getHtml) {
  let tip = container.querySelector('.chart-tooltip');
  if (!tip) {
    tip = document.createElement('div');
    tip.className = 'chart-tooltip hidden';
    container.appendChild(tip);
  }

  container.querySelectorAll('[data-tip-idx]').forEach((el) => {
    el.addEventListener('mouseenter', (e) => {
      const idx = Number(el.getAttribute('data-tip-idx'));
      tip.innerHTML = getHtml(idx);
      tip.classList.remove('hidden');
      const rect = container.getBoundingClientRect();
      const left = Math.min(rect.width - 190, Math.max(8, e.clientX - rect.left + 12));
      const top = Math.max(8, e.clientY - rect.top - 52);
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
    });
    el.addEventListener('mouseleave', () => {
      tip.classList.add('hidden');
    });
  });
}

/**
 * 3-Ring Concentric Readiness Gauge (Score, Efficiency, Consistency)
 */
export function renderScoreGauge(container, score = 0, efficiency = 0, consistency = 0) {
  const rings = [
    { r: 46, val: Math.max(0, Math.min(100, Number(score) || 0)), color: '#2dd4bf', w: 8 },
    { r: 35, val: Math.max(0, Math.min(100, Number(efficiency) || 0)), color: '#818cf8', w: 7 },
    { r: 25, val: Math.max(0, Math.min(100, Number(consistency) || 0)), color: '#fbbf24', w: 6 },
  ];

  const arcs = rings
    .map((ring) => {
      const circ = 2 * Math.PI * ring.r;
      const offset = circ - (ring.val / 100) * circ;
      return `
        <circle cx="56" cy="56" r="${ring.r}" fill="none" stroke="rgba(148,163,184,0.12)" stroke-width="${ring.w}" />
        <circle cx="56" cy="56" r="${ring.r}" fill="none" stroke="${ring.color}" stroke-width="${ring.w}"
          stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"
          transform="rotate(-90 56 56)" />
      `;
    })
    .join('');

  container.innerHTML = `
    <svg viewBox="0 0 112 112" width="112" height="112" aria-label="Readiness rings">
      ${arcs}
      <text x="56" y="61" text-anchor="middle" fill="#f8fafc" font-size="16" font-weight="800">${Math.round(score)}</text>
    </svg>
  `;
}

/**
 * Clinical-style Stepped Ultradian Hypnogram SVG
 */
export function renderHypnogramChart(container, segments = [], log = null) {
  if (!segments || !segments.length) {
    container.innerHTML = '<div class="muted-text" style="padding:48px 0;text-align:center;">Log a night of sleep to visualize your ultradian sleep stages.</div>';
    return;
  }

  const W = 640;
  const H = 225;
  const pad = { top: 20, right: 16, bottom: 32, left: 54 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const stageRows = {
    Awake: { y: pad.top + plotH * 0.08, color: '#fb7185' },
    REM: { y: pad.top + plotH * 0.34, color: '#a78bfa' },
    Light: { y: pad.top + plotH * 0.62, color: '#38bdf8' },
    Deep: { y: pad.top + plotH * 0.90, color: '#2dd4bf' },
  };

  const totalDur = segments[segments.length - 1].endOffset || 1;
  const xOf = (offset) => pad.left + (offset / totalDur) * plotW;

  const gridLines = Object.entries(stageRows)
    .map(([name, cfg]) => `
      <line x1="${pad.left}" y1="${cfg.y}" x2="${W - pad.right}" y2="${cfg.y}" stroke="rgba(148,163,184,0.1)" stroke-dasharray="3 4" />
      <text x="${pad.left - 8}" y="${cfg.y + 4}" text-anchor="end" fill="${cfg.color}" font-size="10.5" font-weight="600">${name}</text>
    `)
    .join('');

  // Stepped polyline path + vertical stage blocks
  let pathD = '';
  const blocks = segments.map((seg, i) => {
    const x1 = xOf(seg.startOffset);
    const x2 = xOf(seg.endOffset);
    const w = Math.max(2, x2 - x1);
    const row = stageRows[seg.stage] || stageRows.Light;
    pathD += i === 0 ? `M ${x1} ${row.y} L ${x2} ${row.y}` : ` L ${x1} ${row.y} L ${x2} ${row.y}`;
    return `
      <rect x="${x1}" y="${row.y - 8}" width="${w}" height="16" rx="3" fill="${row.color}" opacity="0.28" data-tip-idx="${i}" style="cursor:pointer" />
      <line x1="${x1}" y1="${row.y}" x2="${x2}" y2="${row.y}" stroke="${row.color}" stroke-width="3" stroke-linecap="round" data-tip-idx="${i}" style="cursor:pointer" />
    `;
  }).join('');

  const timeTicks = [0, 0.25, 0.5, 0.75, 1].map((frac) => {
    const idx = Math.min(segments.length - 1, Math.floor(frac * (segments.length - 1)));
    const label = frac === 1 ? segments[segments.length - 1].endTime : segments[idx].startTime;
    const x = pad.left + frac * plotW;
    return `<text x="${x}" y="${H - 8}" text-anchor="middle" fill="#94a3b8" font-size="10">${label}</text>`;
  }).join('');

  container.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" width="100%" height="225">
      ${gridLines}
      <path d="${pathD}" fill="none" stroke="rgba(148,163,184,0.35)" stroke-width="1.5" />
      ${blocks}
      ${timeTicks}
    </svg>
    <div class="stage-legend">
      <span><span class="legend-dot" style="background:#2dd4bf"></span>Deep ${log?.deep_pct ?? '--'}%</span>
      <span><span class="legend-dot" style="background:#a78bfa"></span>REM ${log?.rem_pct ?? '--'}%</span>
      <span><span class="legend-dot" style="background:#38bdf8"></span>Light ${log?.light_pct ?? '--'}%</span>
      <span><span class="legend-dot" style="background:#fb7185"></span>Awake / Latency</span>
    </div>
  `;

  attachTooltip(container, (idx) => {
    const seg = segments[idx];
    return `
      <strong>${escapeHtml(seg.stage)} Sleep</strong><br/>
      ${seg.startTime} → ${seg.endTime} (${seg.durationMins} min)
    `;
  });
}

/**
 * 24-Hour Circadian Rhythm Dial SVG
 */
export function renderCircadianDial(container, schedule = [], targetBed = '23:00', targetWake = '07:00') {
  const cx = 110;
  const cy = 110;
  const r = 82;

  const toRad = (mins) => ((mins / 1440) * 2 * Math.PI) - Math.PI / 2;
  const pt = (mins, rad = r) => ({
    x: cx + rad * Math.cos(toRad(mins)),
    y: cy + rad * Math.sin(toRad(mins)),
  });

  const parseM = (hhmm) => {
    const [h, m] = (hhmm || '00:00').split(':').map(Number);
    return h * 60 + m;
  };

  const bedM = parseM(targetBed);
  const wakeM = parseM(targetWake);
  const pStart = pt(bedM);
  const pEnd = pt(wakeM);
  const span = (wakeM - bedM + 1440) % 1440;
  const largeArc = span > 720 ? 1 : 0;

  const sleepArc = `M ${pStart.x} ${pStart.y} A ${r} ${r} 0 ${largeArc} 1 ${pEnd.x} ${pEnd.y}`;

  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const nowPt = pt(nowMins, r - 12);

  const dots = schedule.map((item) => {
    const p = pt(item.minutes);
    return `<circle cx="${p.x}" cy="${p.y}" r="5" fill="${item.color}" stroke="#050814" stroke-width="1.5" />`;
  }).join('');

  const legendHtml = schedule
    .map(
      (item) => `
      <div class="dial-item">
        <div class="dial-item-left">
          <span class="dial-dot" style="background:${item.color}"></span>
          <span>${escapeHtml(item.label)}</span>
        </div>
        <strong>${item.time}</strong>
      </div>
    `
    )
    .join('');

  container.innerHTML = `
    <svg viewBox="0 0 220 220" width="215" height="215" style="flex-shrink:0">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="rgba(148,163,184,0.14)" stroke-width="14" />
      <path d="${sleepArc}" fill="none" stroke="rgba(129,140,248,0.55)" stroke-width="14" stroke-linecap="round" />
      <text x="${cx}" y="18" text-anchor="middle" fill="#64748b" font-size="10">00:00</text>
      <text x="206" y="${cy + 3}" text-anchor="end" fill="#64748b" font-size="10">06</text>
      <text x="${cx}" y="210" text-anchor="middle" fill="#64748b" font-size="10">12:00</text>
      <text x="14" y="${cy + 3}" text-anchor="start" fill="#64748b" font-size="10">18</text>
      <line x1="${cx}" y1="${cy}" x2="${nowPt.x}" y2="${nowPt.y}" stroke="#2dd4bf" stroke-width="2" stroke-linecap="round" />
      <circle cx="${cx}" cy="${cy}" r="4" fill="#2dd4bf" />
      <text x="${cx}" y="${cy + 22}" text-anchor="middle" fill="#f8fafc" font-size="11" font-weight="700">Now ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}</text>
      ${dots}
    </svg>
    <div class="dial-legend">${legendHtml}</div>
  `;
}

export function renderTrendChart(container, logs, targetDurationMins = 480, days = 7) {
  const slice = [...logs].slice(0, days).reverse();
  if (!slice.length) {
    container.innerHTML = '<div class="muted-text" style="padding:40px 0;text-align:center;">Log your first night of sleep to visualize trends.</div>';
    return;
  }

  const W = 680;
  const H = 235;
  const pad = { top: 20, right: 38, bottom: 32, left: 42 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const maxHours = Math.max(10, Math.ceil(Math.max(...slice.map((l) => l.actual_sleep_mins)) / 60));
  const yHours = (mins) => pad.top + plotH - (mins / (maxHours * 60)) * plotH;
  const yScore = (score) => pad.top + plotH - (score / 100) * plotH;

  const step = plotW / slice.length;
  const barW = Math.max(10, Math.min(32, step * 0.52));

  const gridLines = [2, 4, 6, 8, 10].filter((h) => h <= maxHours).map((h) => {
    const y = yHours(h * 60);
    return `
      <line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="rgba(148,163,184,0.1)" />
      <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" fill="#64748b" font-size="10">${h}h</text>
    `;
  }).join('');

  const targetY = yHours(targetDurationMins);
  const targetLine = `
    <line x1="${pad.left}" y1="${targetY}" x2="${W - pad.right}" y2="${targetY}" stroke="#2dd4bf" stroke-dasharray="5 4" stroke-width="1.5" opacity="0.85" />
    <text x="${W - pad.right + 4}" y="${targetY + 3}" fill="#2dd4bf" font-size="10">Goal</text>
  `;

  const bars = slice.map((l, i) => {
    const x = pad.left + i * step + (step - barW) / 2;
    const y = yHours(l.actual_sleep_mins);
    const barH = Math.max(4, pad.top + plotH - y);
    const fill = l.sleep_score >= 80 ? 'rgba(45,212,191,0.58)' : l.sleep_score >= 65 ? 'rgba(129,140,248,0.58)' : 'rgba(251,113,133,0.58)';
    const label = l.sleep_date.slice(5);
    const showLabel = slice.length <= 14 || i % 2 === 0;
    return `
      <g data-tip-idx="${i}" style="cursor:pointer">
        <rect x="${x}" y="${y}" width="${barW}" height="${barH}" rx="5" fill="${fill}" />
        ${showLabel ? `<text x="${x + barW / 2}" y="${H - 10}" text-anchor="middle" fill="#94a3b8" font-size="10">${label}</text>` : ''}
      </g>
    `;
  }).join('');

  const linePoints = slice.map((l, i) => {
    const cx = pad.left + i * step + step / 2;
    const cy = yScore(l.sleep_score);
    return `${cx},${cy}`;
  }).join(' ');

  const dots = slice.map((l, i) => {
    const cx = pad.left + i * step + step / 2;
    const cy = yScore(l.sleep_score);
    return `<circle cx="${cx}" cy="${cy}" r="4.2" fill="#fbbf24" stroke="#050814" stroke-width="1.5" data-tip-idx="${i}" style="cursor:pointer" />`;
  }).join('');

  container.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" width="100%" height="235" preserveAspectRatio="xMidYMid meet">
      ${gridLines}
      ${targetLine}
      ${bars}
      <polyline fill="none" stroke="#fbbf24" stroke-width="2.4" points="${linePoints}" />
      ${dots}
    </svg>
    <div class="stage-legend" style="margin-top:6px;">
      <span><span class="legend-dot" style="background:#818cf8"></span>Sleep Hours (Bars)</span>
      <span><span class="legend-dot" style="background:#fbbf24"></span>Sleep Score (Line)</span>
      <span><span class="legend-dot" style="background:#2dd4bf"></span>Target Goal (${formatMins(targetDurationMins)})</span>
    </div>
  `;

  attachTooltip(container, (idx) => {
    const l = slice[idx];
    return `
      <strong>${escapeHtml(l.sleep_date)}</strong><br/>
      Sleep: ${formatMins(l.actual_sleep_mins)} (${l.bedtime}–${l.waketime})<br/>
      Score: <strong>${l.sleep_score}/100</strong> • Eff: ${l.sleep_efficiency}%
    `;
  });
}

export function renderArchitectureChart(container, logs) {
  const slice = [...logs].slice(0, 10).reverse();
  if (!slice.length) {
    container.innerHTML = '<div class="muted-text" style="padding:40px 0;text-align:center;">No sleep logs available yet.</div>';
    return;
  }

  const W = 540;
  const H = 220;
  const pad = { top: 16, right: 16, bottom: 32, left: 36 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  const step = plotW / slice.length;
  const barW = Math.max(14, Math.min(34, step * 0.56));

  const bars = slice.map((l, i) => {
    const x = pad.left + i * step + (step - barW) / 2;
    const deepH = (l.deep_pct / 100) * plotH;
    const remH = (l.rem_pct / 100) * plotH;
    const lightH = Math.max(0, plotH - deepH - remH);

    const yLight = pad.top;
    const yRem = yLight + lightH;
    const yDeep = yRem + remH;

    return `
      <g data-tip-idx="${i}" style="cursor:pointer">
        <rect x="${x}" y="${yLight}" width="${barW}" height="${lightH}" fill="rgba(56,189,248,0.45)" rx="2" />
        <rect x="${x}" y="${yRem}" width="${barW}" height="${remH}" fill="#a78bfa" />
        <rect x="${x}" y="${yDeep}" width="${barW}" height="${deepH}" fill="#2dd4bf" rx="2" />
        <text x="${x + barW / 2}" y="${H - 10}" text-anchor="middle" fill="#94a3b8" font-size="10">${l.sleep_date.slice(5)}</text>
      </g>
    `;
  }).join('');

  container.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" width="100%" height="220">
      <text x="28" y="${pad.top + 8}" text-anchor="end" fill="#64748b" font-size="10">100%</text>
      <text x="28" y="${pad.top + plotH / 2}" text-anchor="end" fill="#64748b" font-size="10">50%</text>
      <text x="28" y="${pad.top + plotH}" text-anchor="end" fill="#64748b" font-size="10">0%</text>
      ${bars}
    </svg>
    <div class="stage-legend">
      <span><span class="legend-dot" style="background:#2dd4bf"></span>Deep (Restorative)</span>
      <span><span class="legend-dot" style="background:#a78bfa"></span>REM (Memory/Mood)</span>
      <span><span class="legend-dot" style="background:rgba(56,189,248,0.65)"></span>Light Sleep</span>
    </div>
  `;

  attachTooltip(container, (idx) => {
    const l = slice[idx];
    return `<strong>${escapeHtml(l.sleep_date)}</strong><br/>Deep: ${l.deep_pct}% • REM: ${l.rem_pct}% • Light: ${l.light_pct}%`;
  });
}

export function renderConsistencyChart(container, logs, targetBed = '23:00', targetWake = '07:00') {
  const slice = [...logs].slice(0, 10).reverse();
  if (!slice.length) {
    container.innerHTML = '<div class="muted-text" style="padding:40px 0;text-align:center;">No sleep logs available yet.</div>';
    return;
  }

  const W = 540;
  const H = 220;
  const pad = { top: 16, right: 16, bottom: 32, left: 46 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  const maxSpan = 840;
  const yPos = (offset) => pad.top + Math.max(0, Math.min(1, offset / maxSpan)) * plotH;

  const hourMarks = [
    { label: '21:00', off: 60 },
    { label: '00:00', off: 240 },
    { label: '03:00', off: 420 },
    { label: '06:00', off: 600 },
    { label: '09:00', off: 780 },
  ];

  const grid = hourMarks.map((m) => {
    const y = yPos(m.off);
    return `
      <line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="rgba(148,163,184,0.1)" />
      <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" fill="#64748b" font-size="10">${m.label}</text>
    `;
  }).join('');

  const targetBedY = yPos(timeToOffsetFrom20(targetBed));
  const targetWakeY = yPos(timeToOffsetFrom20(targetWake));

  const step = plotW / slice.length;
  const barW = Math.max(12, Math.min(28, step * 0.5));

  const bars = slice.map((l, i) => {
    const x = pad.left + i * step + (step - barW) / 2;
    const y1 = yPos(timeToOffsetFrom20(l.bedtime));
    const y2 = yPos(timeToOffsetFrom20(l.waketime));
    const barH = Math.max(8, y2 - y1);
    return `
      <g data-tip-idx="${i}" style="cursor:pointer">
        <rect x="${x}" y="${y1}" width="${barW}" height="${barH}" rx="6" fill="rgba(129,140,248,0.65)" stroke="#a78bfa" stroke-width="1" />
        <text x="${x + barW / 2}" y="${H - 10}" text-anchor="middle" fill="#94a3b8" font-size="10">${l.sleep_date.slice(5)}</text>
      </g>
    `;
  }).join('');

  container.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" width="100%" height="220">
      ${grid}
      <line x1="${pad.left}" y1="${targetBedY}" x2="${W - pad.right}" y2="${targetBedY}" stroke="#2dd4bf" stroke-dasharray="4 4" opacity="0.7" />
      <line x1="${pad.left}" y1="${targetWakeY}" x2="${W - pad.right}" y2="${targetWakeY}" stroke="#fbbf24" stroke-dasharray="4 4" opacity="0.7" />
      ${bars}
    </svg>
    <div class="stage-legend">
      <span><span class="legend-dot" style="background:#2dd4bf"></span>Target Bedtime (${targetBed})</span>
      <span><span class="legend-dot" style="background:#fbbf24"></span>Target Wake (${targetWake})</span>
    </div>
  `;

  attachTooltip(container, (idx) => {
    const l = slice[idx];
    return `<strong>${escapeHtml(l.sleep_date)}</strong><br/>Bed: ${l.bedtime} → Wake: ${l.waketime}`;
  });
}
