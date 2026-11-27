import { useWindowDimensions } from 'react-native';

const BASE_WIDTH = 375;

export interface ResponsiveMetrics {
  width: number;
  height: number;
  isSmallPhone: boolean;
  isCompactHeight: boolean;
  isTablet: boolean;
  horizontalPadding: number;
  contentMaxWidth: number;
  /** Scales a base size (designed at 375px width) within [0.86, 1.15] */
  scale: (size: number) => number;
}

export function useResponsive(): ResponsiveMetrics {
  const { width, height } = useWindowDimensions();
  const isSmallPhone = width < 360;
  const isCompactHeight = height < 680;
  const isTablet = width >= 768;

  const rawRatio = width / BASE_WIDTH;
  const clampedRatio = Math.min(1.15, Math.max(0.86, rawRatio));

  return {
    width,
    height,
    isSmallPhone,
    isCompactHeight,
    isTablet,
    horizontalPadding: isSmallPhone ? 14 : isTablet ? 24 : 20,
    contentMaxWidth: Math.min(width, 540),
    scale: (size: number) => Math.round(size * clampedRatio),
  };
}
