import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../core/constants/app_colors.dart';
import '../../core/widgets/aurora_background.dart';
import '../../core/widgets/glass_card.dart';
import '../../core/widgets/pill_badge.dart';
import '../../shared/providers/app_providers.dart';

class AuthScreen extends ConsumerStatefulWidget {
  const AuthScreen({super.key});

  @override
  ConsumerState<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends ConsumerState<AuthScreen> {
  bool _isRegister = false;
  bool _loading = false;
  bool _obscureLoginPw = true;
  bool _obscureRegPw = true;
  String? _error;

  final _loginEmailCtrl = TextEditingController();
  final _loginPwCtrl = TextEditingController();

  final _regNameCtrl = TextEditingController();
  final _regEmailCtrl = TextEditingController();
  final _regPwCtrl = TextEditingController();
  final _regHoursCtrl = TextEditingController(text: '8.0');
  String _regBedtime = '23:00';
  String _regWaketime = '07:00';
  String _regChronotype = 'intermediate';

  @override
  void dispose() {
    _loginEmailCtrl.dispose();
    _loginPwCtrl.dispose();
    _regNameCtrl.dispose();
    _regEmailCtrl.dispose();
    _regPwCtrl.dispose();
    _regHoursCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickTime(bool isBed) async {
    final current = isBed ? _regBedtime : _regWaketime;
    final parts = current.split(':');
    final initial = TimeOfDay(
      hour: int.tryParse(parts[0]) ?? 23,
      minute: int.tryParse(parts[1]) ?? 0,
    );
    final picked = await showTimePicker(context: context, initialTime: initial);
    if (picked == null) return;
    final formatted =
        '${picked.hour.toString().padLeft(2, '0')}:${picked.minute.toString().padLeft(2, '0')}';
    setState(() {
      if (isBed) {
        _regBedtime = formatted;
      } else {
        _regWaketime = formatted;
      }
    });
  }

  Future<void> _submitLogin() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await ref.read(sleepRepositoryProvider).signInWithEmail(
            _loginEmailCtrl.text,
            _loginPwCtrl.text,
          );
      if (mounted) {
        context.go('/');
      }
    } catch (e) {
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _submitRegister() async {
    if (_regPwCtrl.text.length < 6) {
      setState(() => _error = 'Password must be at least 6 characters.');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final hours = double.tryParse(_regHoursCtrl.text) ?? 8.0;
      await ref.read(sleepRepositoryProvider).register(
            name: _regNameCtrl.text,
            email: _regEmailCtrl.text,
            password: _regPwCtrl.text,
            targetDurationMins: (hours.clamp(4.0, 12.0) * 60).round(),
            targetBedtime: _regBedtime,
            targetWaketime: _regWaketime,
            chronotype: _regChronotype,
          );
      if (mounted) {
        context.go('/');
      }
    } catch (e) {
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _forgotPassword() async {
    final email = _loginEmailCtrl.text.trim();
    if (email.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Enter your email address above first.')),
      );
      return;
    }
    try {
      await ref.read(sleepRepositoryProvider).sendPasswordReset(email);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Password reset email sent to $email')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString())),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    final isWide = width >= 920;

    return Scaffold(
      body: AuroraBackground(
        child: SafeArea(
          child: isWide
              ? Row(
                  children: [
                    const Expanded(flex: 6, child: _AuthVisualPane()),
                    Expanded(
                      flex: 5,
                      child: Center(
                        child: SingleChildScrollView(
                          padding: const EdgeInsets.all(32),
                          child: _buildFormCard(),
                        ),
                      ),
                    ),
                  ],
                )
              : Center(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      children: [
                        const _MobileAuthHeader(),
                        const SizedBox(height: 18),
                        _buildFormCard(),
                      ],
                    ),
                  ),
                ),
        ),
      ),
    );
  }

  Widget _buildFormCard() {
    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 440),
      child: GlassCard(
        padding: const EdgeInsets.all(26),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              _isRegister ? 'Create your account' : 'Welcome back',
              style: const TextStyle(
                fontSize: 24,
                fontWeight: FontWeight.w800,
                color: AppColors.textPrimary,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              _isRegister
                  ? 'Start building healthier circadian habits tonight'
                  : 'Sign in to monitor and improve your sleep quality',
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 13.5,
              ),
            ),
            const SizedBox(height: 18),
            Container(
              padding: const EdgeInsets.all(4),
              decoration: BoxDecoration(
                color: AppColors.bgBase,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: AppColors.borderSubtle),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: _TabPill(
                      label: 'Sign In',
                      active: !_isRegister,
                      onTap: () => setState(() {
                        _isRegister = false;
                        _error = null;
                      }),
                    ),
                  ),
                  Expanded(
                    child: _TabPill(
                      label: 'Create Account',
                      active: _isRegister,
                      onTap: () => setState(() {
                        _isRegister = true;
                        _error = null;
                      }),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 18),
            if (!_isRegister) ...[
              TextField(
                controller: _loginEmailCtrl,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(
                  labelText: 'Email Address',
                  hintText: 'you@example.com',
                ),
              ),
              const SizedBox(height: 12),
              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  TextButton(
                    onPressed: _loading ? null : _forgotPassword,
                    child: const Text('Forgot password?',
                        style: TextStyle(color: AppColors.indigo, fontSize: 12.5)),
                  ),
                ],
              ),
              TextField(
                controller: _loginPwCtrl,
                obscureText: _obscureLoginPw,
                onSubmitted: (_) => _submitLogin(),
                decoration: InputDecoration(
                  labelText: 'Password',
                  hintText: 'Enter password',
                  suffixIcon: IconButton(
                    icon: Icon(
                      _obscureLoginPw
                          ? Icons.visibility_outlined
                          : Icons.visibility_off_outlined,
                      size: 18,
                    ),
                    onPressed: () =>
                        setState(() => _obscureLoginPw = !_obscureLoginPw),
                  ),
                ),
              ),
              if (_error != null) ...[
                const SizedBox(height: 12),
                Text(_error!,
                    style:
                        const TextStyle(color: AppColors.rose, fontSize: 13)),
              ],
              const SizedBox(height: 18),
              ElevatedButton(
                onPressed: _loading ? null : _submitLogin,
                child: _loading
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Text('Sign In'),
              ),
            ] else ...[
              TextField(
                controller: _regNameCtrl,
                decoration: const InputDecoration(
                  labelText: 'Full Name',
                  hintText: 'Alex Rivera',
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _regEmailCtrl,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(
                  labelText: 'Email Address',
                  hintText: 'alex@example.com',
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _regPwCtrl,
                obscureText: _obscureRegPw,
                decoration: InputDecoration(
                  labelText: 'Password (6+ characters)',
                  hintText: 'Create strong password',
                  suffixIcon: IconButton(
                    icon: Icon(
                      _obscureRegPw
                          ? Icons.visibility_outlined
                          : Icons.visibility_off_outlined,
                      size: 18,
                    ),
                    onPressed: () =>
                        setState(() => _obscureRegPw = !_obscureRegPw),
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _regHoursCtrl,
                      keyboardType:
                          const TextInputType.numberWithOptions(decimal: true),
                      decoration: const InputDecoration(
                        labelText: 'Sleep Goal (hrs)',
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: _regChronotype,
                      isExpanded: true,
                      decoration: const InputDecoration(labelText: 'Chronotype'),
                      items: const [
                        DropdownMenuItem(value: 'early', child: Text('Early Bird')),
                        DropdownMenuItem(
                            value: 'intermediate', child: Text('Intermediate')),
                        DropdownMenuItem(value: 'owl', child: Text('Night Owl')),
                      ],
                      onChanged: (v) {
                        if (v != null) setState(() => _regChronotype = v);
                      },
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => _pickTime(true),
                      icon: const Icon(Icons.bedtime_outlined, size: 16),
                      label: Text('Bed $_regBedtime'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => _pickTime(false),
                      icon: const Icon(Icons.wb_sunny_outlined, size: 16),
                      label: Text('Wake $_regWaketime'),
                    ),
                  ),
                ],
              ),
              if (_error != null) ...[
                const SizedBox(height: 12),
                Text(_error!,
                    style:
                        const TextStyle(color: AppColors.rose, fontSize: 13)),
              ],
              const SizedBox(height: 18),
              ElevatedButton(
                onPressed: _loading ? null : _submitRegister,
                child: _loading
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Text('Create Account'),
              ),
            ],
            const SizedBox(height: 16),
            const Divider(),
            const SizedBox(height: 8),
            Wrap(
              alignment: WrapAlignment.center,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                const Text('Administrator? ',
                    style:
                        TextStyle(color: AppColors.textMuted, fontSize: 13)),
                TextButton(
                  onPressed: () => context.go('/admin-login'),
                  child: const Text('Admin Login Portal →',
                      style: TextStyle(color: AppColors.amber, fontSize: 13)),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _TabPill extends StatelessWidget {
  final String label;
  final bool active;
  final VoidCallback onTap;

  const _TabPill({
    required this.label,
    required this.active,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 160),
        padding: const EdgeInsets.symmetric(vertical: 10),
        decoration: BoxDecoration(
          color: active ? AppColors.indigoStrong : Colors.transparent,
          borderRadius: BorderRadius.circular(9),
        ),
        child: Text(
          label,
          textAlign: TextAlign.center,
          style: TextStyle(
            color: active ? Colors.white : AppColors.textSecondary,
            fontWeight: FontWeight.w700,
            fontSize: 13,
          ),
        ),
      ),
    );
  }
}

class _AuthVisualPane extends StatelessWidget {
  const _AuthVisualPane();

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(24),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(24),
        child: Stack(
          fit: StackFit.expand,
          children: [
            Image.asset('assets/images/login-hero.jpg', fit: BoxFit.cover),
            Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    AppColors.bgDeep.withValues(alpha: 0.45),
                    AppColors.bgDeep.withValues(alpha: 0.90),
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(34),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Row(
                    children: [
                      _BrandLogoMark(),
                      SizedBox(width: 12),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('SleepTrack',
                              style: TextStyle(
                                  fontSize: 19, fontWeight: FontWeight.w800)),
                          Text('Circadian Intelligence',
                              style: TextStyle(
                                  color: AppColors.textSecondary, fontSize: 12)),
                        ],
                      ),
                    ],
                  ),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const PillBadge(
                        text: 'Sleep Monitoring & Quality Suite',
                        tone: PillTone.teal,
                      ),
                      const SizedBox(height: 16),
                      const Text(
                        'Master Your Night.\nTransform Your Morning.',
                        style: TextStyle(
                          fontSize: 34,
                          height: 1.15,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      const SizedBox(height: 12),
                      const Text(
                        'Track ultradian sleep cycles, uncover hidden lifestyle correlations, simulate habit improvements, and drift off with offline soundscapes.',
                        style: TextStyle(
                            color: AppColors.textSecondary, fontSize: 14.5),
                      ),
                      const SizedBox(height: 24),
                      GlassCard(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 18, vertical: 14),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceAround,
                          children: const [
                            _PreviewStat(
                                label: 'Sleep Score',
                                val: '91',
                                color: AppColors.teal),
                            _PreviewStat(
                                label: 'Actual Rest',
                                val: '7h 48m',
                                color: AppColors.textPrimary),
                            _PreviewStat(
                                label: 'Efficiency',
                                val: '94.5%',
                                color: AppColors.indigo),
                            _PreviewStat(
                                label: 'Deep + REM',
                                val: '46%',
                                color: AppColors.amber),
                          ],
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _MobileAuthHeader extends StatelessWidget {
  const _MobileAuthHeader();

  @override
  Widget build(BuildContext context) {
    return const Column(
      children: [
        _BrandLogoMark(),
        SizedBox(height: 10),
        Text(
          'SleepTrack',
          style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800),
        ),
        SizedBox(height: 4),
        Text(
          'Circadian Sleep Intelligence • Cloud Synced',
          style: TextStyle(color: AppColors.textSecondary, fontSize: 12.5),
        ),
      ],
    );
  }
}

class _BrandLogoMark extends StatelessWidget {
  const _BrandLogoMark();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 42,
      height: 42,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(12),
        gradient: const LinearGradient(
          colors: [AppColors.indigoStrong, AppColors.teal],
        ),
      ),
      child: const Center(
        child: Text('☾', style: TextStyle(fontSize: 20, color: Colors.white)),
      ),
    );
  }
}

class _PreviewStat extends StatelessWidget {
  final String label;
  final String val;
  final Color color;

  const _PreviewStat({
    required this.label,
    required this.val,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(label,
            style: const TextStyle(color: AppColors.textMuted, fontSize: 11)),
        const SizedBox(height: 4),
        Text(val,
            style: TextStyle(
                color: color, fontSize: 16, fontWeight: FontWeight.w800)),
      ],
    );
  }
}
