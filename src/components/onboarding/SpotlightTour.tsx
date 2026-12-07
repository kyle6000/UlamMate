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
  Easing,
  ReduceMotion,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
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
const RING_BASE_WIDTH = 80;
const RING_BASE_HEIGHT = 56;
const SPOTLIGHT_TIMING = {
  duration: 240,
  easing: Easing.out(Easing.cubic),
  reduceMotion: ReduceMotion.Never,
};
const TOOLTIP_TIMING = {
  duration: 180,
  easing: Easing.out(Easing.cubic),
  reduceMotion: ReduceMotion.Never,
};
const PULSE_TIMING = {
  duration: 900,
  easing: Easing.inOut(Easing.ease),
  reduceMotion: ReduceMotion.Never,
};

const ALL_TARGET_KEYS: SpotlightTargetKey[] = [
  'kusina',
  'decide',
  'pantry',
  'plano',
  'favorites',
];

interface SpotlightOverlayProps {
  containerWidth: number;
  containerHeight: number;
  topPanelStyle: ReturnType<typeof useAnimatedStyle>;
  bottomPanelStyle: ReturnType<typeof useAnimatedStyle>;
  leftPanelStyle: ReturnType<typeof useAnimatedStyle>;
  rightPanelStyle: ReturnType<typeof useAnimatedStyle>;
  animatedRingStyle: ReturnType<typeof useAnimatedStyle>;
  styles: ReturnType<typeof createStyles>;
}

const SpotlightOverlay = React.memo<SpotlightOverlayProps>(
  ({
    containerWidth,
    containerHeight,
    topPanelStyle,
    bottomPanelStyle,
    leftPanelStyle,
    rightPanelStyle,
    animatedRingStyle,
    styles,
  }) => {
    const basePanelSize = useMemo(
      () => ({ width: containerWidth, height: containerHeight }),
      [containerWidth, containerHeight]
    );

    return (
      <>
        {/* 4 GPU-Composited Backdrop Panels around the target cutout */}
        <View pointerEvents="auto" style={StyleSheet.absoluteFill}>
          <Animated.View style={[styles.backdropPanel, basePanelSize, topPanelStyle]} />
          <Animated.View style={[styles.backdropPanel, basePanelSize, bottomPanelStyle]} />
          <Animated.View style={[styles.backdropPanel, basePanelSize, leftPanelStyle]} />
          <Animated.View style={[styles.backdropPanel, basePanelSize, rightPanelStyle]} />
        </View>

        {/* Pulsing Terracotta Spotlight Ring (GPU transform only) */}
        <Animated.View
          pointerEvents="none"
          style={[styles.highlightRing, animatedRingStyle]}
        />
      </>
    );
  }
);

SpotlightOverlay.displayName = 'SpotlightOverlay';

interface SpotlightTooltipProps {
  step: SpotlightStepConfig;
  stepIndex: number;
  totalSteps: number;
  isSmallPhone: boolean;
  sideMargin: number;
  cardMaxWidth: number;
  tooltipPositionStyle: { top?: number; bottom?: number };
  pointerLeftInCard: number;
  showPointerDown: boolean;
  animatedTooltipStyle: ReturnType<typeof useAnimatedStyle>;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
  styles: ReturnType<typeof createStyles>;
}

const SpotlightTooltip = React.memo<SpotlightTooltipProps>(
  ({
    step,
    stepIndex,
    totalSteps,
    isSmallPhone,
    sideMargin,
    cardMaxWidth,
    tooltipPositionStyle,
    pointerLeftInCard,
    showPointerDown,
    animatedTooltipStyle,
    onNext,
    onBack,
    onSkip,
    styles,
  }) => (
    <View
      pointerEvents="box-none"
      style={[
        styles.tooltipWrapper,
        { left: sideMargin / 2, right: sideMargin / 2 },
        tooltipPositionStyle,
      ]}
    >
      <Animated.View
        renderToHardwareTextureAndroid
        style={[
          styles.tooltipCard,
          {
            maxWidth: cardMaxWidth,
            padding: isSmallPhone ? 14 : 18,
          },
          animatedTooltipStyle,
        ]}
      >
        <View style={styles.tooltipHeader}>
          <View style={styles.badgePill}>
            <Text style={styles.badgeText}>{step.badge}</Text>
          </View>
          <TouchableOpacity
            onPress={onSkip}
            delayPressIn={0}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.skipLabel}>Skip Tour</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.titleRow}>
          <Text style={[styles.stepEmoji, isSmallPhone && { fontSize: 19 }]}>
            {step.emoji}
          </Text>
          <Text style={[styles.title, isSmallPhone && { fontSize: 17 }]}>
            {step.title}
          </Text>
        </View>

        <Text
          style={[
            styles.description,
            isSmallPhone && { fontSize: 13, lineHeight: 19, marginBottom: 12 },
          ]}
        >
          {step.description}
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
              <TouchableOpacity
                onPress={onBack}
                delayPressIn={0}
                style={styles.backBtn}
              >
                <Text style={styles.backBtnText}>Back</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={onNext}
              delayPressIn={0}
              style={styles.nextBtn}
              activeOpacity={0.85}
            >
              <Text style={styles.nextBtnText}>
                {stepIndex === totalSteps - 1 ? 'Start Cooking!' : 'Next →'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {showPointerDown && (
          <View
            pointerEvents="none"
            style={[styles.pointerDown, { left: pointerLeftInCard }]}
          />
        )}
      </Animated.View>
    </View>
  )
);

SpotlightTooltip.displayName = 'SpotlightTooltip';

const SpotlightTourComponent: React.FC<SpotlightTourProps> = ({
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
  const hasMeasuredInitialRef = useRef(false);
  const cachedRectsRef = useRef<Partial<Record<SpotlightTargetKey, SpotlightRect>>>({});
  const activeKeyRef = useRef<SpotlightTargetKey>(TOUR_STEPS[0].key);

  const [stepIndex, setStepIndex] = useState<number>(0);
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
    width: windowWidth,
    height: windowHeight,
  });
  const containerWidth = containerSize.width;
  const containerHeight = containerSize.height;
  const [rect, setRect] = useState<SpotlightRect | null>(null);

  // Reanimated shared values for 60fps UI-thread spotlight, pulse, & tooltip
  const spotX = useSharedValue(windowWidth / 2 - RING_BASE_WIDTH / 2);
  const spotY = useSharedValue(windowHeight - 80);
  const spotW = useSharedValue(RING_BASE_WIDTH);
  const spotH = useSharedValue(RING_BASE_HEIGHT);
  const spotlightVisible = useSharedValue(0);
  const pulseScale = useSharedValue(1);
  const tooltipOpacity = useSharedValue(0);
  const tooltipTranslateY = useSharedValue(8);

  const currentStep = TOUR_STEPS[stepIndex];
  activeKeyRef.current = currentStep.key;

  const clampTargetRect = useCallback(
    (tx: number, ty: number, width: number, height: number, rx: number, ry: number): SpotlightRect => {
      const androidStatusOffset =
        Platform.OS === 'android' ? StatusBar.currentHeight ?? insets.top : 0;
      const x = tx - rx;
      // If rootRef sits at ry = 0 on Android Edge-to-Edge while measureInWindow
      // omits status bar height (or vice versa), align using ry or status bar offset.
      const rawY = ty - ry;
      const y =
        Platform.OS === 'android' && ry === 0 && rawY < windowHeight - 160
          ? rawY + androidStatusOffset
          : rawY;

      const minX = insets.left + 2;
      const maxX = Math.max(minX + 24, containerWidth - insets.right - 2);
      const minY = insets.top + 2;
      const maxY = Math.max(minY + 24, containerHeight - Math.max(2, insets.bottom));

      const ringX = Math.max(minX, Math.min(maxX - 24, x - PADDING));
      const ringRight = Math.min(maxX, Math.max(ringX + 24, x + width + PADDING));
      const ringW = ringRight - ringX;
      const ringY = Math.max(minY, Math.min(maxY - 24, y - PADDING));
      const ringBottom = Math.min(maxY, Math.max(ringY + 24, y + height + PADDING));
      const ringH = ringBottom - ringY;

      return { x: ringX, y: ringY, width: ringW, height: ringH };
    },
    [insets.top, insets.bottom, insets.left, insets.right, containerWidth, containerHeight, windowHeight]
  );

  // Measure a single target in the background to populate cache or correct drift
  const measureTarget = useCallback(
    (targetKey: SpotlightTargetKey, syncIfActive: boolean) => {
      const targetRef = targets[targetKey];
      if (!targetRef?.current || typeof targetRef.current.measureInWindow !== 'function') {
        return;
      }

      const measureWithRootOffset = (rx: number, ry: number) => {
        targetRef.current?.measureInWindow(
          (tx: number, ty: number, width: number, height: number) => {
            if (width <= 0 || height <= 0) return;

            const nextRect = clampTargetRect(tx, ty, width, height, rx, ry);
            const prevCached = cachedRectsRef.current[targetKey];
            const changed =
              !prevCached ||
              prevCached.x !== nextRect.x ||
              prevCached.y !== nextRect.y ||
              prevCached.width !== nextRect.width ||
              prevCached.height !== nextRect.height;

            cachedRectsRef.current[targetKey] = nextRect;

            if (!syncIfActive || activeKeyRef.current !== targetKey) return;

            if (!hasMeasuredInitialRef.current) {
              hasMeasuredInitialRef.current = true;
              spotX.value = nextRect.x;
              spotY.value = nextRect.y;
              spotW.value = nextRect.width;
              spotH.value = nextRect.height;
              spotlightVisible.value = 1;
              setRect(nextRect);
            } else if (changed) {
              spotX.value = withTiming(nextRect.x, SPOTLIGHT_TIMING);
              spotY.value = withTiming(nextRect.y, SPOTLIGHT_TIMING);
              spotW.value = withTiming(nextRect.width, SPOTLIGHT_TIMING);
              spotH.value = withTiming(nextRect.height, SPOTLIGHT_TIMING);
              setRect(nextRect);
            }
          }
        );
      };

      if (rootRef.current && typeof rootRef.current.measureInWindow === 'function') {
        rootRef.current.measureInWindow((rx: number, ry: number) => {
          measureWithRootOffset(rx, ry);
        });
      } else {
        measureWithRootOffset(0, 0);
      }
    },
    [targets, clampTargetRect, spotX, spotY, spotW, spotH, spotlightVisible]
  );

  // Measure and cache all 5 targets once on tour open / layout change so step taps are instant
  const measureAllTargets = useCallback(() => {
    const measureAllWithOffset = (rx: number, ry: number) => {
      ALL_TARGET_KEYS.forEach((key) => {
        const targetRef = targets[key];
        if (!targetRef?.current || typeof targetRef.current.measureInWindow !== 'function') {
          return;
        }
        targetRef.current.measureInWindow(
          (tx: number, ty: number, width: number, height: number) => {
            if (width <= 0 || height <= 0) return;

            const nextRect = clampTargetRect(tx, ty, width, height, rx, ry);
            cachedRectsRef.current[key] = nextRect;

            if (key === activeKeyRef.current) {
              if (!hasMeasuredInitialRef.current) {
                hasMeasuredInitialRef.current = true;
                spotX.value = nextRect.x;
                spotY.value = nextRect.y;
                spotW.value = nextRect.width;
                spotH.value = nextRect.height;
                spotlightVisible.value = 1;
              } else {
                spotX.value = withTiming(nextRect.x, SPOTLIGHT_TIMING);
                spotY.value = withTiming(nextRect.y, SPOTLIGHT_TIMING);
                spotW.value = withTiming(nextRect.width, SPOTLIGHT_TIMING);
                spotH.value = withTiming(nextRect.height, SPOTLIGHT_TIMING);
              }
              setRect((prev) =>
                prev &&
                prev.x === nextRect.x &&
                prev.y === nextRect.y &&
                prev.width === nextRect.width &&
                prev.height === nextRect.height
                  ? prev
                  : nextRect
              );
            }
          }
        );
      });
    };

    if (rootRef.current && typeof rootRef.current.measureInWindow === 'function') {
      rootRef.current.measureInWindow((rx: number, ry: number) => {
        measureAllWithOffset(rx, ry);
      });
    } else {
      measureAllWithOffset(0, 0);
    }
  }, [targets, clampTargetRect, spotX, spotY, spotW, spotH, spotlightVisible]);

  // Sync initial tab focus, pulse loop, & initial measurement when tour becomes visible
  useEffect(() => {
    if (!visible) {
      hasMeasuredInitialRef.current = false;
      cachedRectsRef.current = {};
      setStepIndex(0);
      setRect(null);
      cancelAnimation(pulseScale);
      spotlightVisible.value = 0;
      pulseScale.value = 1;
      tooltipOpacity.value = 0;
      tooltipTranslateY.value = 8;
      return;
    }

    onStepFocus?.(TOUR_STEPS[0].key);
    tooltipOpacity.value = 0;
    tooltipTranslateY.value = 8;
    tooltipOpacity.value = withTiming(1, TOOLTIP_TIMING);
    tooltipTranslateY.value = withTiming(0, TOOLTIP_TIMING);

    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.04, PULSE_TIMING),
        withTiming(1, PULSE_TIMING)
      ),
      -1,
      true,
      undefined,
      ReduceMotion.Never
    );

    measureAllTargets();

    return () => {
      cancelAnimation(pulseScale);
    };
  }, [
    visible,
    pulseScale,
    spotlightVisible,
    tooltipOpacity,
    tooltipTranslateY,
    onStepFocus,
    measureAllTargets,
  ]);

  const topPanelStyle = useAnimatedStyle(() => {
    const rh = Math.max(0, spotY.value);
    return {
      opacity: spotlightVisible.value,
      transform: [
        { translateX: 0 },
        { translateY: rh / 2 - containerHeight / 2 },
        { scaleX: 1 },
        { scaleY: rh / containerHeight },
      ],
    };
  }, [containerHeight]);

  const bottomPanelStyle = useAnimatedStyle(() => {
    const topEdge = spotY.value + spotH.value;
    const rh = Math.max(0, containerHeight - topEdge);
    return {
      opacity: spotlightVisible.value,
      transform: [
        { translateX: 0 },
        { translateY: topEdge + rh / 2 - containerHeight / 2 },
        { scaleX: 1 },
        { scaleY: rh / containerHeight },
      ],
    };
  }, [containerHeight]);

  const leftPanelStyle = useAnimatedStyle(() => {
    const rw = Math.max(0, spotX.value);
    const rh = Math.max(0, spotH.value);
    return {
      opacity: spotlightVisible.value,
      transform: [
        { translateX: rw / 2 - containerWidth / 2 },
        { translateY: spotY.value + rh / 2 - containerHeight / 2 },
        { scaleX: rw / containerWidth },
        { scaleY: rh / containerHeight },
      ],
    };
  }, [containerWidth, containerHeight]);

  const rightPanelStyle = useAnimatedStyle(() => {
    const leftEdge = spotX.value + spotW.value;
    const rw = Math.max(0, containerWidth - leftEdge);
    const rh = Math.max(0, spotH.value);
    return {
      opacity: spotlightVisible.value,
      transform: [
        { translateX: leftEdge + rw / 2 - containerWidth / 2 },
        { translateY: spotY.value + rh / 2 - containerHeight / 2 },
        { scaleX: rw / containerWidth },
        { scaleY: rh / containerHeight },
      ],
    };
  }, [containerWidth, containerHeight]);

  const animatedRingStyle = useAnimatedStyle(() => {
    const scaleX = (spotW.value / RING_BASE_WIDTH) * pulseScale.value;
    const scaleY = (spotH.value / RING_BASE_HEIGHT) * pulseScale.value;
    const translateX = spotX.value + (spotW.value - RING_BASE_WIDTH) / 2;
    const translateY = spotY.value + (spotH.value - RING_BASE_HEIGHT) / 2;
    return {
      opacity: spotlightVisible.value,
      transform: [{ translateX }, { translateY }, { scaleX }, { scaleY }],
    };
  });

  const animatedTooltipStyle = useAnimatedStyle(() => ({
    opacity: tooltipOpacity.value,
    transform: [{ translateY: tooltipTranslateY.value }],
  }));

  // Fire Reanimated transitions immediately on tap (zero pre-animation bridge delay)
  const goToStep = useCallback(
    (nextIdx: number) => {
      const clamped = Math.max(0, Math.min(TOUR_STEPS.length - 1, nextIdx));
      const nextKey = TOUR_STEPS[clamped].key;
      const cached = cachedRectsRef.current[nextKey];

      tooltipOpacity.value = 0;
      tooltipTranslateY.value = 8;
      tooltipOpacity.value = withTiming(1, TOOLTIP_TIMING);
      tooltipTranslateY.value = withTiming(0, TOOLTIP_TIMING);

      if (cached) {
        spotX.value = withTiming(cached.x, SPOTLIGHT_TIMING);
        spotY.value = withTiming(cached.y, SPOTLIGHT_TIMING);
        spotW.value = withTiming(cached.width, SPOTLIGHT_TIMING);
        spotH.value = withTiming(cached.height, SPOTLIGHT_TIMING);
        setRect(cached);
      }

      activeKeyRef.current = nextKey;
      setStepIndex(clamped);
      onStepFocus?.(nextKey);

      // Silently verify/correct target drift in background without blocking transition
      measureTarget(nextKey, true);
    },
    [
      onStepFocus,
      measureTarget,
      spotX,
      spotY,
      spotW,
      spotH,
      tooltipOpacity,
      tooltipTranslateY,
    ]
  );

  const handleNext = useCallback(() => {
    if (stepIndex < TOUR_STEPS.length - 1) {
      goToStep(stepIndex + 1);
    } else {
      onComplete();
    }
  }, [stepIndex, goToStep, onComplete]);

  const handleBack = useCallback(() => {
    if (stepIndex > 0) {
      goToStep(stepIndex - 1);
    }
  }, [stepIndex, goToStep]);

  const handleSkip = useCallback(() => {
    if (onSkip) {
      onSkip();
    } else {
      onComplete();
    }
  }, [onSkip, onComplete]);

  const handleRootLayout = useCallback((e: { nativeEvent: { layout: { width: number; height: number } } }) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setContainerSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height }
      );
    }
  }, []);

  if (!visible) return null;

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

  const horizontalInset = Math.max(insets.left, insets.right);
  const sideMargin = (isSmallPhone ? 24 : 32) + horizontalInset * 2;
  const cardMaxWidth = Math.min(420, containerWidth - 32 - horizontalInset * 2);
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
      onLayout={handleRootLayout}
      style={[StyleSheet.absoluteFill, styles.root]}
    >
      <SpotlightOverlay
        containerWidth={containerWidth}
        containerHeight={containerHeight}
        topPanelStyle={topPanelStyle}
        bottomPanelStyle={bottomPanelStyle}
        leftPanelStyle={leftPanelStyle}
        rightPanelStyle={rightPanelStyle}
        animatedRingStyle={animatedRingStyle}
        styles={styles}
      />

      <SpotlightTooltip
        step={currentStep}
        stepIndex={stepIndex}
        totalSteps={TOUR_STEPS.length}
        isSmallPhone={isSmallPhone}
        sideMargin={sideMargin}
        cardMaxWidth={cardMaxWidth}
        tooltipPositionStyle={tooltipPositionStyle}
        pointerLeftInCard={pointerLeftInCard}
        showPointerDown={Boolean(rect && isTargetInLowerHalf)}
        animatedTooltipStyle={animatedTooltipStyle}
        onNext={handleNext}
        onBack={handleBack}
        onSkip={handleSkip}
        styles={styles}
      />
    </View>
  );
};

export const SpotlightTour = React.memo(SpotlightTourComponent);

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  root: {
    zIndex: 9999,
    elevation: 9999,
    overflow: 'hidden',
  },
  backdropPanel: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: OVERLAY_COLOR,
  },
  highlightRing: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: RING_BASE_WIDTH,
    height: RING_BASE_HEIGHT,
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
