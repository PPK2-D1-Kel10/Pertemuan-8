import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import { academicTheme } from './theme';

export const screenStyles = StyleSheet.create<{
  content: ViewStyle;
  column: ViewStyle;
  card: ViewStyle;
}>({
  content: { flexGrow: 1, alignItems: 'center', padding: academicTheme.spacing.xl },
  column: { width: '100%', maxWidth: 720, gap: academicTheme.spacing.lg },
  card: {
    padding: academicTheme.spacing.xl,
    gap: academicTheme.spacing.sm,
    borderRadius: academicTheme.radius.lg,
    backgroundColor: academicTheme.surface,
    borderWidth: 1,
    borderColor: academicTheme.border,
  },
});

export const loginStyles = StyleSheet.create<{
  page: ViewStyle;
  content: ViewStyle;
  card: ViewStyle;
  mark: ViewStyle;
  markText: TextStyle;
  eyebrow: TextStyle;
  title: TextStyle;
  subtitle: TextStyle;
  form: ViewStyle;
  field: ViewStyle;
  label: TextStyle;
  input: TextStyle;
  passwordRow: ViewStyle;
  passwordInput: TextStyle;
  toggle: ViewStyle;
  toggleText: TextStyle;
  message: TextStyle;
  button: ViewStyle;
  pressed: ViewStyle;
  buttonText: TextStyle;
  footer: TextStyle;
  caption: TextStyle;
}>({
  page: { flex: 1, backgroundColor: academicTheme.background },
  content: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 24 },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: academicTheme.surface,
    borderRadius: 16,
    padding: 28,
    borderWidth: 1,
    borderColor: academicTheme.border,
  },
  mark: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: academicTheme.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  markText: { color: academicTheme.surface, fontSize: 28, fontWeight: '700' },
  eyebrow: {
    color: academicTheme.primary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
    marginBottom: 10,
  },
  title: { color: academicTheme.text, fontSize: 28, fontWeight: '700', marginBottom: 10 },
  subtitle: { color: academicTheme.textSecondary, fontSize: 14, lineHeight: 22 },
  form: { marginTop: 28, gap: 20 },
  field: { gap: 8 },
  label: { color: academicTheme.text, fontSize: 14, fontWeight: '600' },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: academicTheme.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: academicTheme.text,
    fontSize: 14,
    backgroundColor: academicTheme.surface,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: academicTheme.borderStrong,
    borderRadius: 12,
    backgroundColor: academicTheme.surface,
  },
  passwordInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: academicTheme.text,
    fontSize: 14,
  },
  toggle: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 12 },
  toggleText: { color: academicTheme.primary, fontSize: 12, fontWeight: '600' },
  message: { color: academicTheme.error, fontSize: 13, lineHeight: 20 },
  button: {
    minHeight: 50,
    borderRadius: 12,
    backgroundColor: academicTheme.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pressed: { opacity: 0.85 },
  buttonText: { color: academicTheme.surface, fontSize: 15, fontWeight: '700' },
  footer: {
    color: academicTheme.textSecondary,
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 24,
  },
  caption: { color: academicTheme.textSecondary, fontSize: 12 },
});
