export const Colors = {
  background: '#FAF7F2',
  surface: '#FFFFFF',
  surfaceSoft: '#F6F2EC',
  surfaceCardMuted: '#F2ECE4',
  primary: '#C8502E', // Warm terracotta matching screenshot hero
  primaryDark: '#AB3E1F',
  primaryLight: '#FDF1EC',
  primarySoftBorder: '#F6D2C4',
  
  // Specific filter pill active colors
  pillBudget: '#C8502E', // Terracotta
  pillTime: '#2E6044',   // Forest green
  pillSkill: '#333F48',  // Slate charcoal
  pillInactiveBg: '#F3EFEA',
  pillInactiveBorder: '#E6DFD5',
  
  accentGreen: '#2E6044',
  accentGreenLight: '#EDF5F0',
  accentGreenDark: '#204732',
  
  textCharcoal: '#1A1F1D',
  textSecondary: '#5C6460',
  textMuted: '#8C9490',
  
  borderWarm: '#EFEAE3',
  borderSoft: '#F5F0EA',
  
  tagBudget: '#C8502E',
  tagTime: '#2E6044',
  tagSkill: '#333F48',
  
  mistakeBg: '#FEF2F2',
  mistakeBorder: '#FECACA',
  mistakeText: '#991B1B',
  
  white: '#FFFFFF',
  black: '#000000',
  shadowColor: '#281E14',
  danger: '#DC2626',
  success: '#2E6044',
};

export const Typography = {
  fontFamilyRegular: 'System',
  fontFamilyMedium: 'System',
  fontFamilyBold: 'System',
};

export const Shadows = {
  card: {
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  hero: {
    shadowColor: '#C8502E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 4,
  },
  popover: {
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
  },
  subtle: {
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
};
