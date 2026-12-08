import { Platform } from 'react-native';

/**
 * Keepsake Design System Tokens
 * Palette: Warm archival paper, deep charcoal ink, antique bronze & muted botanical sage.
 * Designed for calm, editorial clarity with generous negative space.
 */
export const colors = {
  background: '#FAF8F5',
  surface: '#FFFFFF',
  surfaceSubtle: '#F3EFE9',
  surfaceMuted: '#EAE4DB',

  inkPrimary: '#1C1B18',
  inkSecondary: '#5C5850',
  inkMuted: '#8B857B',
  inkInverse: '#FAF8F5',

  accent: '#8C6D46', // Warm antique bronze
  accentSoft: '#F2EADF',
  accentPressed: '#725736',

  sage: '#4A6B5D', // Ready / unlocked calm accent
  sageSoft: '#E7EFEA',

  terracotta: '#A94E3E', // Destructive / error
  terracottaSoft: '#F8EAE7',

  border: '#E6E0D6',
  borderSubtle: '#EFEAE2',

  overlay: 'rgba(28, 27, 24, 0.45)',
} as const;

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radii = {
  sm: 8,
  md: 14,
  lg: 20,
  pill: 999,
} as const;

const serifFont = Platform.select({
  ios: 'Georgia',
  android: 'serif',
  default: 'Georgia',
});

const sansFont = Platform.select({
  ios: 'System',
  android: 'sans-serif',
  default: 'System',
});

export const typography = {
  quoteDisplay: {
    fontFamily: serifFont,
    fontSize: 26,
    lineHeight: 38,
    letterSpacing: -0.2,
    fontWeight: '400' as const,
  },
  letterBody: {
    fontFamily: serifFont,
    fontSize: 18,
    lineHeight: 30,
    letterSpacing: 0,
    fontWeight: '400' as const,
  },
  titleLarge: {
    fontFamily: serifFont,
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: -0.3,
    fontWeight: '400' as const,
  },
  titleMedium: {
    fontFamily: serifFont,
    fontSize: 21,
    lineHeight: 28,
    letterSpacing: -0.1,
    fontWeight: '400' as const,
  },
  heading: {
    fontFamily: sansFont,
    fontSize: 17,
    lineHeight: 24,
    letterSpacing: -0.1,
    fontWeight: '600' as const,
  },
  body: {
    fontFamily: sansFont,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400' as const,
  },
  bodyMedium: {
    fontFamily: sansFont,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500' as const,
  },
  caption: {
    fontFamily: sansFont,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400' as const,
  },
  overline: {
    fontFamily: sansFont,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 1.2,
    fontWeight: '600' as const,
    textTransform: 'uppercase' as const,
  },
} as const;

export const shadows = {
  subtle: Platform.select({
    ios: {
      shadowColor: '#1C1B18',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 10,
    },
    android: {
      elevation: 1,
    },
    default: {},
  }),
  lifted: Platform.select({
    ios: {
      shadowColor: '#1C1B18',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.08,
      shadowRadius: 18,
    },
    android: {
      elevation: 3,
    },
    default: {},
  }),
} as const;
