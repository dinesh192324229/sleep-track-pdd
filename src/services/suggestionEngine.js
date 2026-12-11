/**
 * SleepTrack Personalized Suggestion Engine
 * Generates prioritized, evidence-based sleep improvement recommendations
 * directly grounded in the user's observed sleep metrics, habit correlations, and goals.
 */

const { bedtimeToMidnightOffset, formatMinutesToHHMM } = require('./sleepAnalyzer');

function generateSuggestions({ logs = [], metrics, correlations = [], userGoals = {}, stateMap = {} }) {
  const suggestions = [];
  const targetDuration = Number(userGoals.target_duration_mins) || 480;
  const targetBedtime = userGoals.target_bedtime || '23:00';
  const targetWaketime = userGoals.target_waketime || '07:00';
  const caffeineCutoff = userGoals.caffeine_cutoff || '14:00';

  if (!logs || logs.length === 0) {
    return [
      {
        key: 'start_logging_baseline',
        title: 'Log 3 Nights to Unlock Personal Correlations',
        category: 'Habits',
        priority: 'high',
        impactEstimate: 'Personalized Insights',
        reason: 'Your suggestion engine learns how caffeine, screens, exercise, and bedroom temperature affect your specific sleep score once you record at least 3 nights.',
        actions: [
          'Use "Log Sleep" each morning or tap "Start Sleep Timer" at bedtime.',
          'Tag evening habits like screens, caffeine, and exercise for accurate pattern detection.',
        ],
        routineSuggestion: {
          title: 'Log morning sleep quality & tags',
          category: 'schedule',
          minutes_before_bed: 0,
        },
        status: stateMap.start_logging_baseline || 'active',
      },
    ];
  }

  const recent7 = logs.slice(0, 7);

  // 1. Sleep Debt / Insufficient Duration
  if (metrics.avgDurationMins < targetDuration - 35 || metrics.sleepDebt7dMins >= 180) {
    const deficitPerNight = Math.max(15, Math.round((targetDuration - metrics.avgDurationMins)));
    const debtHours = (metrics.sleepDebt7dMins / 60).toFixed(1);
    const shiftBedtime = formatMinutesToHHMM(bedtimeToMidnightOffset(metrics.avgBedtime) - Math.min(45, deficitPerNight));
    suggestions.push({
      key: 'reduce_sleep_debt',
      title: 'Gradually Advance Bedtime to Clear Sleep Debt',
      category: 'Recovery',
      priority: 'high',
      impactEstimate: '+10 to +16 Sleep Score',
      reason: `You averaged ${(metrics.avgDurationMins / 60).toFixed(1)}h over the last 7 nights against your ${(targetDuration / 60).toFixed(1)}h goal, accumulating ${debtHours}h of rolling sleep debt.`,
      actions: [
        `Shift lights-out earlier in 15-minute steps toward ${shiftBedtime} instead of jumping abruptly.`,
        'Avoid sleeping in more than 60 minutes on weekends, which delays your circadian clock.',
        'Set a 30-minute wind-down alarm before your target bedtime.',
      ],
      routineSuggestion: {
        title: `Wind-down alarm at ${shiftBedtime}`,
        category: 'schedule',
        minutes_before_bed: 30,
      },
      status: stateMap.reduce_sleep_debt || 'active',
    });
  }

  // 2. Bedtime / Wake Consistency & Social Jetlag
  if (metrics.consistencyPct < 75 || metrics.bedtimeStdDevMins > 40 || metrics.socialJetlagMins > 55) {
    suggestions.push({
      key: 'stabilize_circadian_anchor',
      title: 'Anchor Your Morning Wake Time Within ±30 Minutes',
      category: 'Schedule',
      priority: metrics.consistencyPct < 65 ? 'high' : 'medium',
      impactEstimate: '+8 to +12% Sleep Consistency',
      reason: `Your bedtime varies by ±${metrics.bedtimeStdDevMins} min and social jetlag is ${metrics.socialJetlagMins} min (consistency score: ${metrics.consistencyPct}%).`,
      actions: [
        `Keep your wake alarm near ${targetWaketime} every day, including weekends.`,
        'Get 10–15 minutes of outdoor morning sunlight within 30 minutes of waking to lock melatonin timing.',
        'Dim overhead lights 60 minutes before bed to trigger natural melatonin release.',
      ],
      routineSuggestion: {
        title: '10 min morning sunlight exposure after waking',
        category: 'light',
        minutes_before_bed: 60,
      },
      status: stateMap.stabilize_circadian_anchor || 'active',
    });
  }

  // 3. High Sleep Onset Latency (> 25 mins)
  if (metrics.avgLatencyMins >= 25) {
    suggestions.push({
      key: 'lower_sleep_latency',
      title: 'Add a 10-Minute Cognitive Offload & 4-7-8 Breathing',
      category: 'Mindfulness',
      priority: metrics.avgLatencyMins >= 35 ? 'high' : 'medium',
      impactEstimate: `-${Math.round(metrics.avgLatencyMins * 0.4)} min to fall asleep`,
      reason: `It takes you an average of ${metrics.avgLatencyMins} minutes to fall asleep (ideal range is 10–20 minutes).`,
      actions: [
        'Write tomorrow’s top 3 tasks on paper 45 minutes before bed to stop mental rumination.',
        'Use the built-in 4-7-8 Breathing Timer in the Routine tab once in bed.',
        'If awake after 20 minutes, step out of bed briefly under dim warm light until drowsy.',
      ],
      routineSuggestion: {
        title: 'Brain-dump tomorrow’s tasks + 4-7-8 breathing',
        category: 'mindfulness',
        minutes_before_bed: 20,
      },
      status: stateMap.lower_sleep_latency || 'active',
    });
  }

  // 4. Screen Exposure Correlation
  const screenCorr = correlations.find((c) => c.key === 'factor_screen_before_bed');
  const screenNights = recent7.filter((l) => l.factor_screen_before_bed === 1).length;
  if (screenNights >= 3 || (screenCorr && screenCorr.scoreDelta <= -4)) {
    const impactText = screenCorr && screenCorr.scoreDelta < 0
      ? `Your logs show ${Math.abs(screenCorr.scoreDelta)} lower sleep score points and ${Math.abs(screenCorr.durationDeltaMins)}m difference on screen nights.`
      : `You used bright screens within 1 hour of bed on ${screenNights} of the last 7 nights.`;
    suggestions.push({
      key: 'digital_sunset_curfew',
      title: 'Enforce a 45-Minute Digital Sunset Before Bed',
      category: 'Habits',
      priority: screenNights >= 4 ? 'high' : 'medium',
      impactEstimate: '+6 to +11 Sleep Score',
      reason: impactText,
      actions: [
        'Plug your phone in outside arm’s reach or across the bedroom 45 minutes before sleep.',
        'Enable grayscale / Night Shift and swap scrolling for audio, stretching, or paper reading.',
      ],
      routineSuggestion: {
        title: 'Dock phone & enable Do Not Disturb',
        category: 'light',
        minutes_before_bed: 45,
      },
      status: stateMap.digital_sunset_curfew || 'active',
    });
  }

  // 5. Late Caffeine Correlation
  const caffeineCorr = correlations.find((c) => c.key === 'factor_caffeine_late');
  const caffeineNights = recent7.filter((l) => l.factor_caffeine_late === 1).length;
  if (caffeineNights >= 2 || (caffeineCorr && caffeineCorr.scoreDelta <= -4)) {
    suggestions.push({
      key: 'caffeine_cutoff_rule',
      title: `Move Last Caffeine Before ${caffeineCutoff}`,
      category: 'Habits',
      priority: caffeineNights >= 3 ? 'high' : 'medium',
      impactEstimate: '+15 to +25 min Deep Sleep',
      reason: caffeineCorr
        ? `Late caffeine appeared on ${caffeineNights} recent nights and correlates with ${caffeineCorr.scoreDelta} pts on your sleep score.`
        : `You logged late caffeine on ${caffeineNights} of your last 7 nights; caffeine’s half-life is 5–7 hours.`,
      actions: [
        `Set a strict cutoff at ${caffeineCutoff} for coffee, energy drinks, and dark tea.`,
        'Switch afternoon cravings to herbal tea (chamomile, rooibos, or peppermint) or sparkling water.',
      ],
      routineSuggestion: {
        title: `Switch to decaf / herbal tea after ${caffeineCutoff}`,
        category: 'caffeine',
        minutes_before_bed: 480,
      },
      status: stateMap.caffeine_cutoff_rule || 'active',
    });
  }

  // 6. Bedroom Temperature / Environment
  const warmNights = recent7.filter((l) => l.room_temp === 'warm').length;
  const noisyNights = recent7.filter((l) => l.noise_level === 'noisy').length;
  if (warmNights >= 2 || metrics.avgEfficiency < 86) {
    suggestions.push({
      key: 'cool_dark_sanctuary',
      title: 'Cool Your Bedroom to 17–19°C (63–67°F)',
      category: 'Environment',
      priority: warmNights >= 3 ? 'high' : 'medium',
      impactEstimate: '+4% Sleep Efficiency',
      reason: warmNights >= 2
        ? `You reported a warm bedroom on ${warmNights} recent nights, which suppresses deep slow-wave sleep.`
        : `Your average sleep efficiency is ${metrics.avgEfficiency}% (optimal is ≥90%). Core body temperature drop initiates deep sleep.`,
      actions: [
        'Lower thermostat or crack a window/run a fan 30 minutes before bed.',
        'Take a warm shower 60–90 minutes before bed to trigger rapid post-shower core cooling.',
        'Use breathable cotton/linen bedding and blackout curtains.',
      ],
      routineSuggestion: {
        title: 'Set bedroom cool (18°C) & dim lights',
        category: 'environment',
        minutes_before_bed: 30,
      },
      status: stateMap.cool_dark_sanctuary || 'active',
    });
  }

  if (noisyNights >= 2) {
    suggestions.push({
      key: 'acoustic_masking',
      title: 'Mask Nighttime Noise With Consistent Pink Noise',
      category: 'Environment',
      priority: 'medium',
      impactEstimate: 'Fewer Micro-Awakenings',
      reason: `Noisy conditions were logged on ${noisyNights} of the past 7 nights, increasing fragmented sleep.`,
      actions: [
        'Run a steady fan or pink-noise generator at low volume to mask sudden traffic or household sounds.',
        'Keep soft foam earplugs beside the bed for high-noise nights.',
      ],
      routineSuggestion: {
        title: 'Start steady fan / pink noise machine',
        category: 'environment',
        minutes_before_bed: 10,
      },
      status: stateMap.acoustic_masking || 'active',
    });
  }

  // 7. Evening Alcohol or Late Meals
  const alcoholNights = recent7.filter((l) => l.factor_alcohol === 1).length;
  const lateMealNights = recent7.filter((l) => l.factor_late_meal === 1).length;
  if (alcoholNights >= 2) {
    suggestions.push({
      key: 'protect_rem_alcohol',
      title: 'Create a 3-Hour Buffer Between Alcohol & Bedtime',
      category: 'Habits',
      priority: 'medium',
      impactEstimate: '+4 to +6% REM Sleep',
      reason: `Evening alcohol was logged on ${alcoholNights} recent nights. While sedating initially, alcohol suppresses REM sleep and triggers second-half awakenings.`,
      actions: [
        'Finish alcoholic drinks at least 3 hours before lights-out.',
        'Pair any evening drink with a full glass of water to reduce nocturnal dehydration.',
      ],
      routineSuggestion: {
        title: 'Hydrate & avoid alcohol within 3h of sleep',
        category: 'caffeine',
        minutes_before_bed: 180,
      },
      status: stateMap.protect_rem_alcohol || 'active',
    });
  }

  if (lateMealNights >= 2) {
    suggestions.push({
      key: 'meal_timing_buffer',
      title: 'Finish Heavy Meals 2.5–3 Hours Before Sleep',
      category: 'Habits',
      priority: 'low',
      impactEstimate: 'Smoother Deep Sleep',
      reason: `Late heavy meals appeared on ${lateMealNights} recent nights, keeping digestion active and raising body temperature during early sleep cycles.`,
      actions: [
        'Shift dinner earlier or opt for a lighter protein/complex-carb meal.',
        'If hungry near bedtime, choose a small snack (e.g., yogurt, banana, or almonds).',
      ],
      routineSuggestion: {
        title: 'Close kitchen 2.5h before bedtime',
        category: 'schedule',
        minutes_before_bed: 150,
      },
      status: stateMap.meal_timing_buffer || 'active',
    });
  }

  // 8. Exercise positive reinforcement or gap
  const exerciseNights = recent7.filter((l) => l.factor_exercise === 1).length;
  const exerciseCorr = correlations.find((c) => c.key === 'factor_exercise');
  if (exerciseNights < 2) {
    suggestions.push({
      key: 'daytime_movement_boost',
      title: 'Add 20–30 Minutes of Morning or Afternoon Movement',
      category: 'Recovery',
      priority: 'medium',
      impactEstimate: '+15% Deep Sleep Pressure',
      reason: `You logged daytime exercise on only ${exerciseNights} of the last 7 days. Moderate aerobic movement builds natural adenosine sleep pressure.`,
      actions: [
        'Schedule a brisk 25-minute walk, run, or cycling session at least 3 hours before bedtime.',
        'Keep late-evening movement gentle (yoga or stretching) so heart rate settles before bed.',
      ],
      routineSuggestion: {
        title: '10 min gentle evening stretch',
        category: 'mindfulness',
        minutes_before_bed: 40,
      },
      status: stateMap.daytime_movement_boost || 'active',
    });
  } else if (exerciseCorr && exerciseCorr.scoreDelta >= 4) {
    suggestions.push({
      key: 'keep_exercise_momentum',
      title: 'Keep Leveraging Daytime Exercise — It Boosts Your Score',
      category: 'Recovery',
      priority: 'low',
      impactEstimate: `+${exerciseCorr.scoreDelta} Observed Score`,
      reason: `Your personal data shows a +${exerciseCorr.scoreDelta} sleep score boost on days with daytime exercise.`,
      actions: [
        `Protect your ${exerciseNights}x/week movement streak and aim to finish vigorous workouts 3h before ${targetBedtime}.`,
      ],
      status: stateMap.keep_exercise_momentum || 'active',
    });
  }

  // 9. Wind-down maintenance if already doing well!
  if (suggestions.length < 3 || metrics.avgScore >= 82) {
    suggestions.push({
      key: 'optimize_sleep_cycles',
      title: 'Align Lights-Out With Your 90-Minute Sleep Cycle Window',
      category: 'Schedule',
      priority: 'low',
      impactEstimate: 'Refreshed Morning Wake',
      reason: `Waking at the end of a full 90-minute cycle (around ${metrics.cycleWindows[1]?.recommendedBedtime || targetBedtime} for 5 cycles) minimizes sleep inertia.`,
      actions: [
        `Aim to be in bed by ${metrics.cycleWindows[1]?.recommendedBedtime || targetBedtime} to wake naturally near ${targetWaketime}.`,
        'Use the 90-Minute Cycle Calculator in Analytics whenever your wake time shifts.',
      ],
      status: stateMap.optimize_sleep_cycles || 'active',
    });
  }

  const priorityRank = { high: 0, medium: 1, low: 2 };
  return suggestions.sort((a, b) => {
    const aDismissed = a.status === 'dismissed' ? 1 : 0;
    const bDismissed = b.status === 'dismissed' ? 1 : 0;
    if (aDismissed !== bDismissed) return aDismissed - bDismissed;
    return priorityRank[a.priority] - priorityRank[b.priority];
  });
}

module.exports = {
  generateSuggestions,
};
