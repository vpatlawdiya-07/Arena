export const colors = {
  // Core surfaces (Obsidian Athletic Dark)
  bg: '#090D12',
  bgElevated: '#10161F',
  surface: '#141C27',
  surfaceAlt: '#1B2533',
  surfaceHighlight: '#222F40',
  border: '#253244',
  borderLight: '#314158',

  // Primary Electric Lime Accent
  accent: '#B8F21D',
  accentDark: '#8FBF10',
  accentSoft: 'rgba(184, 242, 29, 0.14)',
  accentBorder: 'rgba(184, 242, 29, 0.35)',

  // Text hierarchy
  text: '#F8FAFC',
  textSecondary: '#A3B2C7',
  textMuted: '#6D7F97',
  textInverse: '#090D12',

  // Semantic states
  success: '#22C55E',
  successSoft: 'rgba(34, 197, 94, 0.14)',
  warning: '#F59E0B',
  warningSoft: 'rgba(245, 158, 11, 0.15)',
  danger: '#EF4444',
  dangerSoft: 'rgba(239, 68, 68, 0.15)',
  info: '#38BDF8',
  infoSoft: 'rgba(56, 189, 248, 0.14)',
  purple: '#A78BFA',
  purpleSoft: 'rgba(167, 139, 250, 0.14)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 9999,
};

export const typography = {
  hero: { fontSize: 28, fontWeight: '800' as const, letterSpacing: -0.5 },
  title: { fontSize: 22, fontWeight: '700' as const, letterSpacing: -0.3 },
  heading: { fontSize: 17, fontWeight: '700' as const, letterSpacing: -0.2 },
  body: { fontSize: 15, fontWeight: '500' as const },
  bodyRegular: { fontSize: 14, fontWeight: '400' as const },
  caption: { fontSize: 12, fontWeight: '500' as const },
  micro: { fontSize: 11, fontWeight: '600' as const, letterSpacing: 0.4 },
};
