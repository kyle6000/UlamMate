import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Animated,
  AppState,
  Modal,
  Pressable,
  useWindowDimensions,
  InteractionManager,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Recipe, CookingLogEntry } from '../../src/types';
import {
  getAllRecipes,
  getCachedUserName,
  getCookingHistory,
  getUserName,
  subscribeCookingHistory,
  subscribeUserName,
  useBookmarks,
} from '../../src/db';
import { useResponsive } from '../../src/hooks/useResponsive';
import { ThemeColors } from '../../src/constants/theme';
import { useTheme } from '../../src/context/ThemeContext';
import { getRecipeImage } from '../../src/constants/recipeImages';
import { HamburgerMenuButton, useSideNav } from '../../src/context/SideNavContext';
import { CookingActivityChart } from '../../src/components/CookingActivityChart';

type TimePeriod = 'morning' | 'afternoon' | 'evening';

const DAILY_SUGGESTION_KEY = 'ulammate_time_suggestion_v1';

const MORNING_DISH_IDS = [
  'scrambled-egg-tomatoes',
  'tortang-talong',
  'ginisang-sardinas-egg',
  'corned-beef-guisado',
  'arroz-caldo',
  'tortang-giniling',
  'ginisang-pechay-tokwa',
];

const AFTERNOON_DISH_IDS = [
  'classic-chicken-adobo',
  'pork-sinigang',
  'pork-menudo',
  'chicken-afritada',
  'pork-bistek-tagalog',
  'ginisang-munggo',
  'pinakbet-tagalog',
  'bistek-bangus',
  'sarciadong-isda',
  'chicken-curry-filipino',
];

const EVENING_DISH_IDS = [
  'chicken-tinola',
  'nilagang-baboy',
  'sinigang-bangus',
  'pork-humba',
  'pork-pochero',
  'sinampalukang-manok',
  'arroz-caldo',
  'laing-bicol',
  'crispy-tofu-sisig',
  'canned-tuna-sisig',
];

function getTimeContext(date: Date = new Date()): {
  period: TimePeriod;
  greetingPrefix: string;
  periodLabel: string;
  icon: keyof typeof Ionicons.glyphMap;
} {
  const hour = date.getHours();
  if (hour >= 6 && hour < 14) {
    return {
      period: 'morning',
      greetingPrefix: 'Magandang umaga',
      periodLabel: 'Morning Pick · Great for Breakfast',
      icon: 'sunny-outline',
    };
  }
  if (hour >= 14 && hour < 18) {
    return {
      period: 'afternoon',
      greetingPrefix: 'Magandang hapon',
      periodLabel: 'Afternoon Pick · Tanghalian & Merienda',
      icon: 'partly-sunny-outline',
    };
  }
  return {
    period: 'evening',
    greetingPrefix: 'Magandang gabi',
    periodLabel: 'Evening Pick · Comforting Dinner',
    icon: 'moon-outline',
  };
}

export default function KusinaDashboardScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ openDrawer?: string }>();
  const insets = useSafeAreaInsets();
  const { bookmarks } = useBookmarks();
  const { width } = useWindowDimensions();
  const { isTabletLandscape, horizontalPadding } = useResponsive();
  const { colors, shadows, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const isNarrow = width < 340;
  const tileWidthStyle = isNarrow
    ? { width: '100%' as const }
    : isTabletLandscape
    ? { width: '23.5%' as const }
    : undefined;

  const [userName, setUserName] = useState<string | null>(() => getCachedUserName());

  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [cookingHistory, setCookingHistory] = useState<CookingLogEntry[]>([]);
  const [suggestedRecipe, setSuggestedRecipe] = useState<Recipe | null>(null);
  const [suggestionDismissed, setSuggestionDismissed] = useState(false);

  const { openDrawer } = useSideNav();

  const [timeCtx, setTimeCtx] = useState(() => getTimeContext());
  const [fadeAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (params.openDrawer === '1') {
      openDrawer();
      router.setParams({ openDrawer: undefined });
    }
  }, [params.openDrawer]);

  useFocusEffect(
    useCallback(() => {
      setTimeCtx(getTimeContext());
      const refresh = () => {
        Promise.all([getCookingHistory(), getAllRecipes()])
          .then(([hist, all]) => {
            setCookingHistory(hist);
            setRecipes(all);
          })
          .catch(() => {});
      };
      if (Platform.OS === 'web') {
        refresh();
        return undefined;
      }
      const task = InteractionManager.runAfterInteractions(refresh);
      return () => task.cancel();
    }, [])
  );

  useEffect(() => {
    const unsubHistory = subscribeCookingHistory((entries) => {
      setCookingHistory(entries);
    });
    const unsubUserName = subscribeUserName((nextName) => {
      setUserName(nextName && nextName.trim().length > 0 ? nextName.trim() : null);
    });
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        setTimeCtx(getTimeContext());
      }
    });

    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 380,
      useNativeDriver: Platform.OS !== 'web',
    }).start();

    async function init() {
      try {
        const [savedName, allRecipes, hist] = await Promise.all([
          getUserName(),
          getAllRecipes(),
          getCookingHistory(),
        ]);
        setRecipes(allRecipes);
        setCookingHistory(hist);

        if (savedName && savedName.trim().length > 0) {
          setUserName(savedName.trim());
        }

        // Load or pick a single time-suitable suggestion per date+period (do not re-suggest every time)
        const now = new Date();
        const todayStr = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
        const ctx = getTimeContext(now);

        let picked: Recipe | null = null;
        try {
          const cachedRaw = await AsyncStorage.getItem(DAILY_SUGGESTION_KEY);
          if (cachedRaw) {
            const cached = JSON.parse(cachedRaw);
            if (cached.date === todayStr && cached.period === ctx.period) {
              if (cached.dismissed) {
                setSuggestionDismissed(true);
              }
              picked = allRecipes.find((r) => r.id === cached.recipeId) || null;
            }
          }
        } catch {
          // ignore cache read error
        }

        if (!picked && allRecipes.length > 0) {
          const poolIds =
            ctx.period === 'morning'
              ? MORNING_DISH_IDS
              : ctx.period === 'afternoon'
              ? AFTERNOON_DISH_IDS
              : EVENING_DISH_IDS;
          const pool = allRecipes.filter((r) => poolIds.includes(r.id));
          const candidates = pool.length > 0 ? pool : allRecipes;
          picked = candidates[Math.floor(Math.random() * candidates.length)];

          try {
            await AsyncStorage.setItem(
              DAILY_SUGGESTION_KEY,
              JSON.stringify({
                date: todayStr,
                period: ctx.period,
                recipeId: picked.id,
                dismissed: false,
              })
            );
          } catch {
            // ignore
          }
        }

        setSuggestedRecipe(picked);
      } catch (e) {
        console.warn('Error loading dashboard:', e);
      }
    }

    init();
    return () => {
      unsubHistory();
      unsubUserName();
      appStateSub.remove();
    };
  }, []);

  const handleDismissSuggestion = async () => {
    setSuggestionDismissed(true);
    try {
      const cachedRaw = await AsyncStorage.getItem(DAILY_SUGGESTION_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        cached.dismissed = true;
        await AsyncStorage.setItem(DAILY_SUGGESTION_KEY, JSON.stringify(cached));
      }
    } catch {
      // ignore
    }
  };

  return (
    <View style={[styles.safeArea, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.contentContainer, { paddingBottom: insets.bottom + 88 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header with Greeting + Name and Hamburger Menu Button */}
        <Animated.View style={[styles.header, { opacity: fadeAnim }]}>
          <View style={styles.greetingTextBlock}>
            <Text style={styles.greetingTitle} numberOfLines={2}>
              {timeCtx.greetingPrefix}
              {userName ? `, ${userName}!` : '!'}
            </Text>
            <Text style={styles.greetingSubtitle}>
              Welcome to your UlamMate Kusina
            </Text>
          </View>

          <HamburgerMenuButton />
        </Animated.View>

        {/* Time-Based Dish Suggestion (cached per time-of-day) */}
        {!suggestionDismissed && suggestedRecipe && (
          <View style={[styles.suggestionCard, shadows.hero]}>
            <View style={styles.suggestionTopRow}>
              <View style={styles.periodPill}>
                <Ionicons name={timeCtx.icon} size={13} color={colors.white} />
                <Text style={styles.periodPillText}>{timeCtx.periodLabel}</Text>
              </View>
              <TouchableOpacity
                onPress={handleDismissSuggestion}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={18} color="rgba(255,255,255,0.8)" />
              </TouchableOpacity>
            </View>

            <View style={styles.suggestionBodyRow}>
              {getRecipeImage(suggestedRecipe.id, suggestedRecipe.imageUri) ? (
                <Image
                  source={getRecipeImage(suggestedRecipe.id, suggestedRecipe.imageUri)!}
                  style={styles.suggestionDishImage}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  transition={150}
                />
              ) : (
                <View style={styles.suggestionIconFallback}>
                  <Ionicons
                    name={(suggestedRecipe.iconName as any) || 'restaurant'}
                    size={28}
                    color={colors.primary}
                  />
                </View>
              )}
              <View style={styles.suggestionTextCol}>
                <Text style={styles.suggestionTitle} numberOfLines={2}>
                  {suggestedRecipe.title}
                </Text>
                <Text style={styles.suggestionSubtitle} numberOfLines={2}>
                  {suggestedRecipe.subtitle}
                </Text>
                <Text style={styles.suggestionMeta}>
                  ~₱{suggestedRecipe.estimatedCostPhp} · {suggestedRecipe.totalTimeMins} mins · {suggestedRecipe.skillLevel}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => router.push(`/recipe/${suggestedRecipe.id}`)}
              style={styles.cookThisBtn}
            >
              <Ionicons name="restaurant-outline" size={16} color={colors.primary} />
              <Text style={styles.cookThisBtnText}>View Recipe</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Animated Cooking Activity Graph */}
        <CookingActivityChart
          history={cookingHistory}
          onLogPress={() => router.push('/(tabs)/decide' as any)}
        />

        {/* Quick Dashboard Shortcuts */}
        <Text style={[styles.sectionLabel, { paddingHorizontal: horizontalPadding }]}>Explore Your Kusina</Text>
        <View style={[styles.grid, { paddingHorizontal: horizontalPadding }]}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push('/(tabs)/decide')}
            style={[styles.dashCard, shadows.card, tileWidthStyle]}
          >
            <View style={[styles.dashIconBox, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="sparkles" size={22} color={colors.primary} />
            </View>
            <Text style={styles.dashCardTitle}>Decide My Ulam</Text>
            <Text style={styles.dashCardDesc}>
              Filter {recipes.length} dishes or spin the Zero-Stress Picker.
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push('/(tabs)/pantry')}
            style={[styles.dashCard, shadows.card, tileWidthStyle]}
          >
            <View style={[styles.dashIconBox, { backgroundColor: colors.successSoft }]}>
              <Ionicons name="basket" size={22} color={colors.success} />
            </View>
            <Text style={styles.dashCardTitle}>Pantry Match</Text>
            <Text style={styles.dashCardDesc}>
              Tap ingredients at home and see what you can cook now.
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push('/(tabs)/plano' as any)}
            style={[styles.dashCard, shadows.card, tileWidthStyle]}
          >
            <View style={[styles.dashIconBox, { backgroundColor: colors.warningSoft }]}>
              <Ionicons name="calendar" size={22} color={colors.warning} />
            </View>
            <Text style={styles.dashCardTitle}>Plano & Palengke</Text>
            <Text style={styles.dashCardDesc}>
              Plan your 7-day ulam & baon and auto-generate your market list.
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push('/(tabs)/saved')}
            style={[styles.dashCard, shadows.card, tileWidthStyle]}
          >
            <View
              style={[
                styles.dashIconBox,
                { backgroundColor: isDark ? '#252B48' : '#E0E7FF' },
              ]}
            >
              <Ionicons name="bookmark" size={22} color={isDark ? '#818CF8' : '#4338CA'} />
            </View>
            <Text style={styles.dashCardTitle}>
              Favorites ({bookmarks.length})
            </Text>
            <Text style={styles.dashCardDesc}>
              Your saved go-to ulam & recent cooking history.
            </Text>
          </TouchableOpacity>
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
  },
  logoRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginRight: 8,
  },
  logoImage: {
    width: 52,
    height: 52,
    backgroundColor: 'transparent',
  },
  greetingTextBlock: {
    flex: 1,
  },
  greetingTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  greetingSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  aboutBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  suggestionCard: {
    marginHorizontal: 18,
    marginBottom: 20,
    backgroundColor: colors.primary,
    borderRadius: 20,
    padding: 16,
    gap: 12,
  },
  suggestionTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  periodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  periodPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.white,
    letterSpacing: 0.4,
  },
  suggestionBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  suggestionDishImage: {
    width: 72,
    height: 72,
    borderRadius: 14,
    backgroundColor: colors.white,
  },
  suggestionIconFallback: {
    width: 72,
    height: 72,
    borderRadius: 14,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionTextCol: {
    flex: 1,
    gap: 3,
  },
  suggestionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.white,
  },
  suggestionSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.88)',
    lineHeight: 16,
  },
  suggestionMeta: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.95)',
    marginTop: 2,
  },
  cookThisBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.white,
    borderRadius: 12,
    paddingVertical: 10,
  },
  cookThisBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
  },
  sectionLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 18,
    gap: 10,
  },
  dashCard: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  dashIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dashCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  dashCardDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  drawerOverlay: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  drawerBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.overlay,
  },
  drawerPanel: {
    width: '78%',
    maxWidth: 300,
    height: '100%',
    backgroundColor: colors.background,
    paddingHorizontal: 18,
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: -4, height: 0 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 12,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  drawerBrand: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primary,
  },
  drawerTagline: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  drawerCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerLinks: {
    marginTop: 18,
    gap: 10,
  },
  drawerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  drawerItemIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerItemTextCol: {
    flex: 1,
    gap: 2,
  },
  drawerItemTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  drawerItemSub: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  drawerFooter: {
    marginTop: 'auto',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    alignItems: 'center',
  },
  drawerVersion: {
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: '600',
  },
});
