class RoutineItem {
  final String id;
  final String title;
  final String category;
  final int minutesBeforeBed;
  final int isActive;
  final String createdAt;
  final bool completedToday;

  const RoutineItem({
    required this.id,
    required this.title,
    this.category = 'mindfulness',
    this.minutesBeforeBed = 30,
    this.isActive = 1,
    this.createdAt = '',
    this.completedToday = false,
  });

  factory RoutineItem.fromMap(
    String id,
    Map<String, dynamic> map, {
    bool completedToday = false,
  }) {
    return RoutineItem(
      id: id,
      title: (map['title'] ?? '').toString(),
      category: (map['category'] ?? 'mindfulness').toString(),
      minutesBeforeBed: (map['minutes_before_bed'] as num?)?.toInt() ?? 30,
      isActive: (map['is_active'] as num?)?.toInt() ?? 1,
      createdAt: (map['created_at'] ?? '').toString(),
      completedToday: completedToday,
    );
  }
}

class RoutineState {
  final String date;
  final int weeklyAdherencePct;
  final List<RoutineItem> items;

  const RoutineState({
    required this.date,
    required this.weeklyAdherencePct,
    required this.items,
  });
}
