class SleepLogInput {
  final String sleepDate;
  final String bedtime;
  final String waketime;
  final int latencyMins;
  final int awakeningsCount;
  final int awakeMins;
  final int restfulness;
  final String mood;
  final bool factorCaffeineLate;
  final bool factorScreenBeforeBed;
  final bool factorExercise;
  final bool factorLateMeal;
  final bool factorAlcohol;
  final bool factorHighStress;
  final bool factorWindDown;
  final String roomTemp;
  final String noiseLevel;
  final String notes;

  const SleepLogInput({
    required this.sleepDate,
    required this.bedtime,
    required this.waketime,
    this.latencyMins = 15,
    this.awakeningsCount = 0,
    this.awakeMins = 0,
    this.restfulness = 4,
    this.mood = 'refreshed',
    this.factorCaffeineLate = false,
    this.factorScreenBeforeBed = false,
    this.factorExercise = false,
    this.factorLateMeal = false,
    this.factorAlcohol = false,
    this.factorHighStress = false,
    this.factorWindDown = false,
    this.roomTemp = 'comfortable',
    this.noiseLevel = 'quiet',
    this.notes = '',
  });
}

class SleepLog {
  final String id;
  final String sleepDate;
  final String bedtime;
  final String waketime;
  final int latencyMins;
  final int awakeningsCount;
  final int awakeMins;
  final int timeInBedMins;
  final int actualSleepMins;
  final double sleepEfficiency;
  final int restfulness;
  final String mood;
  final int sleepScore;
  final double deepPct;
  final double remPct;
  final double lightPct;
  final int factorCaffeineLate;
  final int factorScreenBeforeBed;
  final int factorExercise;
  final int factorLateMeal;
  final int factorAlcohol;
  final int factorHighStress;
  final int factorWindDown;
  final String roomTemp;
  final String noiseLevel;
  final String notes;
  final String createdAt;

  const SleepLog({
    required this.id,
    required this.sleepDate,
    required this.bedtime,
    required this.waketime,
    required this.latencyMins,
    required this.awakeningsCount,
    required this.awakeMins,
    required this.timeInBedMins,
    required this.actualSleepMins,
    required this.sleepEfficiency,
    required this.restfulness,
    required this.mood,
    required this.sleepScore,
    required this.deepPct,
    required this.remPct,
    required this.lightPct,
    required this.factorCaffeineLate,
    required this.factorScreenBeforeBed,
    required this.factorExercise,
    required this.factorLateMeal,
    required this.factorAlcohol,
    required this.factorHighStress,
    required this.factorWindDown,
    required this.roomTemp,
    required this.noiseLevel,
    required this.notes,
    this.createdAt = '',
  });

  static int _asBoolInt(dynamic v) {
    if (v is bool) return v ? 1 : 0;
    if (v is num) return v != 0 ? 1 : 0;
    return 0;
  }

  factory SleepLog.fromMap(String id, Map<String, dynamic> map) {
    return SleepLog(
      id: id,
      sleepDate: (map['sleep_date'] ?? '').toString(),
      bedtime: (map['bedtime'] ?? '23:00').toString(),
      waketime: (map['waketime'] ?? '07:00').toString(),
      latencyMins: (map['latency_mins'] as num?)?.toInt() ?? 15,
      awakeningsCount: (map['awakenings_count'] as num?)?.toInt() ?? 0,
      awakeMins: (map['awake_mins'] as num?)?.toInt() ?? 0,
      timeInBedMins: (map['time_in_bed_mins'] as num?)?.toInt() ?? 480,
      actualSleepMins: (map['actual_sleep_mins'] as num?)?.toInt() ?? 465,
      sleepEfficiency: (map['sleep_efficiency'] as num?)?.toDouble() ?? 95.0,
      restfulness: (map['restfulness'] as num?)?.toInt() ?? 3,
      mood: (map['mood'] ?? 'okay').toString(),
      sleepScore: (map['sleep_score'] as num?)?.toInt() ?? 75,
      deepPct: (map['deep_pct'] as num?)?.toDouble() ?? 20.0,
      remPct: (map['rem_pct'] as num?)?.toDouble() ?? 22.0,
      lightPct: (map['light_pct'] as num?)?.toDouble() ?? 58.0,
      factorCaffeineLate: _asBoolInt(map['factor_caffeine_late']),
      factorScreenBeforeBed: _asBoolInt(map['factor_screen_before_bed']),
      factorExercise: _asBoolInt(map['factor_exercise']),
      factorLateMeal: _asBoolInt(map['factor_late_meal']),
      factorAlcohol: _asBoolInt(map['factor_alcohol']),
      factorHighStress: _asBoolInt(map['factor_high_stress']),
      factorWindDown: _asBoolInt(map['factor_wind_down']),
      roomTemp: (map['room_temp'] ?? 'comfortable').toString(),
      noiseLevel: (map['noise_level'] ?? 'quiet').toString(),
      notes: (map['notes'] ?? '').toString(),
      createdAt: (map['created_at'] ?? '').toString(),
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'sleep_date': sleepDate,
      'bedtime': bedtime,
      'waketime': waketime,
      'latency_mins': latencyMins,
      'awakenings_count': awakeningsCount,
      'awake_mins': awakeMins,
      'time_in_bed_mins': timeInBedMins,
      'actual_sleep_mins': actualSleepMins,
      'sleep_efficiency': sleepEfficiency,
      'restfulness': restfulness,
      'mood': mood,
      'sleep_score': sleepScore,
      'deep_pct': deepPct,
      'rem_pct': remPct,
      'light_pct': lightPct,
      'factor_caffeine_late': factorCaffeineLate,
      'factor_screen_before_bed': factorScreenBeforeBed,
      'factor_exercise': factorExercise,
      'factor_late_meal': factorLateMeal,
      'factor_alcohol': factorAlcohol,
      'factor_high_stress': factorHighStress,
      'factor_wind_down': factorWindDown,
      'room_temp': roomTemp,
      'noise_level': noiseLevel,
      'notes': notes,
      'created_at': createdAt,
    };
  }

  SleepLogInput toInput() {
    return SleepLogInput(
      sleepDate: sleepDate,
      bedtime: bedtime,
      waketime: waketime,
      latencyMins: latencyMins,
      awakeningsCount: awakeningsCount,
      awakeMins: awakeMins,
      restfulness: restfulness,
      mood: mood,
      factorCaffeineLate: factorCaffeineLate == 1,
      factorScreenBeforeBed: factorScreenBeforeBed == 1,
      factorExercise: factorExercise == 1,
      factorLateMeal: factorLateMeal == 1,
      factorAlcohol: factorAlcohol == 1,
      factorHighStress: factorHighStress == 1,
      factorWindDown: factorWindDown == 1,
      roomTemp: roomTemp,
      noiseLevel: noiseLevel,
      notes: notes,
    );
  }
}
