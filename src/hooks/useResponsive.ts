import { Platform, useWindowDimensions } from 'react-native';

const BASE_WIDTH = 375;
const BASE_HEIGHT = 812;

export interface ResponsiveMetrics {
  width: number;
  height: number;
  isSmallPhone: boolean;
  isCompactHeight: boolean;
  isTablet: boolean;
  isLandscape: boolean;
  isTabletPortrait: boolean;
  isTabletLandscape: boolean;
  numColumns: number;
  horizontalPadding: number;
  contentMaxWidth: number;
  /**
   * Scales a size designed at 375 px width, clamped to [0.86, 1.15].
   * Never use static Dimensions.get() — always call this inside a component.
   */
  scale: (size: number) => number;
  /**
   * Moderate scale: applies a fraction of the full scale so text/icons don't
   * grow as aggressively as layout containers.
   * moderateScale(size, 0.5) is a common sweet-spot.
   */
  moderateScale: (size: number, factor?: number) => number;
  /** Vertical scale clamped to [0.88, 1.12] based on 812 px reference height. */
  vScale: (size: number) => number;
}

export function useResponsive(): ResponsiveMetrics {
  const { width, height } = useWindowDimensions();
  const minDim = Math.min(width, height);
  const isSmallPhone = width < 360;
  const isCompactHeight = height < 680;
  const isTablet = minDim >= 600 || width >= 768;
  const isLandscape = width > height;
  const isTabletPortrait = isTablet && !isLandscape;
  const isTabletLandscape = isTablet && isLandscape;

  const numColumns = isTablet
    ? width >= 900
      ? 3
      : 2
    : 1;

  // Horizontal scale factor clamped so layout stays sane on 360 dp and tablets
  const rawRatio = width / BASE_WIDTH;
  const clampedRatio = Math.min(1.15, Math.max(0.86, rawRatio));

  // Vertical scale factor
  const vRaw = height / BASE_HEIGHT;
  const vClamped = Math.min(1.12, Math.max(0.88, vRaw));

  const scale = (size: number) => Math.round(size * clampedRatio);
  const moderateScale = (size: number, factor = 0.5) =>
    Math.round(size + (scale(size) - size) * factor);

  return {
    width,
    height,
    isSmallPhone,
    isCompactHeight,
    isTablet,
    isLandscape,
    isTabletPortrait,
    isTabletLandscape,
    numColumns,
    horizontalPadding: isSmallPhone ? 14 : isTablet ? 24 : 18,
    contentMaxWidth:
      Platform.OS === 'web' && width > 768 ? Math.min(width, 960) : width,
    scale,
    moderateScale,
    vScale: (size: number) => Math.round(size * vClamped),
  };
}
