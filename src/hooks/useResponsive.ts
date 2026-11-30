import { useWindowDimensions } from 'react-native';

const BASE_WIDTH = 375;
const BASE_HEIGHT = 812;

export interface ResponsiveMetrics {
  width: number;
  height: number;
  isSmallPhone: boolean;
  isCompactHeight: boolean;
  isTablet: boolean;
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
  const isSmallPhone = width < 360;
  const isCompactHeight = height < 680;
  const isTablet = width >= 768;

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
    horizontalPadding: isSmallPhone ? 14 : isTablet ? 28 : 20,
    // Max 540 so content is centred and not stretched on wide tablets
    contentMaxWidth: Math.min(width, 540),
    scale,
    moderateScale,
    vScale: (size: number) => Math.round(size * vClamped),
  };
}
