import { StyleSheet, Text, View } from 'react-native';
import { academicTheme } from '@/styles/theme';
import { getSessionStatusLabel, type SessionStatus } from '@/types';

export function SessionStatusBadge({ status }: { status: SessionStatus | string }) {
  const label = getSessionStatusLabel(status);
  const style =
    label === 'Berlangsung'
      ? styles.open
      : label === 'Selesai'
        ? styles.closed
        : styles.scheduled;

  return (
    <View style={[styles.badge, style]}>
      <View style={[styles.dot, { backgroundColor: style.color }]} />
      <Text style={[styles.text, { color: style.color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
  },
  scheduled: {
    backgroundColor: academicTheme.warningSoft,
    borderColor: academicTheme.warningBorder,
    color: academicTheme.warning,
  },
  open: {
    backgroundColor: academicTheme.successSoft,
    borderColor: academicTheme.successBorder,
    color: academicTheme.success,
  },
  closed: {
    backgroundColor: academicTheme.surfaceMuted,
    borderColor: academicTheme.border,
    color: academicTheme.textSecondary,
  },
  dot: { width: 7, height: 7, borderRadius: 999 },
  text: { fontSize: 12, fontWeight: '700' },
});
