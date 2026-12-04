import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Mask, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsive } from '../../hooks/useResponsive';
import { ThemeColors } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';

export type SpotlightTargetKey =
  | 'kusina'
  | 'decide'
  | 'pantry'
  | 'plano'
  | 'favorites';

export interface SpotlightRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SpotlightStepConfig {
  key: SpotlightTargetKey;
  badge: string;
  title: string;
  description: string;
  emoji: string;
}

export interface SpotlightTourProps {
  visible: boolean;
  /** Refs attached to Kusina, Decide, Pantry, Plano, and Favorites tab views */
  targets: Partial<Record<SpotlightTargetKey, React.RefObject<any>>>;
  /** Optional callback to switch the active underlying tab as the user advances */
  onStepFocus?: (targetKey: SpotlightTargetKey) => void;
  onComplete: () => void;
  onSkip?: () => void;
}

const TOUR_STEPS: SpotlightStepConfig[] = [
  {
    key: 'kusina',
    badge: 'STEP 1 OF 5',
    title: 'Kusina Home',
    description:
      'Your daily home dashboard with time-of-day ulam picks, your cooking activity graph, and quick shortcuts to every tool.',
    emoji: '🏠',
  },
  {
    key: 'decide',
    badge: 'STEP 2 OF 5',
    title: 'Decide My Ulam',
    description:
      'Stuck on “Anong ulam?” Filter recipes by budget (Under ₱150, ₱150 – ₱300, ₱300+), prep time, and skill level, or tap Pick My Ulam for an instant pick.',
    emoji: '🍲',
  },
  {
    key: 'pantry',
    badge: 'STEP 3 OF 5',
    title: 'Pantry Match',
    description:
      'Check off what is already in your ref or cupboard—or add custom items—to immediately see which Filipino recipes you can cook right now.',
    emoji: '🧺',
  },
  {
    key: 'plano',
    badge: 'STEP 4 OF 5',
    title: 'Plano & Palengke List',
    description:
      'Plan your 7-day Almusal, Tanghalian (or Baon), and Hapunan—or tap Auto-Fill My Week—and get an auto-generated Palengke shopping list.',
    emoji: '📅',
  },
  {
    key: 'favorites',
    badge: 'STEP 5 OF 5',
    title: 'Saved & Cooking Log',
    description:
      'Bookmark your go-to lutong bahay hits and track your cooking history for one-tap offline access anytime.',
    emoji: '❤️',
  },
];

const OVERLAY_COLOR = 'rgba(24, 16, 11, 0.78)';
const PADDING = 6;
const CUTOUT_RADIUS = 14;

const AnimatedRect = Animated.createAnimatedComponent(Rect);

export const SpotlightTour: React.FC<SpotlightTourProps> = ({
  visible,
  targets,
  onStepFocus,
  onComplete,
  onSkip,
}) => {
  const { width: windowWidth, height: windowHeight, isSmallPhone } = useResponsive();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const rootRef = useRef<View>(null);

  const [stepIndex, setStepIndex] = useState<number>(0);
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
    width: windowWidth,
    height: windowHeight,
  });
  const containerWidth = containerSize.width;
  const containerHeight = containerSize.height;
  const [cachedRects, setCachedRects] = useState<
    Partial<Record<SpotlightTargetKey, SpotlightRect>>
  >({});

  // Reanimated shared values for 60fps UI-thread spotlight & pulse
  const spotX = useSharedValue(windowWidth / 2 - 36);
  const spotY = useSharedValue(windowHeight - 80);
  const spotW = useSharedValue(72);
  const spotH = useSharedValue(56);
  const pulseScale = useSharedValue(1);

  const currentStep = TOUR_STEPS[stepIndex];
  const rect = cachedRects[currentStep.key] ?? null;

  // Sync initial tab focus & pulse loop on UI thread
  useEffect(() => {
    if (!visible) {
      setStepIndex(0);
      setCachedRects({});
      return;
    }

    onStepFocus?.(TOUR_STEPS[0].key);
    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.04, { duration: 900 }),
        withTiming(1, { duration: 900 })
      ),
      -1,
      true
    );
  }, [visible, pulseScale, onStepFocus]);

  // Cache all 5 tab target coordinates once on initial layout
  const measureAllTargetsOnce = useCallback(() => {
    const keys: SpotlightTargetKey[] = [
      'kusina',
      'decide',
      'pantry',
      'plano',
      'favorites',
    ];

    const measureWithOffset = (rx: number, ry: number) => {
      const androidStatusOffset =
        Platform.OS === 'android' ? StatusBar.currentHeight ?? insets.top : 0;

      keys.forEach((key) => {
        const targetRef = targets[key];
        if (targetRef?.current && typeof targetRef.current.measureInWindow === 'function') {
          targetRef.current.measureInWindow(
            (tx: number, ty: number, width: number, height: number) => {
              if (width <= 0 || height <= 0) return;
              const x = tx - rx;
              // If rootRef sits at ry = 0 on Android Edge-to-Edge while measureInWindow
              // omits status bar height (or vice versa), align using ry or status bar offset.
              const rawY = ty - ry;
              const y =
                Platform.OS === 'android' && ry === 0 && rawY < windowHeight - 160
                  ? rawY + androidStatusOffset
                  : rawY;

              const padX = Math.min(
                PADDING,
                Math.max(2, x - 2),
                Math.max(2, containerWidth - (x + width) - 2)
              );
              const ringX = x - padX;
              const ringW = width + padX * 2;
              const ringY = Math.max(2, y - PADDING);
              const ringH = Math.min(containerHeight - ringY - 2, height + PADDING * 2);

              setCachedRects((prev) => ({
                ...prev,
                [key]: { x: ringX, y: ringY, width: ringW, height: ringH },
              }));
            }
          );
        }
      });
    };

    if (rootRef.current && typeof rootRef.current.measureInWindow === 'function') {
      rootRef.current.measureInWindow((rx: number, ry: number) => {
        measureWithOffset(rx, ry);
      });
    } else {
      measureWithOffset(0, 0);
    }
  }, [insets.top, targets, containerHeight, containerWidth]);

  useEffect(() => {
    if (!visible) return;
    setCachedRects({});
    const tid = setTimeout(() => {
      requestAnimationFrame(() => measureAllTargetsOnce());
    }, 180);
    return () => clearTimeout(tid);
  }, [visible, windowWidth, windowHeight, containerWidth, containerHeight, measureAllTargetsOnce]);

  useEffect(() => {
    if (!rect) return;
    spotX.value = withSpring(rect.x, { damping: 20, stiffness: 220 });
    spotY.value = withSpring(rect.y, { damping: 20, stiffness: 220 });
    spotW.value = withSpring(rect.width, { damping: 20, stiffness: 220 });
    spotH.value = withSpring(rect.height, { damping: 20, stiffness: 220 });
  }, [rect, spotH, spotW, spotX, spotY]);

  const animatedMaskProps = useAnimatedProps(() => ({
    x: spotX.value,
    y: spotY.value,
    width: spotW.value,
    height: spotH.value,
  }));

  const animatedRingStyle = useAnimatedStyle(() => ({
    top: spotY.value,
    left: spotX.value,
    width: spotW.value,
    height: spotH.value,
    transform: [{ scale: pulseScale.value }],
  }));

  if (!visible) return null;

  const goToStep = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(TOUR_STEPS.length - 1, nextIdx));
    onStepFocus?.(TOUR_STEPS[clamped].key);
    setStepIndex(clamped);
  };

  const handleNext = () => {
    if (stepIndex < TOUR_STEPS.length - 1) {
      goToStep(stepIndex + 1);
    } else {
      onComplete();
    }
  };

  const handleBack = () => {
    if (stepIndex > 0) {
      goToStep(stepIndex - 1);
    }
  };

  const handleSkip = () => {
    if (onSkip) {
      onSkip();
    } else {
      onComplete();
    }
  };

  const isTargetInLowerHalf = rect ? rect.y > containerHeight * 0.5 : true;
  const tooltipPositionStyle = rect
    ? isTargetInLowerHalf
      ? { bottom: Math.max(insets.bottom + 16, containerHeight - rect.y + 14) }
      : {
          top: Math.min(
            containerHeight - 250 - insets.bottom,
            Math.max(insets.top + 12, rect.y + rect.height + 14)
          ),
        }
    : { bottom: Math.max(insets.bottom + 96, 110) };

  const sideMargin = isSmallPhone ? 24 : 32;
  const cardMaxWidth = Math.min(420, containerWidth - 32);
  const tooltipWidth = Math.min(cardMaxWidth, containerWidth - sideMargin);
  const tooltipLeft = (containerWidth - tooltipWidth) / 2;
  const targetCenterX = rect ? rect.x + rect.width / 2 : containerWidth / 2;
  const pointerLeftInCard = Math.max(
    16,
    Math.min(tooltipWidth - 28, targetCenterX - tooltipLeft - 7)
  );

  return (
    <View
      ref={rootRef}
      collapsable={false}
      pointerEvents="box-none"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width > 0 && height > 0) {
          setContainerSize((prev) =>
            prev.width === width && prev.height === height ? prev : { width, height }
          );
        }
      }}
      style={[StyleSheet.absoluteFill, styles.root]}
    >
      {/* SVG Mask Dimmed Backdrop with Rounded Cutout (no corner bleed) */}
      <View pointerEvents="auto" style={StyleSheet.absoluteFill}>
        <Svg width={containerWidth} height={containerHeight}>
          <Defs>
            <Mask id="spotlight-mask">
              <Rect x="0" y="0" width={containerWidth} height={containerHeight} fill="white" />
              {rect && (
                <AnimatedRect
                  animatedProps={animatedMaskProps}
                  rx={CUTOUT_RADIUS}
                  ry={CUTOUT_RADIUS}
                  fill="black"
                />
              )}
            </Mask>
          </Defs>
          <Rect
            x="0"
            y="0"
            width={containerWidth}
            height={containerHeight}
            fill={OVERLAY_COLOR}
            mask="url(#spotlight-mask)"
          />
        </Svg>
      </View>

      {/* Pulsing Terracotta Spotlight Ring */}
      {rect && (
        <Animated.View
          pointerEvents="none"
          style={[styles.highlightRing, animatedRingStyle]}
        />
      )}

      {/* Centered & Responsive Floating Coach-Mark Tooltip Card */}
      <View
        pointerEvents="box-none"
        style={[
          styles.tooltipWrapper,
          { left: sideMargin / 2, right: sideMargin / 2 },
          tooltipPositionStyle,
        ]}
      >
        <Animated.View
          key={currentStep.key}
          entering={FadeIn.duration(180)}
          style={[
            styles.tooltipCard,
            {
              maxWidth: cardMaxWidth,
              padding: isSmallPhone ? 14 : 18,
            },
          ]}
        >
          <View style={styles.tooltipHeader}>
            <View style={styles.badgePill}>
              <Text style={styles.badgeText}>{currentStep.badge}</Text>
            </View>
            <TouchableOpacity
              onPress={handleSkip}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.skipLabel}>Skip Tour</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.titleRow}>
            <Text style={[styles.stepEmoji, isSmallPhone && { fontSize: 19 }]}>
              {currentStep.emoji}
            </Text>
            <Text style={[styles.title, isSmallPhone && { fontSize: 17 }]}>
              {currentStep.title}
            </Text>
          </View>

          <Text
            style={[
              styles.description,
              isSmallPhone && { fontSize: 13, lineHeight: 19, marginBottom: 12 },
            ]}
          >
            {currentStep.description}
          </Text>

          <View style={styles.footerRow}>
            <View style={styles.dotsRow}>
              {TOUR_STEPS.map((s, idx) => (
                <View
                  key={s.key}
                  style={[styles.dot, idx === stepIndex && styles.dotActive]}
                />
              ))}
            </View>

            <View style={styles.btnGroup}>
              {stepIndex > 0 && (
                <TouchableOpacity onPress={handleBack} style={styles.backBtn}>
                  <Text style={styles.backBtnText}>Back</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={handleNext}
                style={styles.nextBtn}
                activeOpacity={0.85}
              >
                <Text style={styles.nextBtnText}>
                  {stepIndex === TOUR_STEPS.length - 1 ? 'Start Cooking!' : 'Next →'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {rect && isTargetInLowerHalf && (
            <View
              pointerEvents="none"
              style={[styles.pointerDown, { left: pointerLeftInCard }]}
            />
          )}
        </Animated.View>
      </View>
    </View>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  root: {
    zIndex: 9999,
    elevation: 9999,
    overflow: 'hidden',
  },
  highlightRing: {
    position: 'absolute',
    borderRadius: CUTOUT_RADIUS,
    borderWidth: 2.5,
    borderColor: colors.primary,
    backgroundColor: 'transparent',
  },
  tooltipWrapper: {
    position: 'absolute',
    alignItems: 'center',
  },
  tooltipCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 14,
  },
  tooltipHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  badgePill: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.6,
  },
  skipLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  stepEmoji: {
    fontSize: 22,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.textPrimary,
    flex: 1,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    marginBottom: 16,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.border,
  },
  dotActive: {
    width: 18,
    backgroundColor: colors.primary,
  },
  btnGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: colors.surfaceElevated,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  nextBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: colors.primary,
  },
  nextBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.white,
  },
  pointerDown: {
    position: 'absolute',
    bottom: -7,
    width: 14,
    height: 14,
    backgroundColor: colors.surface,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
    transform: [{ rotate: '45deg' }],
  },
});
