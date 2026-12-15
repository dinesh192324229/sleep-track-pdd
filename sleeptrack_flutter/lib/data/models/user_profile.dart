class ActiveTimerData {
  final String startedAt;
  final String notes;

  const ActiveTimerData({required this.startedAt, this.notes = ''});

  factory ActiveTimerData.fromMap(Map<String, dynamic> map) {
    return ActiveTimerData(
      startedAt: (map['started_at'] ?? '').toString(),
      notes: (map['notes'] ?? '').toString(),
    );
  }

  Map<String, dynamic> toMap() => {'started_at': startedAt, 'notes': notes};
}

class UserProfile {
  final String id;
  final String name;
  final String email;
  final String role;
  final String chronotype;
  final int targetDurationMins;
  final String targetBedtime;
  final String targetWaketime;
  final String caffeineCutoff;
  final ActiveTimerData? activeTimer;
  final String createdAt;

  const UserProfile({
    required this.id,
    required this.name,
    required this.email,
    this.role = 'user',
    this.chronotype = 'intermediate',
    this.targetDurationMins = 480,
    this.targetBedtime = '23:00',
    this.targetWaketime = '07:00',
    this.caffeineCutoff = '14:00',
    this.activeTimer,
    this.createdAt = '',
  });

  bool get isAdmin => role == 'admin';

  factory UserProfile.fromMap(String id, Map<String, dynamic> map) {
    final rawTimer = map['activeTimer'];
    return UserProfile(
      id: id,
      name: (map['name'] ?? 'Sleeper').toString(),
      email: (map['email'] ?? '').toString(),
      role: (map['role'] ?? 'user').toString(),
      chronotype: (map['chronotype'] ?? 'intermediate').toString(),
      targetDurationMins:
          (map['target_duration_mins'] as num?)?.toInt() ?? 480,
      targetBedtime: (map['target_bedtime'] ?? '23:00').toString(),
      targetWaketime: (map['target_waketime'] ?? '07:00').toString(),
      caffeineCutoff: (map['caffeine_cutoff'] ?? '14:00').toString(),
      activeTimer: rawTimer is Map<String, dynamic>
          ? ActiveTimerData.fromMap(rawTimer)
          : null,
      createdAt: (map['created_at'] ?? '').toString(),
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'name': name,
      'email': email,
      'role': role,
      'chronotype': chronotype,
      'target_duration_mins': targetDurationMins,
      'target_bedtime': targetBedtime,
      'target_waketime': targetWaketime,
      'caffeine_cutoff': caffeineCutoff,
      'activeTimer': activeTimer?.toMap(),
      'created_at': createdAt,
    };
  }

  UserProfile copyWith({
    String? name,
    String? email,
    String? role,
    String? chronotype,
    int? targetDurationMins,
    String? targetBedtime,
    String? targetWaketime,
    String? caffeineCutoff,
    ActiveTimerData? activeTimer,
    bool clearTimer = false,
  }) {
    return UserProfile(
      id: id,
      name: name ?? this.name,
      email: email ?? this.email,
      role: role ?? this.role,
      chronotype: chronotype ?? this.chronotype,
      targetDurationMins: targetDurationMins ?? this.targetDurationMins,
      targetBedtime: targetBedtime ?? this.targetBedtime,
      targetWaketime: targetWaketime ?? this.targetWaketime,
      caffeineCutoff: caffeineCutoff ?? this.caffeineCutoff,
      activeTimer: clearTimer ? null : (activeTimer ?? this.activeTimer),
      createdAt: createdAt,
    );
  }
}
