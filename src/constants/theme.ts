export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceSoft: string;
  surfaceCardMuted: string;
  border: string;
  borderWarm: string;
  borderSoft: string;

  textPrimary: string;
  textCharcoal: string;
  textSecondary: string;
  textMuted: string;

  primary: string;
  primaryDark: string;
  primarySoft: string;
  primaryLight: string;
  primarySoftBorder: string;

  pillBudget: string;
  pillTime: string;
  pillSkill: string;
  pillInactiveBg: string;
  pillInactiveBorder: string;

  accentGreen: string;
  accentGreenLight: string;
  accentGreenDark: string;
  success: string;
  successText: string;
  successSoft: string;
  successBorder: string;
  successOnFill: string;

  warning: string;
  warningSoft: string;

  tabBarBg: string;
  webOuterBg: string;
  overlay: string;

  tagBudget: string;
  tagTime: string;
  tagSkill: string;

  mistakeBg: string;
  mistakeBorder: string;
  mistakeText: string;

  white: string;
  black: string;
  shadowColor: string;
  danger: string;
}

export const LightColors: ThemeColors = {
  background: '#FAF6F0',
  surface: '#FFFFFF',
  surfaceElevated: '#F3ECE2',
  surfaceSoft: '#F3ECE2',
  surfaceCardMuted: '#EFE7DC',
  border: '#E6DDD0',
  borderWarm: '#E6DDD0',
  borderSoft: '#F0E9DF',

  textPrimary: '#2A1F18',
  textCharcoal: '#2A1F18',
  textSecondary: '#6E5D52',
  textMuted: '#9A8A7E',

  primary: '#E05A2B',
  primaryDark: '#B8431B',
  primarySoft: '#FDECE4',
  primaryLight: '#FDECE4',
  primarySoftBorder: '#F6D2C4',

  pillBudget: '#E05A2B',
  pillTime: '#2E7D4F',
  pillSkill: '#333F48',
  pillInactiveBg: '#F3ECE2',
  pillInactiveBorder: '#E6DDD0',

  accentGreen: '#2E7D4F',
  accentGreenLight: '#E8F5EE',
  accentGreenDark: '#1E5B38',
  success: '#2E7D4F',
  successText: '#2E7D4F',
  successSoft: '#E8F5EE',
  successBorder: 'rgba(46, 125, 79, 0.25)',
  successOnFill: '#FFFFFF',

  warning: '#D97706',
  warningSoft: '#FEF3C7',

  tabBarBg: '#FFFFFF',
  webOuterBg: '#EFEAE2',
  overlay: 'rgba(26, 20, 16, 0.45)',

  tagBudget: '#E05A2B',
  tagTime: '#2E7D4F',
  tagSkill: '#333F48',

  mistakeBg: '#FEF2F2',
  mistakeBorder: '#FECACA',
  mistakeText: '#991B1B',

  white: '#FFFFFF',
  black: '#000000',
  shadowColor: '#281E14',
  danger: '#DC2626',
};

export const DarkColors: ThemeColors = {
  background: '#151210',
  surface: '#211C19',
  surfaceElevated: '#2C2521',
  surfaceSoft: '#2C2521',
  surfaceCardMuted: '#26201C',
  border: '#382F2A',
  borderWarm: '#382F2A',
  borderSoft: '#2E2722',

  textPrimary: '#F5EFEA',
  textCharcoal: '#F5EFEA',
  textSecondary: '#B8ABA0',
  textMuted: '#85776D',

  primary: '#F26B3A',
  primaryDark: '#D95425',
  primarySoft: '#3A2218',
  primaryLight: '#3A2218',
  primarySoftBorder: '#5C3424',

  pillBudget: '#F26B3A',
  pillTime: '#22C55E',
  pillSkill: '#475569',
  pillInactiveBg: '#2C2521',
  pillInactiveBorder: '#382F2A',

  accentGreen: '#39FF88',
  accentGreenLight: '#122B1D',
  accentGreenDark: '#4ADE80',
  success: '#39FF88',
  successText: '#4ADE80',
  successSoft: '#122B1D',
  successBorder: 'rgba(34, 197, 94, 0.4)',
  successOnFill: '#0B1F14',

  warning: '#FBBF24',
  warningSoft: '#382610',

  tabBarBg: '#1B1714',
  webOuterBg: '#0D0B0A',
  overlay: 'rgba(0, 0, 0, 0.68)',

  tagBudget: '#F26B3A',
  tagTime: '#4ADE80',
  tagSkill: '#475569',

  mistakeBg: '#3A1C1C',
  mistakeBorder: '#6B2C2C',
  mistakeText: '#FCA5A5',

  white: '#FFFFFF',
  black: '#000000',
  shadowColor: '#000000',
  danger: '#F87171',
};

// Default export alias for static/legacy references
export const Colors = LightColors;

export const Typography = {
  fontFamilyRegular: 'System',
  fontFamilyMedium: 'System',
  fontFamilyBold: 'System',
};

export function createShadows(colors: ThemeColors, isDark: boolean) {
  return {
    card: {
      shadowColor: colors.shadowColor,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.28 : 0.04,
      shadowRadius: 6,
      elevation: isDark ? 2 : 1,
    },
    hero: {
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.25 : 0.15,
      shadowRadius: 12,
      elevation: 4,
    },
    popover: {
      shadowColor: colors.shadowColor,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: isDark ? 0.45 : 0.12,
      shadowRadius: 16,
      elevation: 6,
    },
    subtle: {
      shadowColor: colors.shadowColor,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0.2 : 0.03,
      shadowRadius: 3,
      elevation: 1,
    },
  };
}

export const Shadows = createShadows(LightColors, false);
