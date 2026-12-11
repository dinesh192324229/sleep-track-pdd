/**
 * SleepTrack Browser Sleep Intelligence Engine (ES Module)
 * Mirrors backend scoring, hypnogram, circadian schedule, correlations,
 * recovery plan, and personalized suggestion generation for serverless Firebase mode.
 */

export function parseTimeToMinutes(hhmm) {
  const [hStr, mStr] = String(hhmm || '00:00').trim().split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    throw new Error(`Invalid time "${hhmm}"`);
  }
  return h * 60 + m;
}

export function formatMinutesToHHMM(totalMinutes) {
  const norm = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(norm / 60)).padStart(2, '0')}:${String(norm % 60).padStart(2, '0')}`;
}

export function computeTimeInBedMinutes(bedtime, waketime) {
  let diff = parseTimeToMinutes(waketime) - parseTimeToMinutes(bedtime);
  if (diff <= 0) diff += 1440;
  return diff;
}

export function bedtimeToMidnightOffset(bedtime) {
  const mins = parseTimeToMinutes(bedtime);
  return mins >= 720 ? mins - 1440 : mins;
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function mean(arr) {
  return arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : 0;
}

function stdDev(arr) {
  if (arr.length < 2) return 0;
  const avg = mean(arr);
  return Math.sqrt(arr.reduce((s, x) => s + (x - avg) ** 2, 0) / arr.length);
}

export function estimateSleepArchitecture(log) {
  const actualHours = log.actual_sleep_mins / 60;
  let deep = 19;
  let rem = 22;

  if (actualHours < 6) {
    rem -= (6 - actualHours) * 2.5;
    deep -= (6 - actualHours) * 1.0;
  } else if (actualHours >= 7 && actualHours <= 9) {
    deep += 1.5;
    rem += 1.5;
  }

  if (log.factor_exercise) deep += 2.5;
  if (log.factor_wind_down) deep += 1.0;
  if (log.factor_alcohol) { rem -= 4.5; deep -= 1.5; }
  if (log.factor_caffeine_late) deep -= 2.5;
  if (log.factor_screen_before_bed) rem -= 1.8;
  if (log.factor_high_stress) { deep -= 2.0; rem -= 1.5; }
  if (log.room_temp === 'warm') deep -= 2.0;
  if (log.room_temp === 'cool') deep += 1.2;
  if (log.awakenings_count > 1) {
    deep -= Math.min(4, (log.awakenings_count - 1) * 1.5);
    rem -= Math.min(3, (log.awakenings_count - 1) * 1.0);
  }

  deep = clamp(Math.round(deep * 10) / 10, 8, 30);
  rem = clamp(Math.round(rem * 10) / 10, 10, 32);
  const light = Math.round((100 - deep - rem) * 10) / 10;
  return { deep_pct: deep, rem_pct: rem, light_pct: light };
}

export function analyzeSleepEntry(input, userGoals = {}) {
  const targetDuration = Number(userGoals.target_duration_mins) || 480;
  const targetBedtime = userGoals.target_bedtime || '23:00';

  const timeInBedMins = computeTimeInBedMinutes(input.bedtime, input.waketime);
  const latencyMins = clamp(Math.round(Number(input.latency_mins) || 0), 0, 240);
  const awakeningsCount = clamp(Math.round(Number(input.awakenings_count) || 0), 0, 20);
  const awakeMins = clamp(Math.round(Number(input.awake_mins) || 0), 0, 240);
  const restfulness = clamp(Math.round(Number(input.restfulness) || 3), 1, 5);

  const nonSleepMins = Math.min(timeInBedMins - 15, latencyMins + awakeMins);
  const actualSleepMins = Math.max(15, timeInBedMins - Math.max(0, nonSleepMins));
  const sleepEfficiency = Math.round((actualSleepMins / timeInBedMins) * 1000) / 10;

  const durationRatio = actualSleepMins / targetDuration;
  let durationScore;
  if (durationRatio >= 0.95 && durationRatio <= 1.12) durationScore = 40;
  else if (durationRatio < 0.95) durationScore = clamp(40 * Math.pow(durationRatio / 0.95, 1.35), 4, 40);
  else durationScore = clamp(40 - (durationRatio - 1.12) * 30, 25, 40);

  const efficiencyScore = clamp(((sleepEfficiency - 60) / 33) * 25, 0, 25);
  const restfulnessScore = ((restfulness - 1) / 4) * 16 + 4;

  let continuityScore = 15;
  if (latencyMins > 30) continuityScore -= Math.min(5, (latencyMins - 30) / 10);
  if (awakeningsCount > 1) continuityScore -= Math.min(5, (awakeningsCount - 1) * 1.8);
  const bedDrift = Math.abs(bedtimeToMidnightOffset(input.bedtime) - bedtimeToMidnightOffset(targetBedtime));
  if (bedDrift > 45) continuityScore -= Math.min(5, (bedDrift - 45) / 25);
  continuityScore = clamp(continuityScore, 0, 15);

  const sleepScore = clamp(Math.round(durationScore + efficiencyScore + restfulnessScore + continuityScore), 10, 100);

  const normalized = {
    sleep_date: input.sleep_date,
    bedtime: formatMinutesToHHMM(parseTimeToMinutes(input.bedtime)),
    waketime: formatMinutesToHHMM(parseTimeToMinutes(input.waketime)),
    latency_mins: latencyMins,
    awakenings_count: awakeningsCount,
    awake_mins: awakeMins,
    time_in_bed_mins: timeInBedMins,
    actual_sleep_mins: actualSleepMins,
    sleep_efficiency: sleepEfficiency,
    restfulness,
    mood: input.mood || 'okay',
    sleep_score: sleepScore,
    factor_caffeine_late: input.factor_caffeine_late ? 1 : 0,
    factor_screen_before_bed: input.factor_screen_before_bed ? 1 : 0,
    factor_exercise: input.factor_exercise ? 1 : 0,
    factor_late_meal: input.factor_late_meal ? 1 : 0,
    factor_alcohol: input.factor_alcohol ? 1 : 0,
    factor_high_stress: input.factor_high_stress ? 1 : 0,
    factor_wind_down: input.factor_wind_down ? 1 : 0,
    room_temp: ['cool', 'comfortable', 'warm'].includes(input.room_temp) ? input.room_temp : 'comfortable',
    noise_level: ['quiet', 'moderate', 'noisy'].includes(input.noise_level) ? input.noise_level : 'quiet',
    notes: String(input.notes || '').slice(0, 1000),
  };

  return { ...normalized, ...estimateSleepArchitecture(normalized) };
}

export function computeSleepCycles(targetWakeTime = '07:00', latencyMins = 15) {
  const wakeMins = parseTimeToMinutes(targetWakeTime);
  return [6, 5, 4].map((count) => {
    const sleepDuration = count * 90;
    const fallAsleepMins = wakeMins - sleepDuration;
    const getInBedMins = fallAsleepMins - latencyMins;
    return {
      cycles: count,
      sleepHours: sleepDuration / 60,
      sleepMins: sleepDuration,
      recommendedBedtime: formatMinutesToHHMM(getInBedMins),
      fallAsleepBy: formatMinutesToHHMM(fallAsleepMins),
      label: count === 5 ? 'Optimal (5 cycles)' : count === 6 ? 'Extended Recovery (6 cycles)' : 'Minimum Viable (4 cycles)',
    };
  });
}

export function computeDashboardMetrics(logs, userGoals = {}) {
  const targetDuration = Number(userGoals.target_duration_mins) || 480;
  const targetWake = userGoals.target_waketime || '07:00';
  const targetBed = userGoals.target_bedtime || '23:00';

  if (!logs || logs.length === 0) {
    return {
      totalLogs: 0, latestLog: null, avgScore: 0, avgDurationMins: 0, avgEfficiency: 0,
      avgLatencyMins: 0, avgRestfulness: 0, consistencyPct: 0, bedtimeStdDevMins: 0,
      waketimeStdDevMins: 0, sleepDebt7dMins: 0, socialJetlagMins: 0,
      avgBedtime: targetBed, avgWaketime: targetWake,
      architectureAvg: { deep_pct: 0, rem_pct: 0, light_pct: 0 },
      scoreTrendDelta: 0, cycleWindows: computeSleepCycles(targetWake, 15),
    };
  }

  const recent7 = logs.slice(0, 7);
  const prev7 = logs.slice(7, 14);
  const avgScore = Math.round(mean(recent7.map((l) => l.sleep_score)));
  const prevAvgScore = prev7.length ? mean(prev7.map((l) => l.sleep_score)) : avgScore;
  const scoreTrendDelta = Math.round((avgScore - prevAvgScore) * 10) / 10;

  const avgDurationMins = Math.round(mean(recent7.map((l) => l.actual_sleep_mins)));
  const avgEfficiency = Math.round(mean(recent7.map((l) => l.sleep_efficiency)) * 10) / 10;
  const avgLatencyMins = Math.round(mean(recent7.map((l) => l.latency_mins)));
  const avgRestfulness = Math.round(mean(recent7.map((l) => l.restfulness)) * 10) / 10;

  const bedOffsets = recent7.map((l) => bedtimeToMidnightOffset(l.bedtime));
  const wakeOffsets = recent7.map((l) => parseTimeToMinutes(l.waketime));
  const bedtimeStdDevMins = Math.round(stdDev(bedOffsets));
  const waketimeStdDevMins = Math.round(stdDev(wakeOffsets));
  const consistencyPct = clamp(Math.round(100 - Math.max(0, (bedtimeStdDevMins + waketimeStdDevMins) / 2 - 10) * 1.1), 20, 100);
  const sleepDebt7dMins = Math.max(0, Math.round(recent7.reduce((d, l) => d + (targetDuration - l.actual_sleep_mins), 0)));

  const weekdayMids = [];
  const weekendMids = [];
  for (const log of logs.slice(0, 21)) {
    const day = new Date(`${log.sleep_date}T12:00:00Z`).getUTCDay();
    const midpoint = bedtimeToMidnightOffset(log.bedtime) + log.time_in_bed_mins / 2;
    if (day === 5 || day === 6) weekendMids.push(midpoint);
    else weekdayMids.push(midpoint);
  }
  const socialJetlagMins = weekdayMids.length && weekendMids.length ? Math.round(Math.abs(mean(weekendMids) - mean(weekdayMids))) : 0;

  return {
    totalLogs: logs.length,
    latestLog: logs[0],
    avgScore,
    avgDurationMins,
    avgEfficiency,
    avgLatencyMins,
    avgRestfulness,
    consistencyPct,
    bedtimeStdDevMins,
    waketimeStdDevMins,
    sleepDebt7dMins,
    socialJetlagMins,
    avgBedtime: formatMinutesToHHMM(mean(bedOffsets)),
    avgWaketime: formatMinutesToHHMM(mean(wakeOffsets)),
    architectureAvg: {
      deep_pct: Math.round(mean(recent7.map((l) => l.deep_pct)) * 10) / 10,
      rem_pct: Math.round(mean(recent7.map((l) => l.rem_pct)) * 10) / 10,
      light_pct: Math.round(mean(recent7.map((l) => l.light_pct)) * 10) / 10,
    },
    scoreTrendDelta,
    cycleWindows: computeSleepCycles(targetWake, Math.max(10, avgLatencyMins)),
  };
}

export function computeFactorCorrelations(logs) {
  if (!logs || logs.length < 3) return [];
  const factors = [
    { key: 'factor_caffeine_late', label: 'Late Caffeine (after 2 PM)' },
    { key: 'factor_screen_before_bed', label: 'Screens Within 1h of Bed' },
    { key: 'factor_exercise', label: 'Daytime Exercise' },
    { key: 'factor_late_meal', label: 'Late Heavy Meal' },
    { key: 'factor_alcohol', label: 'Evening Alcohol' },
    { key: 'factor_high_stress', label: 'High Evening Stress' },
    { key: 'factor_wind_down', label: 'Wind-Down Routine' },
  ];

  const results = [];
  for (const f of factors) {
    const withF = logs.filter((l) => l[f.key] === 1);
    const withoutF = logs.filter((l) => l[f.key] === 0);
    if (withF.length >= 1 && withoutF.length >= 1) {
      results.push({
        key: f.key,
        label: f.label,
        occurrences: withF.length,
        totalLogs: logs.length,
        scoreDelta: Math.round((mean(withF.map((l) => l.sleep_score)) - mean(withoutF.map((l) => l.sleep_score))) * 10) / 10,
        durationDeltaMins: Math.round(mean(withF.map((l) => l.actual_sleep_mins)) - mean(withoutF.map((l) => l.actual_sleep_mins))),
        latencyDeltaMins: Math.round(mean(withF.map((l) => l.latency_mins)) - mean(withoutF.map((l) => l.latency_mins))),
      });
    }
  }
  const coolLogs = logs.filter((l) => l.room_temp === 'cool');
  const warmLogs = logs.filter((l) => l.room_temp === 'warm');
  if (coolLogs.length >= 1 && warmLogs.length >= 1) {
    results.push({
      key: 'room_temp_cool',
      label: 'Cool Bedroom vs Warm',
      occurrences: coolLogs.length,
      totalLogs: logs.length,
      scoreDelta: Math.round((mean(coolLogs.map((l) => l.sleep_score)) - mean(warmLogs.map((l) => l.sleep_score))) * 10) / 10,
      durationDeltaMins: Math.round(mean(coolLogs.map((l) => l.actual_sleep_mins)) - mean(warmLogs.map((l) => l.actual_sleep_mins))),
      latencyDeltaMins: Math.round(mean(coolLogs.map((l) => l.latency_mins)) - mean(warmLogs.map((l) => l.latency_mins))),
    });
  }
  return results.sort((a, b) => Math.abs(b.scoreDelta) - Math.abs(a.scoreDelta));
}

export function generateNightHypnogram(log) {
  if (!log) return [];
  const totalMins = Math.max(60, Number(log.time_in_bed_mins) || 480);
  const latency = Math.min(totalMins - 30, Math.max(0, Number(log.latency_mins) || 12));
  const bedStartMins = parseTimeToMinutes(log.bedtime);
  const segments = [];
  let cursor = 0;

  const pushSeg = (stage, durationMins) => {
    if (durationMins <= 0) return;
    segments.push({
      stage, startOffset: cursor, endOffset: cursor + durationMins,
      durationMins: Math.round(durationMins),
      startTime: formatMinutesToHHMM(bedStartMins + cursor),
      endTime: formatMinutesToHHMM(bedStartMins + cursor + durationMins),
    });
    cursor += durationMins;
  };

  if (latency > 0) pushSeg('Awake', latency);
  const sleepMins = totalMins - latency;
  const numCycles = Math.max(1, Math.round(sleepMins / 90));
  const cycleDur = sleepMins / numCycles;
  const awakings = Math.max(0, Number(log.awakenings_count) || 0);
  const awakePerEvent = awakings > 0 ? Math.max(4, Math.round((Number(log.awake_mins) || 10) / awakings)) : 0;

  for (let c = 0; c < numCycles; c++) {
    const progress = numCycles === 1 ? 0.5 : c / (numCycles - 1);
    const deepShare = clamp((log.deep_pct / 100) * (1.45 - progress * 0.95), 0.04, 0.42);
    const remShare = clamp((log.rem_pct / 100) * (0.55 + progress * 0.95), 0.08, 0.42);
    const lightShare = Math.max(0.2, 1 - deepShare - remShare);
    const awakeInCycle = c > 0 && c <= awakings ? Math.min(awakePerEvent, cycleDur * 0.25) : 0;
    const netCycle = cycleDur - awakeInCycle;

    const l1 = Math.round(netCycle * lightShare * 0.55);
    const deep = Math.round(netCycle * deepShare);
    const l2 = Math.round(netCycle * lightShare * 0.45);
    const rem = Math.max(5, Math.round(netCycle - l1 - deep - l2));
    pushSeg('Light', l1);
    pushSeg('Deep', deep);
    pushSeg('Light', l2);
    pushSeg('REM', rem);
    if (awakeInCycle > 0) pushSeg('Awake', awakeInCycle);
  }
  return segments;
}

export function computeCircadianSchedule(userGoals = {}) {
  const wakeMins = parseTimeToMinutes(userGoals.target_waketime || '07:00');
  const bedMins = parseTimeToMinutes(userGoals.target_bedtime || '23:00');
  const caffeineCutoff = userGoals.caffeine_cutoff || '14:00';
  return [
    { id: 'sunlight', label: 'Morning Sunlight', time: formatMinutesToHHMM(wakeMins + 20), minutes: (wakeMins + 20) % 1440, color: '#fbbf24' },
    { id: 'peak_focus', label: 'Cognitive Peak', time: formatMinutesToHHMM(wakeMins + 180), minutes: (wakeMins + 180) % 1440, color: '#38bdf8' },
    { id: 'caffeine_cutoff', label: 'Caffeine Cutoff', time: caffeineCutoff, minutes: parseTimeToMinutes(caffeineCutoff), color: '#fb7185' },
    { id: 'last_meal', label: 'Last Heavy Meal', time: formatMinutesToHHMM(bedMins - 165), minutes: ((bedMins - 165) % 1440 + 1440) % 1440, color: '#f59e0b' },
    { id: 'wind_down', label: 'Digital Sunset', time: formatMinutesToHHMM(bedMins - 45), minutes: ((bedMins - 45) % 1440 + 1440) % 1440, color: '#a78bfa' },
    { id: 'bedtime', label: 'Target Lights Out', time: formatMinutesToHHMM(bedMins), minutes: bedMins, color: '#818cf8' },
    { id: 'waketime', label: 'Target Wake', time: formatMinutesToHHMM(wakeMins), minutes: wakeMins, color: '#2dd4bf' },
  ];
}

export function computeRecoveryPlan(logs = [], metrics = {}, userGoals = {}) {
  const debtMins = metrics.sleepDebt7dMins || 0;
  const targetBed = parseTimeToMinutes(userGoals.target_bedtime || '23:00');
  const daysNeeded = debtMins <= 30 ? 0 : Math.min(5, Math.ceil(debtMins / 40));
  const extraPerNight = daysNeeded > 0 ? Math.min(45, Math.round(debtMins / daysNeeded)) : 0;

  const schedule = [];
  for (let i = 0; i < daysNeeded; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    schedule.push({
      dayLabel: i === 0 ? 'Tonight' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short' }),
      recommendedBedtime: formatMinutesToHHMM(targetBed - extraPerNight),
      extraMins: extraPerNight,
    });
  }

  const sortedDates = [...new Set(logs.map((l) => l.sleep_date))].sort().reverse();
  let streak = 0;
  if (sortedDates.length) {
    let prev = new Date(`${sortedDates[0]}T12:00:00Z`);
    streak = 1;
    for (let i = 1; i < sortedDates.length; i++) {
      const cur = new Date(`${sortedDates[i]}T12:00:00Z`);
      if (Math.round((prev - cur) / 86400000) === 1) { streak += 1; prev = cur; }
      else break;
    }
  }

  const highScores = logs.filter((l) => l.sleep_score >= 85).length;
  const screenFreeNights = logs.filter((l) => l.factor_screen_before_bed === 0).length;
  return {
    debtMins, extraPerNight, daysNeeded, schedule, streak,
    badges: [
      { id: 'streak_7', name: '7-Night Tracker', icon: '🔥', unlocked: streak >= 7, detail: `${streak} day streak` },
      { id: 'score_85', name: '85+ Score Club', icon: '★', unlocked: highScores >= 3, detail: `${highScores} elite nights` },
      { id: 'circadian', name: 'Circadian Anchor', icon: '⏱', unlocked: (metrics.consistencyPct || 0) >= 80, detail: `${metrics.consistencyPct || 0}% consistency` },
      { id: 'digital_detox', name: 'Digital Sunset', icon: '🌙', unlocked: screenFreeNights >= 5, detail: `${screenFreeNights} screen-free nights` },
    ],
  };
}

export function generateSuggestions({ logs = [], metrics, correlations = [], userGoals = {}, stateMap = {} }) {
  const suggestions = [];
  const targetDuration = Number(userGoals.target_duration_mins) || 480;
  const targetBedtime = userGoals.target_bedtime || '23:00';
  const targetWaketime = userGoals.target_waketime || '07:00';
  const caffeineCutoff = userGoals.caffeine_cutoff || '14:00';

  if (!logs || logs.length === 0) {
    return [{
      key: 'start_logging_baseline',
      title: 'Log 3 Nights to Unlock Personal Correlations',
      category: 'Habits', priority: 'high', impactEstimate: 'Personalized Insights',
      reason: 'Your suggestion engine learns how caffeine, screens, and exercise affect your score once you record 3+ nights.',
      actions: ['Click "+ Log Sleep" each morning or tap "Seed Sample Data" in History to explore right away.'],
      routineSuggestion: { title: 'Log morning sleep quality & tags', category: 'schedule', minutes_before_bed: 0 },
      status: stateMap.start_logging_baseline || 'active',
    }];
  }

  const recent7 = logs.slice(0, 7);
  if (metrics.avgDurationMins < targetDuration - 35 || metrics.sleepDebt7dMins >= 180) {
    const shiftBedtime = formatMinutesToHHMM(bedtimeToMidnightOffset(metrics.avgBedtime) - 30);
    suggestions.push({
      key: 'reduce_sleep_debt',
      title: 'Gradually Advance Bedtime to Clear Sleep Debt',
      category: 'Recovery', priority: 'high', impactEstimate: '+10 to +16 Sleep Score',
      reason: `You averaged ${(metrics.avgDurationMins / 60).toFixed(1)}h over 7 nights vs your ${(targetDuration / 60).toFixed(1)}h goal (${(metrics.sleepDebt7dMins / 60).toFixed(1)}h debt).`,
      actions: [`Shift lights-out earlier in 15-minute steps toward ${shiftBedtime}.`, 'Keep weekend wake times within 60 minutes of weekdays.'],
      routineSuggestion: { title: `Wind-down alarm at ${shiftBedtime}`, category: 'schedule', minutes_before_bed: 30 },
      status: stateMap.reduce_sleep_debt || 'active',
    });
  }

  if (metrics.consistencyPct < 75 || metrics.bedtimeStdDevMins > 40) {
    suggestions.push({
      key: 'stabilize_circadian_anchor',
      title: 'Anchor Your Morning Wake Time Within ±30 Minutes',
      category: 'Schedule', priority: metrics.consistencyPct < 65 ? 'high' : 'medium', impactEstimate: '+8 to +12% Consistency',
      reason: `Bedtime varies by ±${metrics.bedtimeStdDevMins} min (consistency score: ${metrics.consistencyPct}%).`,
      actions: [`Anchor wake time near ${targetWaketime} daily.`, 'Get 10–15 min morning sunlight within 30 min of waking.'],
      routineSuggestion: { title: '10 min morning sunlight exposure', category: 'light', minutes_before_bed: 60 },
      status: stateMap.stabilize_circadian_anchor || 'active',
    });
  }

  if (metrics.avgLatencyMins >= 25) {
    suggestions.push({
      key: 'lower_sleep_latency',
      title: 'Add a 10-Minute Cognitive Offload & 4-7-8 Breathing',
      category: 'Mindfulness', priority: metrics.avgLatencyMins >= 35 ? 'high' : 'medium', impactEstimate: `-${Math.round(metrics.avgLatencyMins * 0.4)} min latency`,
      reason: `Average sleep onset latency is ${metrics.avgLatencyMins} minutes (optimal is 10–20 min).`,
      actions: ['Write tomorrow’s top 3 tasks 45 min before bed.', 'Use the 4-7-8 Guided Breathing orb in Coach & Simulator.'],
      routineSuggestion: { title: 'Brain-dump tasks + 4-7-8 breathing', category: 'mindfulness', minutes_before_bed: 20 },
      status: stateMap.lower_sleep_latency || 'active',
    });
  }

  const screenNights = recent7.filter((l) => l.factor_screen_before_bed === 1).length;
  if (screenNights >= 3) {
    suggestions.push({
      key: 'digital_sunset_curfew',
      title: 'Enforce a 45-Minute Digital Sunset Before Bed',
      category: 'Habits', priority: screenNights >= 4 ? 'high' : 'medium', impactEstimate: '+6 to +11 Sleep Score',
      reason: `Bright screens were used within 1h of bed on ${screenNights} of the last 7 nights.`,
      actions: ['Charge phone outside arm’s reach 45m before bed.', 'Switch to audio soundscapes or paper reading.'],
      routineSuggestion: { title: 'Dock phone & enable Do Not Disturb', category: 'light', minutes_before_bed: 45 },
      status: stateMap.digital_sunset_curfew || 'active',
    });
  }

  const caffeineNights = recent7.filter((l) => l.factor_caffeine_late === 1).length;
  if (caffeineNights >= 2) {
    suggestions.push({
      key: 'caffeine_cutoff_rule',
      title: `Move Last Caffeine Before ${caffeineCutoff}`,
      category: 'Habits', priority: caffeineNights >= 3 ? 'high' : 'medium', impactEstimate: '+15 to +25 min Deep Sleep',
      reason: `Late caffeine was logged on ${caffeineNights} recent nights.`,
      actions: [`Set a hard caffeine cutoff at ${caffeineCutoff}.`, 'Swap afternoon coffee for herbal tea or sparkling water.'],
      routineSuggestion: { title: `Herbal tea only after ${caffeineCutoff}`, category: 'caffeine', minutes_before_bed: 480 },
      status: stateMap.caffeine_cutoff_rule || 'active',
    });
  }

  const warmNights = recent7.filter((l) => l.room_temp === 'warm').length;
  if (warmNights >= 2 || metrics.avgEfficiency < 86) {
    suggestions.push({
      key: 'cool_dark_sanctuary',
      title: 'Cool Your Bedroom to 17–19°C (63–67°F)',
      category: 'Environment', priority: warmNights >= 3 ? 'high' : 'medium', impactEstimate: '+4% Sleep Efficiency',
      reason: warmNights >= 2 ? `Warm bedroom reported on ${warmNights} recent nights.` : `Average sleep efficiency is ${metrics.avgEfficiency}%.`,
      actions: ['Cool room 30m before sleep.', 'Take a warm shower 60–90m prior to trigger core temperature drop.'],
      routineSuggestion: { title: 'Set bedroom cool (18°C) & dim lights', category: 'environment', minutes_before_bed: 30 },
      status: stateMap.cool_dark_sanctuary || 'active',
    });
  }

  if (suggestions.length < 3 || metrics.avgScore >= 82) {
    suggestions.push({
      key: 'optimize_sleep_cycles',
      title: 'Align Lights-Out With Your 90-Minute Cycle Window',
      category: 'Schedule', priority: 'low', impactEstimate: 'Refreshed Morning Wake',
      reason: `Targeting ${metrics.cycleWindows[1]?.recommendedBedtime || targetBedtime} completes 5 full 90-minute cycles by ${targetWaketime}.`,
      actions: [`Aim to be in bed by ${metrics.cycleWindows[1]?.recommendedBedtime || targetBedtime}.`],
      status: stateMap.optimize_sleep_cycles || 'active',
    });
  }

  const rank = { high: 0, medium: 1, low: 2 };
  return suggestions.sort((a, b) => rank[a.priority] - rank[b.priority]);
}
