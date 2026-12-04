import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import Reanimated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { UlamMateAnimatedIcon } from '../UlamMateAnimatedIcon';
import { useResponsive } from '../../hooks/useResponsive';
import { useTheme } from '../../context/ThemeContext';
import {
  enableMealNotifications,
  disableMealNotifications,
  configureNotificationHandler,
} from '../../utils/notifications';

// Session-scoped flag: once the splash is dismissed by tapping, it cannot be
// triggered again until the user fully closes and reopens the app.
let splashDismissedThisSession = false;

export type SkillLevel = 'zero_experience' | 'beginner' | 'confident';
export type BudgetTier = 'tipid' | 'sulit' | 'handaan';
export type TimeWindowKey = 'auto' | 'morning' | 'afternoon' | 'evening';

export interface MealNotificationPrefs {
  breakfast: boolean; // Morning Pick
  lunch: boolean;     // Afternoon Pick
  merienda?: boolean; // Merienda Pick
  dinner: boolean;    // Evening Pick
}

export interface OnboardingPreferences {
  userName: string;
  kusinaVibes: string[];
  skillLevel: SkillLevel;
  budgetTier: BudgetTier;
  mealNotifications: MealNotificationPrefs;
}

export interface OnboardingFlowProps {
  initialName?: string;
  onComplete: (preferences: OnboardingPreferences) => void;
  onSkip?: () => void;
}

const TOTAL_STEPS = 8;

type OnboardingPalette = {
  bg: string;
  surface: string;
  surfaceAlt: string;
  primary: string;
  primaryDark: string;
  herb: string;
  herbSoft: string;
  herbBorder: string;
  gold: string;
  text: string;
  textMuted: string;
  border: string;
  white: string;
};

interface TimeMealContext {
  slotKey: 'morning' | 'afternoon' | 'evening';
  greeting: string;
  windowLabel: string;
  mealCategory: string;
  emoji: string;
  suggestedDishes: {
    name: string;
    time: string;
    cost: string;
    tag: string;
  }[];
}

export function getTimeOfDayMealContext(
  overrideWindow: TimeWindowKey = 'auto',
  now: Date = new Date()
): TimeMealContext {
  const hour = now.getHours();

  const resolvedSlot: 'morning' | 'afternoon' | 'evening' =
    overrideWindow !== 'auto'
      ? overrideWindow
      : hour >= 6 && hour < 14
      ? 'morning'
      : hour >= 14 && hour < 18
      ? 'afternoon'
      : 'evening';

  if (resolvedSlot === 'morning') {
    return {
      slotKey: 'morning',
      greeting: 'Magandang umaga',
      windowLabel: 'Morning Pick · Great for Breakfast',
      mealCategory: 'Morning Dish',
      emoji: '🌅',
      suggestedDishes: [
        { name: 'Scrambled Egg with Tomatoes', time: '12 mins', cost: '₱45', tag: 'Breakfast & Quick Eats' },
        { name: 'Tortang Talong (Eggplant Omelet)', time: '25 mins', cost: '₱70', tag: 'Pantry Classic' },
        { name: 'Comforting Arroz Caldo', time: '35 mins', cost: '₱125', tag: 'Warm & Cozy' },
      ],
    };
  }

  if (resolvedSlot === 'afternoon') {
    return {
      slotKey: 'afternoon',
      greeting: 'Magandang hapon',
      windowLabel: 'Afternoon Pick · Hearty Lunch Idea',
      mealCategory: 'Lunch Dish',
      emoji: '☀️',
      suggestedDishes: [
        { name: 'Classic Chicken Adobo', time: '35 mins', cost: '₱210', tag: 'Comfort Stew' },
        { name: 'Pork Sinigang (Sinigang na Baboy)', time: '60 mins', cost: '₱340', tag: 'Soups & Broths' },
        { name: 'Ginisang Munggo', time: '45 mins', cost: '₱95', tag: 'Sulit Lunch' },
      ],
    };
  }

  return {
    slotKey: 'evening',
    greeting: 'Magandang gabi',
    windowLabel: 'Evening Pick · Comforting Dinner',
    mealCategory: 'Dinner Dish',
    emoji: '🌙',
    suggestedDishes: [
      { name: 'Chicken Tinola', time: '35 mins', cost: '₱230', tag: 'Soups & Broths' },
      { name: 'Nilagang Baboy', time: '55 mins', cost: '₱320', tag: 'Comfort Dinner' },
      { name: 'Crispy Tofu Sisig', time: '25 mins', cost: '₱90', tag: 'Pantry Classic' },
    ],
  };
}

const DEMO_PANTRY_ITEMS = [
  { id: 'chicken', label: 'Chicken', emoji: '🍗' },
  { id: 'egg', label: 'Itlog', emoji: '🥚' },
  { id: 'garlic', label: 'Bawang', emoji: '🧄' },
  { id: 'tomato', label: 'Kamatis', emoji: '🍅' },
  { id: 'soy', label: 'Toyo & Suka', emoji: '🍶' },
  { id: 'kangkong', label: 'Kangkong', emoji: '🥬' },
  { id: 'sardines', label: 'Sardinas', emoji: '🥫' },
  { id: 'potato', label: 'Patatas', emoji: '🥔' },
];

const KUSINA_VIBES = [
  { id: 'soups', title: 'Soups & Broths', sub: 'Sinigang, Tinola, Nilaga', emoji: '🍲' },
  { id: 'pantry', title: 'Pantry Classics', sub: 'Sardinas, Tuna Sisig, Torta', emoji: '🥫' },
  { id: 'quick', title: 'Quick 15-Min', sub: 'Adobong Kangkong, Ginisa', emoji: '⚡' },
  { id: 'stews', title: 'Comfort Stews', sub: 'Adobo, Bistek, Giniling', emoji: '🥘' },
  { id: 'veggies', title: 'Gulay & Healthy', sub: 'Pinakbet, Sayote, Pechay', emoji: '🥦' },
  { id: 'seafood', title: 'Seafood Picks', sub: 'Bangus, Sarciado, Pusit', emoji: '🐟' },
];

const SKILL_OPTIONS: { id: SkillLevel; label: string; desc: string; emoji: string }[] = [
  { id: 'zero_experience', label: 'Zero Experience', desc: 'Simple steps & foolproof timers', emoji: '🌱' },
  { id: 'beginner', label: 'Beginner', desc: 'Comfortable with daily lutong bahay', emoji: '👨‍🍳' },
  { id: 'confident', label: 'Confident', desc: 'Ready for hearty stews & sauces', emoji: '🔥' },
];

const BUDGET_OPTIONS: { id: BudgetTier; label: string; range: string }[] = [
  { id: 'tipid', label: 'Petsa de Peligro', range: 'Under ₱150' },
  { id: 'sulit', label: 'Sulit Everyday', range: '₱150 – ₱300' },
  { id: 'handaan', label: 'Weekend Feast', range: '₱300+' },
];

const MemoVibeCard = React.memo<{
  vibe: { id: string; title: string; sub: string; emoji: string };
  active: boolean;
  onPress: () => void;
  styles: ReturnType<typeof createStyles>;
}>(({ vibe, active, onPress, styles }) => (
  <TouchableOpacity
    onPress={onPress}
    style={[styles.vibeCard, active && styles.vibeCardActive]}
    activeOpacity={0.85}
  >
    <Text style={styles.vibeEmoji}>{vibe.emoji}</Text>
    <Text style={[styles.vibeTitle, active && styles.vibeTitleActive]}>
      {vibe.title}
    </Text>
    <Text style={styles.vibeSub}>{vibe.sub}</Text>
  </TouchableOpacity>
));
MemoVibeCard.displayName = 'MemoVibeCard';

const MemoSkillRow = React.memo<{
  opt: { id: SkillLevel; label: string; desc: string; emoji: string };
  active: boolean;
  onPress: () => void;
  styles: ReturnType<typeof createStyles>;
}>(({ opt, active, onPress, styles }) => (
  <TouchableOpacity
    onPress={onPress}
    style={[styles.selectRow, active && styles.selectRowActive]}
    activeOpacity={0.85}
  >
    <Text style={styles.rowEmoji}>{opt.emoji}</Text>
    <View style={styles.rowTextWrap}>
      <Text style={[styles.rowTitle, active && styles.rowTitleActive]}>
        {opt.label}
      </Text>
      <Text style={styles.rowDesc}>{opt.desc}</Text>
    </View>
    <View style={[styles.radioOuter, active && styles.radioOuterActive]}>
      {active && <View style={styles.radioInner} />}
    </View>
  </TouchableOpacity>
));
MemoSkillRow.displayName = 'MemoSkillRow';

const MemoBudgetCard = React.memo<{
  b: { id: BudgetTier; label: string; range: string };
  active: boolean;
  onPress: () => void;
  styles: ReturnType<typeof createStyles>;
}>(({ b, active, onPress, styles }) => (
  <TouchableOpacity
    onPress={onPress}
    style={[styles.budgetCard, active && styles.budgetCardActive]}
    activeOpacity={0.85}
  >
    <Text style={[styles.budgetLabel, active && styles.budgetLabelActive]}>
      {b.label}
    </Text>
    <Text style={styles.budgetRange}>{b.range}</Text>
  </TouchableOpacity>
));
MemoBudgetCard.displayName = 'MemoBudgetCard';

const CONFETTI_COLORS = ['#D95D39', '#7CA843', '#D99B38', '#F2A65A', '#E67B6A'];

const ConfettiBurst: React.FC = () => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [pieces] = useState(() =>
    Array.from({ length: 18 }, (_, idx) => ({
      anim: new Animated.Value(0),
      leftRatio: 0.1 + (((idx * 43) % 80) / 100),
      drift: (idx % 2 === 0 ? 1 : -1) * (18 + (idx % 4) * 10),
      color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
      size: 7 + (idx % 3) * 3,
      delay: (idx % 6) * 90,
    }))
  );

  useEffect(() => {
    const animations = pieces.map((p) =>
      Animated.sequence([
        Animated.delay(p.delay),
        Animated.timing(p.anim, {
          toValue: 1,
          duration: 1800,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );
    Animated.parallel(animations).start();
  }, [pieces]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, idx) => {
        const translateY = p.anim.interpolate({
          inputRange: [0, 1],
          outputRange: [-20, windowHeight * 0.55],
        });
        const translateX = p.anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, p.drift],
        });
        const rotate = p.anim.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', idx % 2 === 0 ? '260deg' : '-260deg'],
        });
        const opacity = p.anim.interpolate({
          inputRange: [0, 0.8, 1],
          outputRange: [1, 1, 0],
        });

        return (
          <Animated.View
            key={idx}
            style={{
              position: 'absolute',
              top: 40,
              left: windowWidth * p.leftRatio,
              width: p.size,
              height: p.size * 0.65,
              borderRadius: 2,
              backgroundColor: p.color,
              opacity,
              transform: [{ translateY }, { translateX }, { rotate }],
            }}
          />
        );
      })}
    </View>
  );
};

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  initialName = '',
  onComplete,
  onSkip,
}) => {
  const {
    width: windowWidth,
    height: windowHeight,
    isSmallPhone: isNarrow,
    isCompactHeight,
    isTablet,
    horizontalPadding,
  } = useResponsive();
  const { colors } = useTheme();
  const palette = useMemo<OnboardingPalette>(
    () => ({
      bg: colors.background,
      surface: colors.surface,
      surfaceAlt: colors.surfaceElevated,
      primary: colors.primary,
      primaryDark: colors.primaryDark,
      herb: colors.successText,
      herbSoft: colors.successSoft,
      herbBorder: colors.successBorder,
      gold: colors.warning,
      text: colors.textPrimary,
      textMuted: colors.textSecondary,
      border: colors.border,
      white: colors.white,
    }),
    [colors]
  );
  const styles = useMemo(() => createStyles(palette), [palette]);

  const splashMascotSize = Math.round(Math.min(255, windowWidth * 0.64, windowHeight * 0.34));
  const heroMascotSize = Math.round(Math.min(220, windowWidth * 0.56, windowHeight * 0.29));
  const stepMascotSize = isCompactHeight ? 104 : 130;
  const compactMascotSize = isCompactHeight ? 94 : 118;

  // Stage 2: Loading / Welcome screen ("Tap anywhere to continue") shown once per session before Step 1
  const [showSplash, setShowSplash] = useState<boolean>(() => !splashDismissedThisSession);
  const [step, setStep] = useState<number>(1);
  const [nameInput, setNameInput] = useState<string>(initialName);
  const [demoPantry, setDemoPantry] = useState<string[]>(['chicken', 'garlic', 'soy']);
  const [kusinaVibes, setKusinaVibes] = useState<string[]>([]);
  const [skillLevel, setSkillLevel] = useState<SkillLevel>('beginner');
  const [budgetTier, setBudgetTier] = useState<BudgetTier>('sulit');
  const [mealNotifications, setMealNotifications] = useState<MealNotificationPrefs>({
    breakfast: true,
    lunch: true,
    merienda: true,
    dinner: true,
  });
  const [demoSpinIndex, setDemoSpinIndex] = useState<number>(0);

  // Native notification state
  const [notifRequestState, setNotifRequestState] = useState<'idle' | 'requesting' | 'granted' | 'denied'>('idle');

  // Configure foreground notification handler once per mount
  useEffect(() => {
    if (Platform.OS !== 'web') {
      configureNotificationHandler();
    }
  }, []);

  // Splash animation values
  const [splashScale] = useState(() => new Animated.Value(0.84));
  const [splashOpacity] = useState(() => new Animated.Value(0));
  const [splashProgress] = useState(() => new Animated.Value(0));
  const isDismissingSplash = useRef(false);

  // Smooth progress bar animation value
  const [progressAnim] = useState(() => new Animated.Value(1 / TOTAL_STEPS));

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: step / TOTAL_STEPS,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [step, progressAnim]);

  const displayName = nameInput.trim() || 'Chef';

  const timeContext = useMemo(() => getTimeOfDayMealContext('auto'), []);

  // Run splash entrance + loading bar animation
  useEffect(() => {
    if (!showSplash) return;

    splashScale.setValue(0.92);
    splashOpacity.setValue(1);
    splashProgress.setValue(0);

    Animated.parallel([
      Animated.spring(splashScale, {
        toValue: 1,
        friction: 6,
        tension: 65,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(splashProgress, {
        toValue: 1,
        duration: 1800,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: false,
      }),
    ]).start();
  }, [showSplash, splashOpacity, splashProgress, splashScale]);

  const dismissSplash = () => {
    if (isDismissingSplash.current || splashDismissedThisSession) return;
    isDismissingSplash.current = true;
    splashDismissedThisSession = true;

    Animated.timing(splashOpacity, {
      toValue: 0,
      duration: 220,
      easing: Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== 'web',
    }).start(() => {
      setShowSplash(false);
      setStep(1);
    });
  };

  const transitionToStep = (nextStep: number) => {
    setStep(nextStep);
  };

  const handleNext = () => {
    if (step < TOTAL_STEPS) {
      transitionToStep(step + 1);
    } else {
      onComplete({
        userName: displayName,
        kusinaVibes,
        skillLevel,
        budgetTier,
        mealNotifications,
      });
    }
  };

  const handleBack = () => {
    if (step > 1) {
      transitionToStep(step - 1);
    }
  };

  const toggleDemoPantry = (id: string) => {
    setDemoPantry((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleVibe = (id: string) => {
    setKusinaVibes((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };


  /** Called when user taps "Allow Notifications" on step 8. */
  const handleAllowNotifications = async () => {
    if (Platform.OS === 'web') {
      // Web doesn't support native notifications – skip gracefully
      setNotifRequestState('denied');
      transitionToStep(step + 1);
      return;
    }
    setNotifRequestState('requesting');
    try {
      const result = await enableMealNotifications();
      if (result.granted) {
        setMealNotifications({ breakfast: true, lunch: true, dinner: true });
        setNotifRequestState('granted');
        // Auto-advance after a brief moment so user sees the success state
        setTimeout(() => transitionToStep(step + 1), 900);
      } else {
        setNotifRequestState('denied');
        Alert.alert(
          'Notifications Blocked',
          'To enable meal reminders later, go to Settings → Apps → UlamMate → Notifications and allow them.',
          [{ text: 'OK' }]
        );
      }
    } catch {
      setNotifRequestState('denied');
    }
  };

  const handleSkipNotifications = async () => {
    if (Platform.OS !== 'web') {
      await disableMealNotifications();
    }
    setMealNotifications({ breakfast: false, lunch: false, dinner: false });
    transitionToStep(step + 1);
  };

  // Pre-Step-1 Animated Splash Screen
  if (showSplash) {
    const loaderWidth = splashProgress.interpolate({
      inputRange: [0, 1],
      outputRange: ['0%', '100%'],
    });

    return (
      <SafeAreaView style={styles.splashSafeArea}>
        <Pressable style={styles.splashContainer} onPress={dismissSplash}>
          <Animated.View
            style={[
              styles.splashCenter,
              {
                opacity: splashOpacity,
                transform: [{ scale: splashScale }],
              },
            ]}
          >
            <UlamMateAnimatedIcon size={splashMascotSize} variant="full" />
            <View style={styles.splashLoaderTrack}>
              <Animated.View style={[styles.splashLoaderFill, { width: loaderWidth }]} />
            </View>
            <Text style={styles.splashHint}>Tap anywhere to continue</Text>
          </Animated.View>
        </Pressable>
      </SafeAreaView>
    );
  }

  const matchedDishesCount = Math.max(2, demoPantry.length * 3 + 1);

  const renderStepBody = () => {
    switch (step) {
      case 1:
        return (
          <View style={styles.centerBlock}>
            <UlamMateAnimatedIcon size={heroMascotSize} variant="full" style={styles.mascotSpacing} />
            <Text style={[styles.heroTitle, isNarrow && { fontSize: 24, lineHeight: 31 }]}>
              “Anong Ulam?”{'\n'}
              <Text style={styles.accentText}>Solved in Seconds.</Text>
            </Text>
            <Text style={styles.bodyCopy}>
              Your everyday Filipino meal companion—smart pantry matching, time-based ulam picks,
              and 35+ offline recipes ready whenever hunger hits.
            </Text>
          </View>
        );

      case 2:
        return (
          <View style={styles.centerBlock}>
            <UlamMateAnimatedIcon size={stepMascotSize} variant="mascot" />
            <Text style={[styles.stepTitle, isNarrow && { fontSize: 20, lineHeight: 26 }]}>
              What should we call you, Chef?
            </Text>
            <Text style={styles.bodyCopy}>
              Before we step into the kitchen, enter your first name or nickname to personalize your
              Kusina dashboard.
            </Text>

            <View style={styles.inputCard}>
              <Text style={styles.inputLabel}>YOUR NAME OR NICKNAME</Text>
              <TextInput
                value={nameInput}
                onChangeText={setNameInput}
                placeholder="e.g., Chef"
                placeholderTextColor={colors.textMuted}
                style={styles.textInput}
                maxLength={24}
                returnKeyType="done"
              />
              <View style={styles.quickNamesRow}>
                {['Chef', 'Kusinero', 'Ate', 'Kuya'].map((preset) => (
                  <TouchableOpacity
                    key={preset}
                    onPress={() => setNameInput(preset)}
                    style={[
                      styles.miniChip,
                      nameInput.trim() === preset && styles.miniChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.miniChipText,
                        nameInput.trim() === preset && styles.miniChipTextActive,
                      ]}
                    >
                      {preset}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        );

      case 3: {
        const dishes = timeContext.suggestedDishes;
        const currentSample = dishes[demoSpinIndex % dishes.length];
        return (
          <View style={styles.centerBlock}>
            <UlamMateAnimatedIcon size={stepMascotSize} variant="mascot" />
            <Text style={styles.stepTitle}>Time-Smart Ulam Picker</Text>
            <Text style={styles.bodyCopy}>
              {timeContext.greeting}, {displayName}! Tap shuffle to preview{' '}
              <Text style={styles.boldText}>{timeContext.mealCategory.toLowerCase()}</Text> picks
              from UlamMate’s offline recipe collection.
            </Text>

            <View style={styles.showcaseCard}>
              <View style={styles.cardTopRow}>
                <Text style={styles.tagPill}>
                  {timeContext.emoji} {currentSample.tag}
                </Text>
                <Text style={styles.metaText}>⏱ {currentSample.time}</Text>
              </View>
              <Text style={styles.dishTitle}>{currentSample.name}</Text>
              <Text style={styles.dishSub}>
                {timeContext.windowLabel} • Est. Cost: {currentSample.cost}
              </Text>

              <TouchableOpacity
                style={styles.shuffleBtn}
                onPress={() => setDemoSpinIndex((i) => i + 1)}
                activeOpacity={0.85}
              >
                <Text style={styles.shuffleBtnText}>🎲 Try Another {timeContext.mealCategory}</Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      }

      case 4:
        return (
          <View style={styles.centerBlock}>
            <UlamMateAnimatedIcon size={stepMascotSize} variant="mascot" />
            <Text style={styles.stepTitle}>Cook With What You Have</Text>
            <Text style={styles.bodyCopy}>
              Check off ingredients in your Pantry—UlamMate ranks Filipino recipes you can cook right
              now without a grocery run.
            </Text>

            <View style={styles.chipGrid}>
              {DEMO_PANTRY_ITEMS.map((item) => {
                const selected = demoPantry.includes(item.id);
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => toggleDemoPantry(item.id)}
                    style={[styles.ingredientChip, selected && styles.ingredientChipActive]}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.chipEmoji}>{item.emoji}</Text>
                    <Text
                      style={[
                        styles.ingredientChipText,
                        selected && styles.ingredientChipTextActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.matchBanner}>
              <Text style={[styles.matchBannerText, isNarrow && { fontSize: 12 }]}>
                ✨{' '}
                <Text style={{ fontWeight: '800', color: colors.success }}>
                  {matchedDishesCount} Pinoy ulam recipes
                </Text>{' '}
                unlocked with your selection!
              </Text>
            </View>
          </View>
        );

      case 5:
        return (
          <View style={styles.centerBlock}>
            <UlamMateAnimatedIcon size={compactMascotSize} variant="mascot" />
            <Text style={styles.stepTitle}>Pick Your Kusina Vibes</Text>
            <Text style={styles.bodyCopy}>
              Select the styles of ulam you love most, or leave unselected to explore all categories.
            </Text>

            <View style={styles.vibeGrid}>
              {KUSINA_VIBES.map((vibe) => (
                <MemoVibeCard
                  key={vibe.id}
                  vibe={vibe}
                  active={kusinaVibes.includes(vibe.id)}
                  onPress={() => toggleVibe(vibe.id)}
                  styles={styles}
                />
              ))}
            </View>
          </View>
        );

      case 6:
        return (
          <View style={styles.centerBlock}>
            <UlamMateAnimatedIcon size={compactMascotSize} variant="mascot" />
            <Text style={styles.stepTitle}>Skill & Budget Comfort</Text>
            <Text style={styles.bodyCopy}>
              UlamMate lets you filter every recipe by cooking skill and typical palengke budget.
            </Text>

            <Text style={styles.sectionLabel}>COOKING EXPERIENCE</Text>
            <View style={styles.stackList}>
              {SKILL_OPTIONS.map((opt) => (
                <MemoSkillRow
                  key={opt.id}
                  opt={opt}
                  active={skillLevel === opt.id}
                  onPress={() => setSkillLevel(opt.id)}
                  styles={styles}
                />
              ))}
            </View>

            <Text style={[styles.sectionLabel, { marginTop: 14 }]}>TYPICAL ULAM BUDGET</Text>
            <View style={styles.budgetRow}>
              {BUDGET_OPTIONS.map((b) => (
                <MemoBudgetCard
                  key={b.id}
                  b={b}
                  active={budgetTier === b.id}
                  onPress={() => setBudgetTier(b.id)}
                  styles={styles}
                />
              ))}
            </View>
          </View>
        );

      case 7:
        return (
          <View style={styles.centerBlock}>
            <UlamMateAnimatedIcon size={compactMascotSize} variant="mascot" />
            <Text style={styles.stepTitle}>Never Forget to Cook 🍲</Text>
            <Text style={styles.bodyCopy}>
              Tap any meal below to toggle daily dish picks for{' '}
              <Text style={styles.boldText}>Almusal (6:00 AM), Tanghalian (12:00 PM), and Hapunan (6:00 PM)</Text>.
            </Text>

            {/* Interactive Meal reminder rows */}
            <View style={styles.stackList}>
              {(
                [
                  { key: 'breakfast', emoji: '🌅', label: 'Almusal (Breakfast)', time: '6:00 AM' },
                  { key: 'lunch', emoji: '☀️', label: 'Tanghalian (Lunch)', time: '12:00 PM' },
                  { key: 'dinner', emoji: '🌙', label: 'Hapunan (Dinner)', time: '6:00 PM' },
                ] as const
              ).map((item) => {
                const enabled = Boolean(mealNotifications[item.key]);
                return (
                  <TouchableOpacity
                    key={item.key}
                    activeOpacity={0.82}
                    onPress={() =>
                      setMealNotifications((prev) => ({
                        ...prev,
                        [item.key]: !prev[item.key],
                      }))
                    }
                    style={[
                      styles.notifPreviewRow,
                      !enabled && { opacity: 0.55 },
                    ]}
                  >
                    <Text style={styles.rowEmoji}>{item.emoji}</Text>
                    <View style={styles.rowTextWrap}>
                      <Text style={styles.rowTitle}>{item.label}</Text>
                      <Text style={styles.rowDesc}>
                        {enabled ? `${item.time} daily` : 'Paused'}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.notifTimeBadge,
                        !enabled && { backgroundColor: colors.surfaceElevated },
                      ]}
                    >
                      <Text
                        style={[
                          styles.notifTimeBadgeText,
                          !enabled && { color: colors.textSecondary },
                        ]}
                      >
                        {enabled ? item.time : 'Off'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* CTA Buttons */}
            {notifRequestState === 'granted' ? (
              <View style={styles.notifGrantedBanner}>
                <Text style={styles.notifGrantedText}>
                  ✅ Notifications enabled! You will hear from us at meal time.
                </Text>
              </View>
            ) : notifRequestState === 'denied' ? (
              <View style={styles.notifDeniedBanner}>
                <Text style={styles.notifDeniedText}>
                  Notifications skipped. You can enable them anytime in device Settings.
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.allowNotifBtn, notifRequestState === 'requesting' && { opacity: 0.65 }]}
                onPress={handleAllowNotifications}
                activeOpacity={0.88}
                disabled={notifRequestState === 'requesting'}
              >
                <Text style={styles.allowNotifBtnText}>
                  {notifRequestState === 'requesting' ? 'Requesting…' : '🔔 Allow Notifications'}
                </Text>
              </TouchableOpacity>
            )}

            {notifRequestState !== 'granted' && (
              <TouchableOpacity
                onPress={handleSkipNotifications}
                style={styles.skipNotifLink}
                hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
              >
                <Text style={styles.skipNotifLinkText}>Skip for now</Text>
              </TouchableOpacity>
            )}
          </View>
        );

      case 8:
      default:
        return (
          <View style={styles.centerBlock}>
            <ConfettiBurst />
            <UlamMateAnimatedIcon size={heroMascotSize} variant="full" style={styles.mascotSpacing} />
            <View style={[styles.pillBadge, { backgroundColor: colors.successSoft, borderColor: colors.success }]}>
              <Text style={[styles.pillBadgeText, { color: colors.success }]}>
                KUSINA PROFILE READY
              </Text>
            </View>
            <Text style={[styles.heroTitle, isNarrow && { fontSize: 24, lineHeight: 31 }]}>
              {timeContext.greeting},{'\n'}
              <Text style={styles.accentText}>{displayName}!</Text>
            </Text>
            <Text style={styles.bodyCopy}>
              Your offline Filipino recipe library is ready. Next up: a quick 5-step spotlight tour of your tabs.
            </Text>

            <View style={styles.summaryBox}>
              <Text style={styles.summaryLine}>
                🍲{' '}
                <Text style={styles.boldText}>
                  {kusinaVibes.length > 0
                    ? `${kusinaVibes.length} Kusina Vibe${kusinaVibes.length > 1 ? 's' : ''}`
                    : 'All Categories'}
                </Text>{' '}
                selected
              </Text>
              <Text style={styles.summaryLine}>
                👨‍🍳 Skill:{' '}
                <Text style={styles.boldText}>
                  {SKILL_OPTIONS.find((s) => s.id === skillLevel)?.label}
                </Text>
              </Text>
              <Text style={styles.summaryLine}>
                💰 Budget:{' '}
                <Text style={styles.boldText}>
                  {BUDGET_OPTIONS.find((b) => b.id === budgetTier)?.label} (
                  {BUDGET_OPTIONS.find((b) => b.id === budgetTier)?.range})
                </Text>
              </Text>
            </View>
          </View>
        );
    }
  };

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Top Progress Header */}
        <View style={[styles.header, { paddingHorizontal: horizontalPadding, maxWidth: isTablet ? 640 : 540, width: '100%', alignSelf: 'center' }]}>
          <View style={styles.headerTopRow}>
            {step > 1 ? (
              <TouchableOpacity onPress={handleBack} style={styles.navPill}>
                <Text style={styles.navPillText}>← Back</Text>
              </TouchableOpacity>
            ) : (
              <View style={{ width: 56 }} />
            )}

            <Text style={styles.stepIndicator}>
              {step} / {TOTAL_STEPS}
            </Text>

            {onSkip && step < TOTAL_STEPS ? (
              <TouchableOpacity onPress={onSkip} style={styles.navPill}>
                <Text style={styles.skipText}>Skip</Text>
              </TouchableOpacity>
            ) : (
              <View style={{ width: 56 }} />
            )}
          </View>

          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
          </View>
        </View>

        {/* Animated Step Content */}
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingHorizontal: horizontalPadding },
            isCompactHeight && { paddingVertical: 6 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Reanimated.View
            key={step}
            entering={FadeIn.duration(180)}
            style={[
              styles.animatedPane,
              {
                maxWidth: isTablet ? 640 : 520,
                alignSelf: 'center',
                backgroundColor: colors.background,
              },
            ]}
          >
            {renderStepBody()}
          </Reanimated.View>
        </ScrollView>

        {/* Bottom Primary CTA */}
        <View style={[styles.footer, { paddingHorizontal: horizontalPadding, maxWidth: isTablet ? 640 : 540, width: '100%', alignSelf: 'center' }]}>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={handleNext}
            activeOpacity={0.88}
          >
            <Text style={styles.primaryBtnText}>
              {step === 1
                ? 'Get Started'
                : step === TOTAL_STEPS
                ? 'Enter UlamMate & Start Tour →'
                : 'Continue'}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const createStyles = (PALETTE: OnboardingPalette) =>
  StyleSheet.create({
  splashSafeArea: {
    flex: 1,
    backgroundColor: PALETTE.bg,
  },
  splashContainer: {
    flex: 1,
    backgroundColor: PALETTE.bg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  splashCenter: {
    alignItems: 'center',
    width: '100%',
  },
  splashLoaderTrack: {
    marginTop: 22,
    width: 160,
    height: 6,
    borderRadius: 999,
    backgroundColor: PALETTE.surfaceAlt,
    overflow: 'hidden',
  },
  splashLoaderFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: PALETTE.primary,
  },
  splashHint: {
    marginTop: 12,
    fontSize: 12,
    fontWeight: '600',
    color: PALETTE.textMuted,
  },
  safeArea: {
    flex: 1,
    backgroundColor: PALETTE.bg,
  },
  container: {
    flex: 1,
    backgroundColor: PALETTE.bg,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 14 : 8,
    paddingBottom: 10,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  navPill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: PALETTE.surface,
    borderWidth: 1,
    borderColor: PALETTE.border,
  },
  navPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: PALETTE.text,
  },
  skipText: {
    fontSize: 13,
    fontWeight: '700',
    color: PALETTE.textMuted,
  },
  stepIndicator: {
    fontSize: 13,
    fontWeight: '800',
    color: PALETTE.textMuted,
  },
  progressTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: PALETTE.surfaceAlt,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: PALETTE.primary,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  animatedPane: {
    width: '100%',
  },
  centerBlock: {
    alignItems: 'center',
    width: '100%',
  },
  mascotSpacing: {
    marginVertical: 10,
  },
  pillBadge: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: PALETTE.surface,
    borderWidth: 1,
    borderColor: PALETTE.border,
    marginBottom: 8,
  },
  pillBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: PALETTE.primary,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: PALETTE.text,
    textAlign: 'center',
    lineHeight: 35,
    marginTop: 6,
    marginBottom: 10,
  },
  stepTitle: {
    fontSize: 23,
    fontWeight: '900',
    color: PALETTE.text,
    textAlign: 'center',
    lineHeight: 29,
    marginTop: 8,
    marginBottom: 8,
  },
  accentText: {
    color: PALETTE.primary,
  },
  bodyCopy: {
    fontSize: 14.5,
    lineHeight: 21,
    color: PALETTE.textMuted,
    textAlign: 'center',
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  boldText: {
    fontWeight: '800',
    color: PALETTE.text,
  },
  inputCard: {
    width: '100%',
    backgroundColor: PALETTE.surface,
    borderRadius: 20,
    padding: 15,
    borderWidth: 1.5,
    borderColor: PALETTE.border,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: PALETTE.textMuted,
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: PALETTE.white,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: PALETTE.border,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 17,
    fontWeight: '700',
    color: '#2B1E16',
  },
  quickNamesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  miniChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: PALETTE.white,
    borderWidth: 1,
    borderColor: PALETTE.border,
  },
  miniChipActive: {
    backgroundColor: PALETTE.primary,
    borderColor: PALETTE.primary,
  },
  miniChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2B1E16',
  },
  miniChipTextActive: {
    color: PALETTE.white,
  },
  showcaseCard: {
    width: '100%',
    backgroundColor: PALETTE.surface,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1.5,
    borderColor: PALETTE.border,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  tagPill: {
    fontSize: 11,
    fontWeight: '800',
    color: PALETTE.primary,
    backgroundColor: PALETTE.white,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
  metaText: {
    fontSize: 12,
    fontWeight: '700',
    color: PALETTE.textMuted,
  },
  dishTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: PALETTE.text,
    marginBottom: 4,
  },
  dishSub: {
    fontSize: 13,
    fontWeight: '600',
    color: PALETTE.textMuted,
    marginBottom: 14,
  },
  shuffleBtn: {
    backgroundColor: PALETTE.white,
    borderWidth: 1.5,
    borderColor: PALETTE.primary,
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
  },
  shuffleBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: PALETTE.primary,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 9,
    width: '100%',
  },
  ingredientChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 13,
    borderRadius: 999,
    backgroundColor: PALETTE.surface,
    borderWidth: 1.5,
    borderColor: PALETTE.border,
    gap: 6,
  },
  ingredientChipActive: {
    backgroundColor: PALETTE.primary,
    borderColor: PALETTE.primaryDark,
  },
  chipEmoji: {
    fontSize: 15,
  },
  ingredientChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: PALETTE.text,
  },
  ingredientChipTextActive: {
    color: PALETTE.white,
  },
  matchBanner: {
    marginTop: 16,
    width: '100%',
    padding: 13,
    borderRadius: 16,
    backgroundColor: PALETTE.herbSoft,
    borderWidth: 1,
    borderColor: PALETTE.herbBorder,
    alignItems: 'center',
  },
  matchBannerText: {
    fontSize: 13,
    lineHeight: 19,
    color: PALETTE.herb,
    fontWeight: '600',
    textAlign: 'center',
    flexShrink: 1,
  },
  vibeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    width: '100%',
  },
  vibeCard: {
    width: '48%',
    backgroundColor: PALETTE.surface,
    borderRadius: 18,
    padding: 13,
    borderWidth: 1.5,
    borderColor: PALETTE.border,
  },
  vibeCardActive: {
    backgroundColor: '#FFF0E8',
    borderColor: PALETTE.primary,
  },
  vibeEmoji: {
    fontSize: 22,
    marginBottom: 6,
  },
  vibeTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: PALETTE.text,
    marginBottom: 2,
  },
  vibeTitleActive: {
    color: PALETTE.primaryDark,
  },
  vibeSub: {
    fontSize: 11,
    color: PALETTE.textMuted,
    lineHeight: 15,
  },
  sectionLabel: {
    alignSelf: 'flex-start',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: PALETTE.textMuted,
    marginBottom: 8,
  },
  stackList: {
    width: '100%',
    gap: 9,
  },
  selectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PALETTE.surface,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1.5,
    borderColor: PALETTE.border,
  },
  selectRowActive: {
    backgroundColor: '#FFF0E8',
    borderColor: PALETTE.primary,
  },
  rowEmoji: {
    fontSize: 22,
    marginRight: 10,
  },
  rowTextWrap: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: PALETTE.text,
  },
  rowTitleActive: {
    color: PALETTE.primaryDark,
  },
  rowDesc: {
    fontSize: 12,
    color: PALETTE.textMuted,
    marginTop: 2,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: PALETTE.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: {
    borderColor: PALETTE.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: PALETTE.primary,
  },
  budgetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    width: '100%',
  },
  budgetCard: {
    flex: 1,
    backgroundColor: PALETTE.surface,
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderWidth: 1.5,
    borderColor: PALETTE.border,
    alignItems: 'center',
  },
  budgetCardActive: {
    backgroundColor: '#FFF0E8',
    borderColor: PALETTE.primary,
  },
  budgetLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: PALETTE.text,
    textAlign: 'center',
    marginBottom: 3,
  },
  budgetLabelActive: {
    color: PALETTE.primaryDark,
  },
  budgetRange: {
    fontSize: 11,
    fontWeight: '700',
    color: PALETTE.textMuted,
  },
  summaryBox: {
    width: '100%',
    backgroundColor: PALETTE.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: PALETTE.border,
    gap: 8,
  },
  summaryLine: {
    fontSize: 14,
    color: PALETTE.textMuted,
    fontWeight: '600',
  },
  notifPresetRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  presetChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: PALETTE.surface,
    borderWidth: 1.5,
    borderColor: PALETTE.border,
  },
  presetChipActive: {
    backgroundColor: PALETTE.primary,
    borderColor: PALETTE.primary,
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '800',
    color: PALETTE.text,
  },
  presetChipTextActive: {
    color: PALETTE.white,
  },
  notifCard: {
    backgroundColor: PALETTE.surface,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1.5,
    borderColor: PALETTE.border,
  },
  notifCardActive: {
    backgroundColor: '#FFF0E8',
    borderColor: PALETTE.primary,
  },
  notifTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  notifTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  notifWindowText: {
    fontSize: 11,
    fontWeight: '700',
    color: PALETTE.textMuted,
  },
  togglePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: PALETTE.surfaceAlt,
  },
  togglePillActive: {
    backgroundColor: PALETTE.herb,
  },
  togglePillText: {
    fontSize: 11,
    fontWeight: '900',
    color: PALETTE.textMuted,
  },
  togglePillTextActive: {
    color: PALETTE.white,
  },
  notifSampleText: {
    fontSize: 12.5,
    color: PALETTE.textMuted,
    fontStyle: 'italic',
  },
  featureCard: {
    width: '100%',
    backgroundColor: PALETTE.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: PALETTE.border,
  },
  featureHeader: {
    fontSize: 15,
    fontWeight: '900',
    color: PALETTE.text,
    marginBottom: 6,
  },
  featureDetail: {
    fontSize: 13.5,
    lineHeight: 20,
    color: PALETTE.textMuted,
  },
  footer: {
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 20 : 18,
    backgroundColor: PALETTE.bg,
  },
  primaryBtn: {
    backgroundColor: PALETTE.primary,
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
    shadowColor: PALETTE.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryBtnText: {
    color: PALETTE.white,
    fontSize: 16,
    fontWeight: '800',
  },

  // notification step styles
  notifPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PALETTE.surface,
    borderRadius: 14,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: PALETTE.border,
  },
  notifTimeBadge: {
    backgroundColor: PALETTE.surfaceAlt,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  notifTimeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: PALETTE.textMuted,
  },
  allowNotifBtn: {
    backgroundColor: PALETTE.primary,
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
    width: '100%',
    shadowColor: PALETTE.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 4,
    marginTop: 4,
  },
  allowNotifBtnText: {
    color: PALETTE.white,
    fontSize: 15,
    fontWeight: '800',
  },
  skipNotifLink: {
    alignItems: 'center',
    marginTop: 10,
  },
  skipNotifLinkText: {
    fontSize: 13,
    color: PALETTE.textMuted,
    textDecorationLine: 'underline',
  },
  notifGrantedBanner: {
    backgroundColor: PALETTE.herbSoft,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: PALETTE.herbBorder,
    marginTop: 4,
    width: '100%',
  },
  notifGrantedText: {
    fontSize: 13,
    color: PALETTE.herb,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 19,
  },
  notifDeniedBanner: {
    backgroundColor: PALETTE.surfaceAlt,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: PALETTE.border,
    marginTop: 4,
    width: '100%',
  },
  notifDeniedText: {
    fontSize: 13,
    color: PALETTE.textMuted,
    textAlign: 'center',
    lineHeight: 19,
  },
  });

export default OnboardingFlow;
