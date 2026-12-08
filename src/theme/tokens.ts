import { Platform } from 'react-native';

/**
 * Keepsake Design System Tokens
 * Palette: Warm archival paper, deep charcoal ink, antique bronze & muted botanical sage.
 * Designed for calm, editorial clarity with generous negative space.
 */
export const colors = {
  background: '#F8F4ED',
  surface: '#FFFFFF',
  surfaceSubtle: '#F1EBE1',
  surfaceMuted: '#E7DFD1',

  inkPrimary: '#1C1B18',
  inkSecondary: '#5C5850',
  inkMuted: '#8B857B',
  inkInverse: '#FBF8F2',

  accent: '#8C6638', // Warm antique bronze
  accentSoft: '#F3E9D8',
  gold: '#C9A268', // Highlight gold for ornaments on dark surfaces
  goldSoft: '#E6D3AE',
  accentPressed: '#725736',

  sage: '#4A6B5D', // Ready / unlocked calm accent
  sageSoft: '#E7EFEA',

  terracotta: '#A94E3E', // Destructive / error
  terracottaSoft: '#F8EAE7',

  border: '#E3DACA',
  borderSubtle: '#ECE5D8',

  night: '#17130F', // Deep ink for hero surfaces
  nightRaised: '#2A2219',

  overlay: 'rgba(28, 27, 24, 0.45)',
} as const;

/** Gradient stops for expo-linear-gradient (hero cards, primary actions, premium surfaces). */
export const gradients = {
  hero: ['#2E251B', '#17130F'] as const,
  heroGlow: ['rgba(201,162,104,0.28)', 'rgba(201,162,104,0)'] as const,
  primary: ['#2A2219', '#14110D'] as const,
  gold: ['#D2AE74', '#A67C42'] as const,
  paper: ['#FBF8F2', '#F4EEE3'] as const,
  sage: ['#5B7F70', '#3F5E50'] as const,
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

/**
 * Custom fonts are loaded in app/_layout.tsx via @expo-google-fonts.
 * Display: Playfair Display (editorial serif). UI: Inter.
 */
export const fonts = {
  serif: 'PlayfairDisplay_400Regular',
  serifMedium: 'PlayfairDisplay_500Medium',
  serifItalic: 'PlayfairDisplay_400Regular_Italic',
  sans: 'Inter_400Regular',
  sansMedium: 'Inter_500Medium',
  sansSemibold: 'Inter_600SemiBold',
} as const;

const serifFont = fonts.serif;

export const typography = {
  quoteDisplay: {
    fontFamily: fonts.serif,
    fontSize: 27,
    lineHeight: 40,
    letterSpacing: -0.2,
  },
  letterBody: {
    fontFamily: fonts.serif,
    fontSize: 18,
    lineHeight: 31,
  },
  titleLarge: {
    fontFamily: fonts.serifMedium,
    fontSize: 30,
    lineHeight: 38,
    letterSpacing: -0.4,
  },
  titleMedium: {
    fontFamily: fonts.serifMedium,
    fontSize: 22,
    lineHeight: 30,
    letterSpacing: -0.2,
  },
  heading: {
    fontFamily: fonts.sansSemibold,
    fontSize: 16,
    lineHeight: 23,
    letterSpacing: -0.1,
  },
  body: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 23,
  },
  bodyMedium: {
    fontFamily: fonts.sansMedium,
    fontSize: 15,
    lineHeight: 22,
  },
  caption: {
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 19,
  },
  overline: {
    fontFamily: fonts.sansSemibold,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 1.6,
    textTransform: 'uppercase' as const,
  },
} as const;

export const shadows = {
  subtle: Platform.select({
    ios: {
      shadowColor: '#1C1B18',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 14,
    },
    android: {
      elevation: 1,
    },
    default: { boxShadow: '0 4px 14px rgba(28,27,24,0.06)' },
  }),
  lifted: Platform.select({
    ios: {
      shadowColor: '#1C1B18',
      shadowOffset: { width: 0, height: 14 },
      shadowOpacity: 0.16,
      shadowRadius: 28,
    },
    android: {
      elevation: 3,
    },
    default: { boxShadow: '0 14px 28px rgba(28,27,24,0.16)' },
  }),
} as const;
