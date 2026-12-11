/**
 * SleepTrack Core Sleep Analyzer
 * Computes sleep duration, efficiency, estimated sleep architecture (Deep/REM/Light),
 * composite Sleep Quality Score (0-100), circadian consistency, sleep debt, and 90-minute cycle windows.
 */

function parseTimeToMinutes(hhmm) {
  if (typeof hhmm !== 'string' || !/^\d{1,2}:\d{2}$/.test(hhmm.trim())) {
    throw new Error(`Invalid time format "${hhmm}". Expected HH:MM.`);
  }
  const [hStr, mStr] = hhmm.trim().split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (h < 0 || h > 23 || m < 0 || m > 59) {
    throw new Error(`Time out of range "${hhmm}".`);
  }
  return h * 60 + m;
}

function formatMinutesToHHMM(totalMinutes) {
  const norm = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Computes time in bed in minutes, accounting for overnight crossing.
 */
function computeTimeInBedMinutes(bedtime, waketime) {
  const bedMins = parseTimeToMinutes(bedtime);
  const wakeMins = parseTimeToMinutes(waketime);
  let diff = wakeMins - bedMins;
  if (diff <= 0) {
    diff += 1440;
  }
  return diff;
}

/**
 * Shifts bedtime to a continuous scale centered around midnight (e.g., 22:30 -> -90, 01:00 -> +60)
 * so standard deviation and averages across midnight work accurately.
 */
function bedtimeToMidnightOffset(bedtime) {
  const mins = parseTimeToMinutes(bedtime);
  return mins >= 720 ? mins - 1440 : mins;
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function mean(arr) {
  if (!arr.length) return 0;
  return arr.reduce((sum, x) => sum + x, 0) / arr.length;
}

function stdDev(arr) {
  if (arr.length < 2) return 0;
  const avg = mean(arr);
  const variance = arr.reduce((sum, x) => sum + (x - avg) ** 2, 0) / arr.length;
  return Math.sqrt(variance);
}

/**
 * Estimates sleep architecture percentages (Deep, REM, Light) based on actual sleep duration,
 * sleep latency, awakenings, and physiological lifestyle factors.
 */
function estimateSleepArchitecture(log) {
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
  if (log.factor_alcohol) {
    rem -= 4.5;
    deep -= 1.5;
  }
  if (log.factor_caffeine_late) deep -= 2.5;
  if (log.factor_screen_before_bed) rem -= 1.8;
  if (log.factor_high_stress) {
    deep -= 2.0;
    rem -= 1.5;
  }
  if (log.room_temp === 'warm') deep -= 2.0;
  if (log.room_temp === 'cool') deep += 1.2;
  if (log.awakenings_count > 1) {
    deep -= Math.min(4, (log.awakenings_count - 1) * 1.5);
    rem -= Math.min(3, (log.awakenings_count - 1) * 1.0);
  }

  deep = clamp(Math.round(deep * 10) / 10, 8, 30);
  rem = clamp(Math.round(rem * 10) / 10, 10, 32);
  const light = Math.round((100 - deep - rem) * 10) / 10;

  return {
    deep_pct: deep,
    rem_pct: rem,
    light_pct: light,
  };
}

/**
 * Calculates metrics and composite Sleep Quality Score (0-100) for a single sleep log.
 * Score breakdown:
 *   - Duration adequacy (40 pts)
 *   - Sleep efficiency (25 pts)
 *   - Subjective restfulness (20 pts)
 *   - Continuity & latency (15 pts)
 */
function analyzeSleepEntry(input, userGoals = {}) {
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

  // 1. Duration score (0-40)
  const durationRatio = actualSleepMins / targetDuration;
  let durationScore;
  if (durationRatio >= 0.95 && durationRatio <= 1.12) {
    durationScore = 40;
  } else if (durationRatio < 0.95) {
    durationScore = clamp(40 * Math.pow(durationRatio / 0.95, 1.35), 4, 40);
  } else {
    // Slight penalty for extreme oversleep (>112% target)
    durationScore = clamp(40 - (durationRatio - 1.12) * 30, 25, 40);
  }

  // 2. Efficiency score (0-25): 92%+ gets full 25, drops below 85%
  const efficiencyScore = clamp(((sleepEfficiency - 60) / 33) * 25, 0, 25);

  // 3. Restfulness score (0-20)
  const restfulnessScore = ((restfulness - 1) / 4) * 16 + 4;

  // 4. Continuity & latency & bedtime alignment (0-15)
  let continuityScore = 15;
  if (latencyMins > 30) continuityScore -= Math.min(5, (latencyMins - 30) / 10);
  if (awakeningsCount > 1) continuityScore -= Math.min(5, (awakeningsCount - 1) * 1.8);
  const targetOffset = bedtimeToMidnightOffset(targetBedtime);
  const actualOffset = bedtimeToMidnightOffset(input.bedtime);
  const bedDrift = Math.abs(actualOffset - targetOffset);
  if (bedDrift > 45) continuityScore -= Math.min(5, (bedDrift - 45) / 25);
  continuityScore = clamp(continuityScore, 0, 15);

  const sleepScore = clamp(
    Math.round(durationScore + efficiencyScore + restfulnessScore + continuityScore),
    10,
    100
  );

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

  const stages = estimateSleepArchitecture(normalized);
  return {
    ...normalized,
    ...stages,
  };
}

/**
 * Computes 90-minute sleep cycle windows given a target wake time or bedtime.
 */
function computeSleepCycles(targetWakeTime = '07:00', latencyMins = 15) {
  const wakeMins = parseTimeToMinutes(targetWakeTime);
  const cycles = [6, 5, 4]; // 9h, 7.5h, 6h
  return cycles.map((count) => {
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

/**
 * Aggregates longitudinal statistics across a list of sleep logs (sorted newest first).
 */
function computeDashboardMetrics(logs, userGoals = {}) {
  const targetDuration = Number(userGoals.target_duration_mins) || 480;
  const targetWake = userGoals.target_waketime || '07:00';
  const targetBed = userGoals.target_bedtime || '23:00';

  if (!logs || logs.length === 0) {
    return {
      totalLogs: 0,
      latestLog: null,
      avgScore: 0,
      avgDurationMins: 0,
      avgEfficiency: 0,
      avgLatencyMins: 0,
      avgRestfulness: 0,
      consistencyPct: 0,
      bedtimeStdDevMins: 0,
      waketimeStdDevMins: 0,
      sleepDebt7dMins: 0,
      socialJetlagMins: 0,
      avgBedtime: targetBed,
      avgWaketime: targetWake,
      architectureAvg: { deep_pct: 0, rem_pct: 0, light_pct: 0 },
      scoreTrendDelta: 0,
      cycleWindows: computeSleepCycles(targetWake, 15),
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

  // Consistency: 100% if stdDev <= 15 mins, drops smoothly as stdDev increases
  const avgStdDev = (bedtimeStdDevMins + waketimeStdDevMins) / 2;
  const consistencyPct = clamp(Math.round(100 - Math.max(0, avgStdDev - 10) * 1.1), 20, 100);

  // Rolling 7-day sleep debt (positive means deficit)
  const sleepDebt7dMins = Math.max(
    0,
    Math.round(recent7.reduce((debt, l) => debt + (targetDuration - l.actual_sleep_mins), 0))
  );

  // Social jetlag: weekday vs weekend midpoint difference
  const weekdayMids = [];
  const weekendMids = [];
  for (const log of logs.slice(0, 21)) {
    const d = new Date(`${log.sleep_date}T12:00:00Z`);
    const day = d.getUTCDay(); // 0 Sun, 5 Fri, 6 Sat
    const midpoint = bedtimeToMidnightOffset(log.bedtime) + log.time_in_bed_mins / 2;
    if (day === 5 || day === 6) {
      weekendMids.push(midpoint);
    } else {
      weekdayMids.push(midpoint);
    }
  }
  const socialJetlagMins =
    weekdayMids.length && weekendMids.length
      ? Math.round(Math.abs(mean(weekendMids) - mean(weekdayMids)))
      : 0;

  const avgBedtime = formatMinutesToHHMM(mean(bedOffsets));
  const avgWaketime = formatMinutesToHHMM(mean(wakeOffsets));

  const architectureAvg = {
    deep_pct: Math.round(mean(recent7.map((l) => l.deep_pct)) * 10) / 10,
    rem_pct: Math.round(mean(recent7.map((l) => l.rem_pct)) * 10) / 10,
    light_pct: Math.round(mean(recent7.map((l) => l.light_pct)) * 10) / 10,
  };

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
    avgBedtime,
    avgWaketime,
    architectureAvg,
    scoreTrendDelta,
    cycleWindows: computeSleepCycles(targetWake, Math.max(10, avgLatencyMins)),
  };
}

/**
 * Computes empirical impact of lifestyle/environment factors on the user's sleep score & duration.
 */
function computeFactorCorrelations(logs) {
  if (!logs || logs.length < 3) return [];

  const factors = [
    { key: 'factor_caffeine_late', label: 'Late Caffeine (after 2 PM)', type: 'habit' },
    { key: 'factor_screen_before_bed', label: 'Screens Within 1h of Bed', type: 'habit' },
    { key: 'factor_exercise', label: 'Daytime Exercise', type: 'habit' },
    { key: 'factor_late_meal', label: 'Late Heavy Meal', type: 'habit' },
    { key: 'factor_alcohol', label: 'Evening Alcohol', type: 'habit' },
    { key: 'factor_high_stress', label: 'High Evening Stress', type: 'habit' },
    { key: 'factor_wind_down', label: 'Wind-Down Routine', type: 'habit' },
  ];

  const results = [];
  for (const f of factors) {
    const withFactor = logs.filter((l) => l[f.key] === 1);
    const withoutFactor = logs.filter((l) => l[f.key] === 0);
    if (withFactor.length >= 1 && withoutFactor.length >= 1) {
      const scoreDelta = Math.round((mean(withFactor.map((l) => l.sleep_score)) - mean(withoutFactor.map((l) => l.sleep_score))) * 10) / 10;
      const durationDeltaMins = Math.round(mean(withFactor.map((l) => l.actual_sleep_mins)) - mean(withoutFactor.map((l) => l.actual_sleep_mins)));
      const latencyDeltaMins = Math.round(mean(withFactor.map((l) => l.latency_mins)) - mean(withoutFactor.map((l) => l.latency_mins)));
      results.push({
        key: f.key,
        label: f.label,
        occurrences: withFactor.length,
        totalLogs: logs.length,
        scoreDelta,
        durationDeltaMins,
        latencyDeltaMins,
        impactDirection: scoreDelta >= 2 ? 'positive' : scoreDelta <= -2 ? 'negative' : 'neutral',
      });
    }
  }

  // Room temperature analysis
  const coolLogs = logs.filter((l) => l.room_temp === 'cool');
  const warmLogs = logs.filter((l) => l.room_temp === 'warm');
  if (coolLogs.length >= 1 && warmLogs.length >= 1) {
    const scoreDelta = Math.round((mean(coolLogs.map((l) => l.sleep_score)) - mean(warmLogs.map((l) => l.sleep_score))) * 10) / 10;
    results.push({
      key: 'room_temp_cool',
      label: 'Cool Bedroom vs Warm',
      occurrences: coolLogs.length,
      totalLogs: logs.length,
      scoreDelta,
      durationDeltaMins: Math.round(mean(coolLogs.map((l) => l.actual_sleep_mins)) - mean(warmLogs.map((l) => l.actual_sleep_mins))),
      latencyDeltaMins: Math.round(mean(coolLogs.map((l) => l.latency_mins)) - mean(warmLogs.map((l) => l.latency_mins))),
      impactDirection: scoreDelta >= 2 ? 'positive' : scoreDelta <= -2 ? 'negative' : 'neutral',
    });
  }

  return results.sort((a, b) => Math.abs(b.scoreDelta) - Math.abs(a.scoreDelta));
}

/**
 * Generates an ultradian 90-minute cycle hypnogram timeline for a given sleep log.
 * Deep sleep concentrates in early cycles; REM expands in later cycles.
 */
function generateNightHypnogram(log) {
  if (!log) return [];
  const totalMins = Math.max(60, Number(log.time_in_bed_mins) || 480);
  const latency = Math.min(totalMins - 30, Math.max(0, Number(log.latency_mins) || 12));
  const bedStartMins = parseTimeToMinutes(log.bedtime);

  const segments = [];
  let cursor = 0;

  const pushSeg = (stage, durationMins) => {
    if (durationMins <= 0) return;
    segments.push({
      stage,
      startOffset: cursor,
      endOffset: cursor + durationMins,
      durationMins: Math.round(durationMins),
      startTime: formatMinutesToHHMM(bedStartMins + cursor),
      endTime: formatMinutesToHHMM(bedStartMins + cursor + durationMins),
    });
    cursor += durationMins;
  };

  if (latency > 0) {
    pushSeg('Awake', latency);
  }

  const sleepMins = totalMins - latency;
  const numCycles = Math.max(1, Math.round(sleepMins / 90));
  const cycleDur = sleepMins / numCycles;
  const awakingsRemaining = Math.max(0, Number(log.awakenings_count) || 0);
  const awakePerEvent = awakingsRemaining > 0 ? Math.max(4, Math.round((Number(log.awake_mins) || 10) / awakingsRemaining)) : 0;

  for (let c = 0; c < numCycles; c++) {
    const progress = numCycles === 1 ? 0.5 : c / (numCycles - 1); // 0 -> 1 across night
    const deepShare = clamp((log.deep_pct / 100) * (1.45 - progress * 0.95), 0.04, 0.42);
    const remShare = clamp((log.rem_pct / 100) * (0.55 + progress * 0.95), 0.08, 0.42);
    const lightShare = Math.max(0.2, 1 - deepShare - remShare);

    const awakeInCycle = c > 0 && c <= awakingsRemaining ? Math.min(awakePerEvent, cycleDur * 0.25) : 0;
    const netCycle = cycleDur - awakeInCycle;

    const l1 = Math.round(netCycle * lightShare * 0.55);
    const deep = Math.round(netCycle * deepShare);
    const l2 = Math.round(netCycle * lightShare * 0.45);
    const rem = Math.max(5, Math.round(netCycle - l1 - deep - l2));

    pushSeg('Light', l1);
    pushSeg('Deep', deep);
    pushSeg('Light', l2);
    pushSeg('REM', rem);
    if (awakeInCycle > 0) {
      pushSeg('Awake', awakeInCycle);
    }
  }

  return segments;
}

/**
 * Builds a personalized 24-hour circadian anchor timeline from user goals & chronotype.
 */
function computeCircadianSchedule(userGoals = {}) {
  const wakeMins = parseTimeToMinutes(userGoals.target_waketime || '07:00');
  const bedMins = parseTimeToMinutes(userGoals.target_bedtime || '23:00');
  const caffeineCutoff = userGoals.caffeine_cutoff || '14:00';

  return [
    {
      id: 'sunlight',
      label: 'Morning Sunlight',
      time: formatMinutesToHHMM(wakeMins + 20),
      minutes: (wakeMins + 20) % 1440,
      color: '#fbbf24',
      desc: '10–15m outdoor light sets circadian melatonin timer',
    },
    {
      id: 'peak_focus',
      label: 'Cognitive Peak',
      time: formatMinutesToHHMM(wakeMins + 180),
      minutes: (wakeMins + 180) % 1440,
      color: '#38bdf8',
      desc: 'Highest alertness window for deep analytical work',
    },
    {
      id: 'caffeine_cutoff',
      label: 'Caffeine Cutoff',
      time: caffeineCutoff,
      minutes: parseTimeToMinutes(caffeineCutoff),
      color: '#fb7185',
      desc: 'Switch to decaf or herbal tea (8–9h clearance)',
    },
    {
      id: 'last_meal',
      label: 'Last Heavy Meal',
      time: formatMinutesToHHMM(bedMins - 165),
      minutes: ((bedMins - 165) % 1440 + 1440) % 1440,
      color: '#f59e0b',
      desc: 'Finish dinner 2.5–3h before bed for core cooling',
    },
    {
      id: 'wind_down',
      label: 'Digital Sunset',
      time: formatMinutesToHHMM(bedMins - 45),
      minutes: ((bedMins - 45) % 1440 + 1440) % 1440,
      color: '#a78bfa',
      desc: 'Dim lights, dock screens, start relaxation routine',
    },
    {
      id: 'bedtime',
      label: 'Target Lights Out',
      time: formatMinutesToHHMM(bedMins),
      minutes: bedMins,
      color: '#818cf8',
      desc: 'Optimal sleep onset window',
    },
    {
      id: 'waketime',
      label: 'Target Wake',
      time: formatMinutesToHHMM(wakeMins),
      minutes: wakeMins,
      color: '#2dd4bf',
      desc: 'Consistent morning anchor time',
    },
  ];
}

/**
 * Computes multi-day sleep debt recovery plan, logging streak, and achievement badges.
 */
function computeRecoveryPlan(logs = [], metrics = {}, userGoals = {}) {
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

  // Compute logging streak & milestone badges
  const sortedDates = [...new Set(logs.map((l) => l.sleep_date))].sort().reverse();
  let streak = 0;
  if (sortedDates.length) {
    let prev = new Date(`${sortedDates[0]}T12:00:00Z`);
    streak = 1;
    for (let i = 1; i < sortedDates.length; i++) {
      const cur = new Date(`${sortedDates[i]}T12:00:00Z`);
      const diffDays = Math.round((prev - cur) / 86400000);
      if (diffDays === 1) {
        streak += 1;
        prev = cur;
      } else {
        break;
      }
    }
  }

  const highScores = logs.filter((l) => l.sleep_score >= 85).length;
  const screenFreeNights = logs.filter((l) => l.factor_screen_before_bed === 0).length;
  const badges = [
    { id: 'streak_7', name: '7-Night Tracker', icon: '🔥', unlocked: streak >= 7, detail: `${streak} day streak` },
    { id: 'score_85', name: '85+ Score Club', icon: '★', unlocked: highScores >= 3, detail: `${highScores} elite nights` },
    { id: 'circadian', name: 'Circadian Anchor', icon: '⏱', unlocked: (metrics.consistencyPct || 0) >= 80, detail: `${metrics.consistencyPct || 0}% consistency` },
    { id: 'digital_detox', name: 'Digital Sunset', icon: '🌙', unlocked: screenFreeNights >= 5, detail: `${screenFreeNights} screen-free nights` },
  ];

  return {
    debtMins,
    extraPerNight,
    daysNeeded,
    schedule,
    streak,
    badges,
    powerNapWindow: '13:30 – 14:30 (20 min max)',
  };
}

module.exports = {
  parseTimeToMinutes,
  formatMinutesToHHMM,
  computeTimeInBedMinutes,
  bedtimeToMidnightOffset,
  estimateSleepArchitecture,
  analyzeSleepEntry,
  computeSleepCycles,
  computeDashboardMetrics,
  computeFactorCorrelations,
  generateNightHypnogram,
  computeCircadianSchedule,
  computeRecoveryPlan,
};
