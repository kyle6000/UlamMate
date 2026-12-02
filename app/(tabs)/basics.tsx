import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Animated,
  LayoutAnimation,
  UIManager,
  BackHandler,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { BasicsGuide } from '../../src/types';
import { getBasicsGuides } from '../../src/db';
import { ThemeColors } from '../../src/constants/theme';
import { useTheme } from '../../src/context/ThemeContext';
import { useSideNav } from '../../src/context/SideNavContext';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface SkillCardProps {
  guide: BasicsGuide;
  index: number;
  isExpanded: boolean;
  onToggle: () => void;
  styles: ReturnType<typeof createStyles>;
}

const SkillCard: React.FC<SkillCardProps> = ({
  guide,
  index,
  isExpanded,
  onToggle,
  styles,
}) => {
  const { colors, shadows } = useTheme();
  const [entranceAnim] = useState(() => new Animated.Value(0));
  const [slideAnim] = useState(() => new Animated.Value(14));
  const [chevronAnim] = useState(() => new Animated.Value(isExpanded ? 1 : 0));
  const [pressScale] = useState(() => new Animated.Value(1));
  const [contentOpacity] = useState(() => new Animated.Value(isExpanded ? 1 : 0));
  const [contentSlide] = useState(() => new Animated.Value(isExpanded ? 0 : -6));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(entranceAnim, {
        toValue: 1,
        duration: 320,
        delay: Math.min(index * 60, 300),
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 320,
        delay: Math.min(index * 60, 300),
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  }, []);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(chevronAnim, {
        toValue: isExpanded ? 1 : 0,
        duration: 240,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(contentOpacity, {
        toValue: isExpanded ? 1 : 0,
        duration: 240,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.spring(contentSlide, {
        toValue: isExpanded ? 0 : -6,
        friction: 7,
        tension: 70,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  }, [isExpanded]);

  const handlePressIn = () => {
    Animated.spring(pressScale, {
      toValue: 0.97,
      friction: 6,
      tension: 120,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(pressScale, {
      toValue: 1,
      friction: 4,
      tension: 100,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  };

  const categoryTag =
    guide.category.toUpperCase() === 'FUNDAMENTALS'
      ? `ESSENTIAL #${index + 1} · ${guide.readTime}`
      : `${guide.category.toUpperCase()} · ${guide.readTime}`;

  const chevronRotate = chevronAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  return (
    <Animated.View
      style={[
        styles.accordionCard,
        shadows.card,
        {
          opacity: entranceAnim,
          transform: [{ translateY: slideAnim }, { scale: pressScale }],
        },
      ]}
    >
      {/* Header row (tap to toggle accordion) */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onToggle}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={styles.cardHeader}
      >
        <View style={styles.cardHeaderLeft}>
          <Text style={styles.tagLabel}>{categoryTag}</Text>
          <Text style={styles.cardTitle}>{guide.title}</Text>
        </View>

        <View style={styles.chevronBox}>
          <Animated.View style={{ transform: [{ rotate: chevronRotate }] }}>
            <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
          </Animated.View>
        </View>
      </TouchableOpacity>

      {/* Expanded Content */}
      {isExpanded && (
        <Animated.View
          style={[
            styles.expandedContent,
            {
              opacity: contentOpacity,
              transform: [{ translateY: contentSlide }],
            },
          ]}
        >
          {/* Numbered Steps */}
          <View style={styles.stepsList}>
            {guide.steps.map((st) => (
              <View key={st.stepNumber} style={styles.stepRow}>
                <View style={styles.stepNumCircle}>
                  <Text style={styles.stepNumText}>{st.stepNumber}</Text>
                </View>

                <Text style={styles.stepInstructionText}>
                  {st.instruction}
                </Text>
              </View>
            ))}
          </View>

          {/* Mistake to Avoid Callout Box */}
          {guide.commonMistakes.length > 0 && (
            <View style={styles.mistakeCallout}>
              <Ionicons
                name="warning-outline"
                size={15}
                color={colors.danger}
                style={{ marginTop: 1 }}
              />
              <Text style={styles.mistakeCalloutText}>
                <Text style={{ fontWeight: '800' }}>Mistake to Avoid: </Text>
                {guide.commonMistakes[0].solution ||
                  guide.commonMistakes[0].mistake}
              </Text>
            </View>
          )}
        </Animated.View>
      )}
    </Animated.View>
  );
};

export default function BasicsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const guides = getBasicsGuides();
  const [expandedIds, setExpandedIds] = useState<string[]>(['perfect-rice']);

  const { openDrawer } = useSideNav();

  const handleBackToMenu = useCallback(() => {
    router.replace('/(tabs)');
    requestAnimationFrame(() => openDrawer());
  }, [openDrawer, router]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        handleBackToMenu();
        return true;
      });
      return () => sub.remove();
    }, [handleBackToMenu])
  );

  const [headerFade] = useState(() => new Animated.Value(0));
  const [headerSlide] = useState(() => new Animated.Value(-10));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(headerFade, {
        toValue: 1,
        duration: 350,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(headerSlide, {
        toValue: 0,
        duration: 350,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  }, []);

  const toggleExpand = (id: string) => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.selectionAsync();
      } catch (e) {
        // ignore
      }
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  return (
    <View style={[styles.safeArea, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.contentContainer, { paddingBottom: insets.bottom + 88 }]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={[
            styles.header,
            {
              opacity: headerFade,
              transform: [{ translateY: headerSlide }],
            },
          ]}
        >
          <TouchableOpacity
            onPress={handleBackToMenu}
            activeOpacity={0.8}
            style={styles.backBtn}
          >
            <Ionicons name="arrow-back" size={17} color={colors.textPrimary} />
            <Text style={styles.backBtnText}>Back to Menu</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Kitchen Skills</Text>
          <Text style={styles.headerSubtitle}>
            Essential kitchen skills explained simply for first-time cooks.
          </Text>
        </Animated.View>

        <View style={styles.accordionList}>
          {guides.map((guide, index) => (
            <SkillCard
              key={guide.id}
              guide={guide}
              index={index}
              isExpanded={expandedIds.includes(guide.id)}
              onToggle={() => toggleExpand(guide.id)}
              styles={styles}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: 100,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 10,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  accordionList: {
    paddingHorizontal: 18,
    gap: 12,
  },
  accordionCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  cardHeaderLeft: {
    flex: 1,
    gap: 4,
    paddingRight: 10,
  },
  tagLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.success,
    letterSpacing: 0.5,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    lineHeight: 20,
  },
  chevronBox: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandedContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    gap: 14,
  },
  stepsList: {
    gap: 10,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  stepNumCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.white,
  },
  stepInstructionText: {
    flex: 1,
    fontSize: 12,
    color: colors.textPrimary,
    lineHeight: 18,
  },
  mistakeCallout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.mistakeBg,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.mistakeBorder,
  },
  mistakeCalloutText: {
    flex: 1,
    fontSize: 12,
    color: colors.mistakeText,
    lineHeight: 17,
  },
});
