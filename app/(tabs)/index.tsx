import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Image,
  Animated,
  Easing,
  Modal,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Recipe, CookingLogEntry } from '../../src/types';
import {
  getAllRecipes,
  getCookingHistory,
  getUserName,
  useBookmarks,
} from '../../src/db';
import { Colors, Shadows } from '../../src/constants/theme';
import { getRecipeImage } from '../../src/constants/recipeImages';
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
  if (hour < 12) {
    return {
      period: 'morning',
      greetingPrefix: 'Magandang umaga',
      periodLabel: 'Morning Pick · Great for Breakfast',
      icon: 'sunny-outline',
    };
  }
  if (hour < 18) {
    return {
      period: 'afternoon',
      greetingPrefix: 'Magandang hapon',
      periodLabel: 'Afternoon Pick · Hearty Lunch Idea',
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
  const isNarrow = width < 340;

  const [userName, setUserName] = useState<string | null>(null);

  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [cookingHistory, setCookingHistory] = useState<CookingLogEntry[]>([]);
  const [suggestedRecipe, setSuggestedRecipe] = useState<Recipe | null>(null);
  const [suggestionDismissed, setSuggestionDismissed] = useState(false);

  // Hamburger Side Drawer state & animation
  const [drawerVisible, setDrawerVisible] = useState(false);
  const drawerSlide = useRef(new Animated.Value(280)).current;
  const drawerBackdrop = useRef(new Animated.Value(0)).current;

  const openDrawer = () => {
    setDrawerVisible(true);
    drawerSlide.setValue(280);
    drawerBackdrop.setValue(0);
    Animated.parallel([
      Animated.timing(drawerSlide, {
        toValue: 0,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(drawerBackdrop, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeDrawer = (onDone?: () => void) => {
    Animated.parallel([
      Animated.timing(drawerSlide, {
        toValue: 280,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(drawerBackdrop, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setDrawerVisible(false);
      onDone?.();
    });
  };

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
      Promise.all([getCookingHistory(), getAllRecipes()])
        .then(([hist, all]) => {
          setCookingHistory(hist);
          setRecipes(all);
        })
        .catch(() => {});
    }, [])
  );

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 380,
      useNativeDriver: Platform.OS !== 'web',
    }).start();

    async function init() {
      try {
        const [savedName, allRecipes] = await Promise.all([
          getUserName(),
          getAllRecipes(),
        ]);
        setRecipes(allRecipes);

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
    <SafeAreaView style={styles.safeArea} edges={['top']}>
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

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={openDrawer}
            style={styles.aboutBtn}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityLabel="Open menu"
          >
            <Ionicons
              name="menu-outline"
              size={24}
              color={Colors.textCharcoal}
            />
          </TouchableOpacity>
        </Animated.View>

        {/* Time-Based Dish Suggestion (cached per time-of-day) */}
        {!suggestionDismissed && suggestedRecipe && (
          <View style={[styles.suggestionCard, Shadows.hero]}>
            <View style={styles.suggestionTopRow}>
              <View style={styles.periodPill}>
                <Ionicons name={timeCtx.icon} size={13} color={Colors.white} />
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
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.suggestionIconFallback}>
                  <Ionicons
                    name={(suggestedRecipe.iconName as any) || 'restaurant'}
                    size={28}
                    color={Colors.primary}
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
              <Ionicons name="restaurant-outline" size={16} color={Colors.primary} />
              <Text style={styles.cookThisBtnText}>View Recipe</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Animated Cooking Activity Graph */}
        <CookingActivityChart
          history={cookingHistory}
          onLogPress={() => router.push('/(tabs)/log-dish' as any)}
        />

        {/* Quick Dashboard Shortcuts */}
        <Text style={styles.sectionLabel}>Explore Your Kusina</Text>
        <View style={styles.grid}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push('/(tabs)/decide')}
            style={[styles.dashCard, Shadows.card, isNarrow && { width: '100%' }]}
          >
            <View style={[styles.dashIconBox, { backgroundColor: Colors.primaryLight }]}>
              <Ionicons name="sparkles" size={22} color={Colors.primary} />
            </View>
            <Text style={styles.dashCardTitle}>Decide My Ulam</Text>
            <Text style={styles.dashCardDesc}>
              Filter {recipes.length} dishes or spin the Zero-Stress Picker.
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push('/(tabs)/pantry')}
            style={[styles.dashCard, Shadows.card, isNarrow && { width: '100%' }]}
          >
            <View style={[styles.dashIconBox, { backgroundColor: Colors.accentGreenLight }]}>
              <Ionicons name="basket" size={22} color={Colors.accentGreenDark} />
            </View>
            <Text style={styles.dashCardTitle}>Pantry Match</Text>
            <Text style={styles.dashCardDesc}>
              Tap ingredients at home and see what you can cook now.
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push('/(tabs)/log-dish' as any)}
            style={[styles.dashCard, Shadows.card, isNarrow && { width: '100%' }]}
          >
            <View style={[styles.dashIconBox, { backgroundColor: '#FEF3C7' }]}>
              <Ionicons name="add-circle" size={22} color="#D97706" />
            </View>
            <Text style={styles.dashCardTitle}>Add & Log Ulam</Text>
            <Text style={styles.dashCardDesc}>
              Log your own dish, photo, and ingredients to Decide & Pantry.
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push('/(tabs)/saved')}
            style={[styles.dashCard, Shadows.card, isNarrow && { width: '100%' }]}
          >
            <View style={[styles.dashIconBox, { backgroundColor: '#E0E7FF' }]}>
              <Ionicons name="bookmark" size={22} color="#4338CA" />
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

      {/* Hamburger Side Navbar Drawer */}
      <Modal
        visible={drawerVisible}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={() => closeDrawer()}
      >
        <View style={styles.drawerOverlay}>
          <Animated.View style={[styles.drawerBackdrop, { opacity: drawerBackdrop }]}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => closeDrawer()} />
          </Animated.View>

          <Animated.View
            style={[
              styles.drawerPanel,
              {
                paddingTop: insets.top + 18,
                paddingBottom: insets.bottom + 24,
                transform: [{ translateX: drawerSlide }],
              },
            ]}
          >
            <View style={styles.drawerHeader}>
              <View>
                <Text style={styles.drawerBrand}>UlamMate</Text>
                <Text style={styles.drawerTagline}>Kusina Menu</Text>
              </View>
              <TouchableOpacity
                onPress={() => closeDrawer()}
                style={styles.drawerCloseBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={22} color={Colors.textCharcoal} />
              </TouchableOpacity>
            </View>

            <View style={styles.drawerLinks}>
              <TouchableOpacity
                activeOpacity={0.8}
                style={styles.drawerItem}
                onPress={() => closeDrawer(() => router.push('/(tabs)/basics'))}
              >
                <View style={[styles.drawerItemIcon, { backgroundColor: '#FEF3C7' }]}>
                  <Ionicons name="book-outline" size={20} color="#D97706" />
                </View>
                <View style={styles.drawerItemTextCol}>
                  <Text style={styles.drawerItemTitle}>Kitchen Skills</Text>
                  <Text style={styles.drawerItemSub}>Rice, gisa & heat control</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                style={styles.drawerItem}
                onPress={() => closeDrawer(() => router.push('/about'))}
              >
                <View style={[styles.drawerItemIcon, { backgroundColor: Colors.primaryLight }]}>
                  <Ionicons name="information-circle-outline" size={20} color={Colors.primary} />
                </View>
                <View style={styles.drawerItemTextCol}>
                  <Text style={styles.drawerItemTitle}>About UlamMate</Text>
                  <Text style={styles.drawerItemSub}>Reminders & app info</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.drawerFooter}>
              <Text style={styles.drawerVersion}>UlamMate v1.1.0</Text>
            </View>
          </Animated.View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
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
    color: Colors.textCharcoal,
    letterSpacing: -0.3,
  },
  greetingSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  aboutBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.borderWarm,
  },
  suggestionCard: {
    marginHorizontal: 18,
    marginBottom: 20,
    backgroundColor: Colors.primary,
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
    color: Colors.white,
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
    backgroundColor: Colors.white,
  },
  suggestionIconFallback: {
    width: 72,
    height: 72,
    borderRadius: 14,
    backgroundColor: Colors.white,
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
    color: Colors.white,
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
    backgroundColor: Colors.white,
    borderRadius: 12,
    paddingVertical: 10,
  },
  cookThisBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.primary,
  },
  sectionLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textCharcoal,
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
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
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
    color: Colors.textCharcoal,
  },
  dashCardDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 16,
  },
  drawerOverlay: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  drawerBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(26, 31, 29, 0.45)',
  },
  drawerPanel: {
    width: '78%',
    maxWidth: 300,
    height: '100%',
    backgroundColor: Colors.background,
    paddingHorizontal: 18,
    borderLeftWidth: 1,
    borderLeftColor: Colors.borderWarm,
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
    borderBottomColor: Colors.borderWarm,
  },
  drawerBrand: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.primary,
  },
  drawerTagline: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  drawerCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surfaceSoft,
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
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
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
    color: Colors.textCharcoal,
  },
  drawerItemSub: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  drawerFooter: {
    marginTop: 'auto',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.borderWarm,
    alignItems: 'center',
  },
  drawerVersion: {
    fontSize: 12,
    color: Colors.textMuted,
    fontWeight: '600',
  },
});
