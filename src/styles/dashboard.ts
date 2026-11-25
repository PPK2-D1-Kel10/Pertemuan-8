import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import { academicTheme as theme } from './theme';

type ViewKeys =
  | 'page'
  | 'header'
  | 'headerInner'
  | 'iconButton'
  | 'brand'
  | 'brandIcon'
  | 'avatar'
  | 'content'
  | 'column'
  | 'row'
  | 'wrap'
  | 'card'
  | 'hero'
  | 'stats'
  | 'stat'
  | 'actions'
  | 'action'
  | 'badge'
  | 'liveBadge'
  | 'doneBadge'
  | 'pendingBadge'
  | 'errorBadge'
  | 'menuOverlay'
  | 'scrim'
  | 'drawer'
  | 'drawerTop'
  | 'menuItem'
  | 'menuActive'
  | 'divider'
  | 'grow'
  | 'button'
  | 'secondaryButton'
  | 'dangerButton'
  | 'successButton'
  | 'disabled'
  | 'pressed'
  | 'sessionHeader'
  | 'progressTrack'
  | 'progressFill'
  | 'filters'
  | 'filter'
  | 'filterActive'
  | 'notice'
  | 'success'
  | 'errorBox'
  | 'infoBox'
  | 'loginPage'
  | 'orbOne'
  | 'orbTwo'
  | 'loginContent'
  | 'glass'
  | 'loginAvatar'
  | 'loginField'
  | 'passwordRow'
  | 'toggle'
  | 'roleCard';

type TextKeys =
  | 'brandText'
  | 'small'
  | 'title'
  | 'subtitle'
  | 'sectionTitle'
  | 'cardTitle'
  | 'statNumber'
  | 'statLabel'
  | 'heroTitle'
  | 'heroText'
  | 'eyebrow'
  | 'badgeText'
  | 'liveText'
  | 'doneText'
  | 'errorBadgeText'
  | 'menuText'
  | 'menuActiveText'
  | 'buttonText'
  | 'secondaryText'
  | 'avatarText'
  | 'filterText'
  | 'filterActiveText'
  | 'noticeText'
  | 'successText'
  | 'errorText'
  | 'infoText'
  | 'loginTitle'
  | 'loginSubtitle'
  | 'loginLabel'
  | 'loginInput'
  | 'loginHint'
  | 'loginError';

const subtleShadow: ViewStyle = {
  shadowColor: '#0F172A',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.05,
  shadowRadius: 8,
  elevation: 2,
};

export const ds = StyleSheet.create<Record<ViewKeys, ViewStyle> & Record<TextKeys, TextStyle>>({
  page: { flex: 1, backgroundColor: theme.background },
  header: {
    backgroundColor: theme.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  headerInner: {
    width: '100%',
    maxWidth: 1160,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.surfaceMuted,
    borderWidth: 1,
    borderColor: theme.border,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  brandIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: { color: theme.text, fontSize: 17, fontWeight: '800', letterSpacing: -0.2 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: theme.primarySoft,
    borderWidth: 1,
    borderColor: theme.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: theme.primary, fontSize: 13, fontWeight: '800' },

  content: { padding: 16, alignItems: 'center', paddingBottom: 40 },
  column: { width: '100%', maxWidth: 1120, gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'center' },
  grow: { flex: 1, minWidth: 0 },

  title: { fontSize: 24, fontWeight: '800', color: theme.text, letterSpacing: -0.3 },
  subtitle: { fontSize: 14, lineHeight: 20, color: theme.textSecondary, marginTop: 4 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: theme.text, marginTop: 4 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: theme.text, lineHeight: 22 },
  small: { fontSize: 13, color: theme.textSecondary, lineHeight: 19 },

  card: {
    backgroundColor: theme.surface,
    padding: 20,
    borderRadius: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: theme.border,
    ...subtleShadow,
  },
  hero: {
    borderRadius: 16,
    padding: 24,
    gap: 12,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.primaryBorder,
    borderLeftWidth: 5,
    borderLeftColor: theme.primary,
    ...subtleShadow,
  },
  heroTitle: { color: theme.text, fontSize: 22, fontWeight: '800', lineHeight: 30 },
  heroText: { color: theme.textSecondary, fontSize: 14, lineHeight: 21, maxWidth: 680 },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 1.5, color: theme.primary },

  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  stat: {
    flexGrow: 1,
    flexBasis: 150,
    minWidth: 140,
    backgroundColor: theme.surface,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.border,
    gap: 8,
    ...subtleShadow,
  },
  statNumber: { color: theme.text, fontSize: 26, fontWeight: '800' },
  statLabel: { color: theme.textSecondary, fontSize: 12, fontWeight: '600', lineHeight: 17 },

  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  action: {
    flexGrow: 1,
    flexBasis: 210,
    minWidth: 180,
    padding: 16,
    borderRadius: 14,
    backgroundColor: theme.surface,
    gap: 8,
    borderWidth: 1,
    borderColor: theme.border,
    ...subtleShadow,
  },

  badge: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 999,
    alignSelf: 'flex-start',
    backgroundColor: theme.surfaceMuted,
    borderWidth: 1,
    borderColor: theme.border,
  },
  liveBadge: { backgroundColor: theme.successSoft, borderColor: theme.successBorder },
  doneBadge: { backgroundColor: theme.primarySoft, borderColor: theme.primaryBorder },
  pendingBadge: { backgroundColor: theme.warningSoft, borderColor: theme.warningBorder },
  errorBadge: { backgroundColor: theme.errorSoft, borderColor: theme.errorBorder },
  badgeText: { color: theme.warning, fontSize: 12, fontWeight: '700' },
  liveText: { color: theme.success },
  doneText: { color: theme.primary },
  errorBadgeText: { color: theme.error },

  sessionHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  menuOverlay: { flex: 1, flexDirection: 'row' },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  drawer: {
    width: 292,
    maxWidth: '85%',
    backgroundColor: theme.surface,
    height: '100%',
    padding: 20,
    gap: 16,
    borderRightWidth: 1,
    borderRightColor: theme.border,
  },
  drawerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  menuActive: { backgroundColor: theme.primarySoft, borderColor: theme.primaryBorder },
  menuText: { fontSize: 14, color: theme.textSecondary, fontWeight: '600' },
  menuActiveText: { color: theme.primary, fontWeight: '700' },
  divider: { height: 1, backgroundColor: theme.border, marginVertical: 4 },

  button: {
    minHeight: 46,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButton: {
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.borderStrong,
  },
  dangerButton: { backgroundColor: theme.error },
  successButton: { backgroundColor: theme.success },
  disabled: { opacity: 0.48 },
  pressed: { opacity: 0.8 },
  buttonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', textAlign: 'center' },
  secondaryText: { color: theme.text },

  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: theme.surfaceMuted,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.border,
  },
  progressFill: { height: 8, backgroundColor: theme.primary, borderRadius: 999 },

  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filter: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
  },
  filterActive: { backgroundColor: theme.primary, borderColor: theme.primary },
  filterText: { color: theme.textSecondary, fontSize: 13, fontWeight: '600' },
  filterActiveText: { color: '#FFFFFF' },

  notice: {
    backgroundColor: theme.warningSoft,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.warningBorder,
    gap: 6,
  },
  noticeText: { color: '#92400E', fontSize: 13, lineHeight: 20, fontWeight: '500' },

  success: {
    backgroundColor: theme.successSoft,
    padding: 14,
    borderRadius: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: theme.successBorder,
  },
  successText: { color: '#166534', fontSize: 13, lineHeight: 20, fontWeight: '600' },

  errorBox: {
    backgroundColor: theme.errorSoft,
    padding: 14,
    borderRadius: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: theme.errorBorder,
  },
  errorText: { color: '#991B1B', fontSize: 13, lineHeight: 20, fontWeight: '600' },

  infoBox: {
    backgroundColor: theme.primarySoft,
    padding: 14,
    borderRadius: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: theme.primaryBorder,
  },
  infoText: { color: '#1E40AF', fontSize: 13, lineHeight: 20, fontWeight: '500' },

  loginPage: { flex: 1, backgroundColor: theme.background },
  orbOne: { position: 'absolute', width: 0, height: 0, opacity: 0 },
  orbTwo: { position: 'absolute', width: 0, height: 0, opacity: 0 },
  loginContent: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  glass: {
    width: '100%',
    maxWidth: 440,
    padding: 28,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.surface,
    gap: 18,
    ...subtleShadow,
  },
  loginAvatar: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: theme.primarySoft,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.primaryBorder,
  },
  loginTitle: { color: theme.text, fontSize: 24, fontWeight: '800', textAlign: 'center' },
  loginSubtitle: { color: theme.textSecondary, fontSize: 14, textAlign: 'center', lineHeight: 20, marginTop: 6 },
  loginLabel: { fontSize: 13, fontWeight: '600', color: theme.text, marginBottom: 6 },
  loginField: { gap: 0 },
  loginInput: {
    color: theme.text,
    fontSize: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 46,
    minWidth: 0,
    flex: 1,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.background,
    borderWidth: 1,
    borderColor: theme.borderStrong,
    borderRadius: 12,
  },
  toggle: { paddingHorizontal: 12, minHeight: 46, justifyContent: 'center' },
  loginHint: { color: theme.textSecondary, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  loginError: {
    color: '#991B1B',
    fontSize: 13,
    lineHeight: 19,
    backgroundColor: theme.errorSoft,
    borderWidth: 1,
    borderColor: theme.errorBorder,
    padding: 12,
    borderRadius: 12,
  },
  roleCard: {
    padding: 24,
    borderRadius: 16,
    gap: 14,
    backgroundColor: theme.surface,
    flexBasis: 260,
    flexGrow: 1,
    borderWidth: 1,
    borderColor: theme.border,
    ...subtleShadow,
  },
});
