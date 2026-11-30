import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsive } from '../../hooks/useResponsive';

export type SpotlightTargetKey = 'decide' | 'pantry' | 'skills' | 'favorites';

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
  /** Refs attached to your Decide, Pantry, Skills, and Favorites tab/button views */
  targets: Partial<Record<SpotlightTargetKey, React.RefObject<any>>>;
  /** Optional callback to switch the active underlying tab as the user advances */
  onStepFocus?: (targetKey: SpotlightTargetKey) => void;
  onComplete: () => void;
  onSkip?: () => void;
}

const TOUR_STEPS: SpotlightStepConfig[] = [
  {
    key: 'decide',
    badge: 'STEP 1 OF 4',
    title: 'Decide My Ulam',
    description:
      'Stuck on “Anong ulam?” Filter recipes by budget (₱–₱₱₱), prep time, and skill level, or tap Decide For Me for an instant pick.',
    emoji: '🍲',
  },
  {
    key: 'pantry',
    badge: 'STEP 2 OF 4',
    title: 'Pantry Match',
    description:
      'Check off what is already in your ref or cupboard—or add custom items—to immediately see which Filipino recipes you can cook right now.',
    emoji: '🧺',
  },
  {
    key: 'skills',
    badge: 'STEP 3 OF 4',
    title: 'Add & Log Your Ulam',
    description:
      'Log dishes you cook outside the built-in 35, attach a photo and ingredients, and automatically add them to Decide, Pantry, and your Kusina activity graph.',
    emoji: '📝',
  },
  {
    key: 'favorites',
    badge: 'STEP 4 OF 4',
    title: 'Saved & Cooking Log',
    description:
      'Bookmark your go-to lutong bahay hits and track your cooking history for one-tap offline access anytime.',
    emoji: '❤️',
  },
];

const OVERLAY_COLOR = 'rgba(24, 16, 11, 0.78)';
const PADDING = 6;

export const SpotlightTour: React.FC<SpotlightTourProps> = ({
  visible,
  targets,
  onStepFocus,
  onComplete,
  onSkip,
}) => {
  const { width: windowWidth, height: windowHeight, isSmallPhone } = useResponsive();
  const insets = useSafeAreaInsets();
  const rootRef = useRef<View>(null);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);

  const [pulseAnim] = useState(() => new Animated.Value(0));
  const [cardFade] = useState(() => new Animated.Value(0));
  const [cardSlide] = useState(() => new Animated.Value(10));

  const currentStep = TOUR_STEPS[stepIndex];

  useEffect(() => {
    if (!visible) {
      setStepIndex(0);
      setRect(null);
      return;
    }

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 950,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 950,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    pulseLoop.start();
    return () => pulseLoop.stop();
  }, [visible, pulseAnim]);

  const measureCurrentTarget = useCallback(() => {
    const targetRef = targets[currentStep.key];
    if (targetRef?.current && typeof targetRef.current.measureInWindow === 'function') {
      targetRef.current.measureInWindow((tx: number, ty: number, width: number, height: number) => {
        if (width <= 0 || height <= 0) {
          setRect(null);
          return;
        }
        const applyRect = (rx: number, ry: number) => {
          const x = tx - rx;
          const y = ty - ry;
          const padX = Math.min(PADDING, Math.max(2, x - 2), Math.max(2, windowWidth - (x + width) - 2));
          const ringX = x - padX;
          const ringW = width + padX * 2;
          const ringY = Math.max(2, y - PADDING);
          const ringH = Math.min(windowHeight - ringY - 2, height + PADDING * 2);
          setRect({
            x: ringX,
            y: ringY,
            width: ringW,
            height: ringH,
          });
        };

        // Measure the Modal's own root view in window coordinates so Android status bar /
        // translucent offsets cancel out automatically.
        if (rootRef.current && typeof rootRef.current.measureInWindow === 'function') {
          rootRef.current.measureInWindow((rx: number, ry: number) => {
            applyRect(rx, ry);
          });
        } else {
          applyRect(0, 0);
        }
      });
    } else {
      setRect(null);
    }
  }, [currentStep.key, targets, windowHeight, windowWidth]);

  useEffect(() => {
    if (!visible) return;

    onStepFocus?.(currentStep.key);
    cardFade.setValue(0);
    cardSlide.setValue(10);

    const timer1 = setTimeout(() => {
      requestAnimationFrame(() => {
        measureCurrentTarget();
      });
      Animated.parallel([
        Animated.timing(cardFade, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(cardSlide, {
          toValue: 0,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }, 110);

    // Secondary re-measure after tab transition settles on slower devices
    const timer2 = setTimeout(() => {
      measureCurrentTarget();
    }, 280);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [visible, stepIndex, currentStep.key, measureCurrentTarget, onStepFocus, cardFade, cardSlide]);

  // Re-measure whenever screen dimensions change (rotation, split-screen)
  useEffect(() => {
    if (!visible) return;
    const tid = setTimeout(() => {
      requestAnimationFrame(() => measureCurrentTarget());
    }, 80);
    return () => clearTimeout(tid);
  }, [windowWidth, windowHeight, visible, measureCurrentTarget]);

  if (!visible) return null;

  const handleNext = () => {
    if (stepIndex < TOUR_STEPS.length - 1) {
      setStepIndex((prev) => prev + 1);
    } else {
      onComplete();
    }
  };

  const handleBack = () => {
    if (stepIndex > 0) {
      setStepIndex((prev) => prev - 1);
    }
  };

  const handleSkip = () => {
    if (onSkip) {
      onSkip();
    } else {
      onComplete();
    }
  };

  const ringScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.04],
  });

  const isTargetInLowerHalf = rect ? rect.y > windowHeight * 0.5 : false;
  const tooltipPositionStyle = rect
    ? isTargetInLowerHalf
      ? { bottom: Math.max(insets.bottom + 16, windowHeight - rect.y + 14) }
      : { top: Math.min(windowHeight - 250 - insets.bottom, Math.max(insets.top + 12, rect.y + rect.height + 14)) }
    : { top: Math.max(insets.top + 20, windowHeight * 0.32) };

  const sideMargin = isSmallPhone ? 24 : 32;
  const cardMaxWidth = Math.min(420, windowWidth - 32); // always at least 16px each side
  const cardLeftEdge = (windowWidth - cardMaxWidth) / 2;
  const targetCenterX = rect ? rect.x + rect.width / 2 : windowWidth / 2;
  const pointerLeftInCard = Math.max(
    22,
    Math.min(cardMaxWidth - 36, targetCenterX - cardLeftEdge - 7)
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleSkip}
    >
      <View ref={rootRef} collapsable={false} style={styles.root}>
        {/* 4-Panel Dimmed Cutout Backdrop */}
        {rect ? (
          <>
            <View
              style={[
                styles.mask,
                { top: 0, left: 0, right: 0, height: rect.y },
              ]}
            />
            <View
              style={[
                styles.mask,
                {
                  top: rect.y + rect.height,
                  left: 0,
                  right: 0,
                  bottom: 0,
                },
              ]}
            />
            <View
              style={[
                styles.mask,
                {
                  top: rect.y,
                  left: 0,
                  width: rect.x,
                  height: rect.height,
                },
              ]}
            />
            <View
              style={[
                styles.mask,
                {
                  top: rect.y,
                  left: rect.x + rect.width,
                  right: 0,
                  height: rect.height,
                },
              ]}
            />

            {/* Pulsing Terracotta Spotlight Ring */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.highlightRing,
                {
                  top: rect.y,
                  left: rect.x,
                  width: rect.width,
                  height: rect.height,
                  transform: [{ scale: ringScale }],
                },
              ]}
            />
          </>
        ) : (
          <View style={[styles.mask, StyleSheet.absoluteFill]} />
        )}

        {/* Centered & Responsive Floating Coach-Mark Tooltip Card */}
        <View pointerEvents="box-none" style={[styles.tooltipWrapper, { left: sideMargin / 2, right: sideMargin / 2 }, tooltipPositionStyle]}>
          <Animated.View
            style={[
              styles.tooltipCard,
              {
                maxWidth: cardMaxWidth,
                padding: isSmallPhone ? 14 : 18,
                opacity: cardFade,
                transform: [{ translateY: cardSlide }],
              },
            ]}
          >
            <View style={styles.tooltipHeader}>
              <View style={styles.badgePill}>
                <Text style={styles.badgeText}>{currentStep.badge}</Text>
              </View>
              <TouchableOpacity onPress={handleSkip} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Text style={styles.skipLabel}>Skip Tour</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.titleRow}>
              <Text style={[styles.stepEmoji, isSmallPhone && { fontSize: 19 }]}>{currentStep.emoji}</Text>
              <Text style={[styles.title, isSmallPhone && { fontSize: 17 }]}>{currentStep.title}</Text>
            </View>

            <Text style={[styles.description, isSmallPhone && { fontSize: 13, lineHeight: 19, marginBottom: 12 }]}>
              {currentStep.description}
            </Text>

            <View style={styles.footerRow}>
              <View style={styles.dotsRow}>
                {TOUR_STEPS.map((s, idx) => (
                  <View
                    key={s.key}
                    style={[
                      styles.dot,
                      idx === stepIndex && styles.dotActive,
                    ]}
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

            {/* Downward pointer aligned to the highlighted navigation tab */}
            {rect && isTargetInLowerHalf && (
              <View
                pointerEvents="none"
                style={[styles.pointerDown, { left: pointerLeftInCard }]}
              />
            )}
          </Animated.View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  mask: {
    position: 'absolute',
    backgroundColor: OVERLAY_COLOR,
  },
  highlightRing: {
    position: 'absolute',
    borderRadius: 16,
    borderWidth: 2.5,
    borderColor: '#D95D39',
    backgroundColor: 'transparent',
  },
  tooltipWrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  tooltipCard: {
    width: '100%',
    backgroundColor: '#FFFDF8',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1.5,
    borderColor: '#EFE4D6',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 18,
    elevation: 10,
  },
  pointerDown: {
    position: 'absolute',
    bottom: -8,
    width: 14,
    height: 14,
    backgroundColor: '#FFFDF8',
    borderRightWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: '#EFE4D6',
    transform: [{ rotate: '45deg' }],
  },
  tooltipHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  badgePill: {
    backgroundColor: '#FFF0E8',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#D95D39',
  },
  skipLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6E5849',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 8,
  },
  stepEmoji: {
    fontSize: 22,
  },
  title: {
    fontSize: 19,
    fontWeight: '900',
    color: '#2B1E16',
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    color: '#5C473A',
    marginBottom: 16,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 999,
    backgroundColor: '#E4D5C5',
  },
  dotActive: {
    width: 18,
    backgroundColor: '#D95D39',
  },
  btnGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#FFF6EC',
    borderWidth: 1,
    borderColor: '#EFE4D6',
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2B1E16',
  },
  nextBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#D95D39',
  },
  nextBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

export default SpotlightTour;
