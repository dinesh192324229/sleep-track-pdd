class RoutineSuggestion {
  final String title;
  final String category;
  final int minutesBeforeBed;

  const RoutineSuggestion({
    required this.title,
    required this.category,
    required this.minutesBeforeBed,
  });
}

class SuggestionItem {
  final String key;
  final String title;
  final String category;
  final String priority; // high, medium, low
  final String impactEstimate;
  final String reason;
  final List<String> actions;
  final RoutineSuggestion? routineSuggestion;
  final String status; // active, adopted, completed, dismissed

  const SuggestionItem({
    required this.key,
    required this.title,
    required this.category,
    required this.priority,
    required this.impactEstimate,
    required this.reason,
    required this.actions,
    this.routineSuggestion,
    this.status = 'active',
  });
}
