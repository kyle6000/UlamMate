import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Platform,
  RefreshControl,
  Animated,
  TextInput,
  KeyboardAvoidingView,
  LayoutAnimation,
  UIManager,
  InteractionManager,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Recipe } from '../../src/types';
import {
  queryRecipes,
  matchesRecipeFilters,
  useDbReady,
  useBookmarks,
} from '../../src/db';
import { RecipeCard } from '../../src/components/RecipeCard';
import { DecideModal } from '../../src/components/DecideModal';
import { ThemeColors } from '../../src/constants/theme';
import { useTheme } from '../../src/context/ThemeContext';
import { HamburgerMenuButton } from '../../src/context/SideNavContext';
import { useResponsive } from '../../src/hooks/useResponsive';

const BUDGET_OPTIONS = [
  { value: 'all', label: 'Any Budget' },
  { value: 'Under ₱150', label: 'Under ₱150' },
  { value: '₱150 - ₱300', label: '₱150 - ₱300' },
  { value: '₱300+', label: '₱300+' },
];

const TIME_OPTIONS = [
  { value: 'all', label: 'Any Time' },
  { value: 'Under 20 mins', label: 'Under 20 mins' },
  { value: '25-35 mins', label: '25-35 mins' },
  { value: '45+ mins', label: '45+ mins' },
];

const SKILL_OPTIONS = [
  { value: 'all', label: 'Any Skill' },
  { value: 'Beginner', label: 'Beginner' },
  { value: 'Confident', label: 'Confident' },
];

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function DecideScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isSmallPhone, horizontalPadding, numColumns } = useResponsive();
  const { colors, shadows } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const isDbReady = useDbReady();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { bookmarks, toggleBookmark: handleToggleBookmark } = useBookmarks();
  const [refreshing, setRefreshing] = useState(false);

  // Search bar state
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<TextInput>(null);

  // Filters (strictly initialized to 'all' — decoupled from onboarding preferences)
  const [selectedBudget, setSelectedBudget] = useState<string>('all');
  const [selectedTime, setSelectedTime] = useState<string>('all');
  const [selectedSkill, setSelectedSkill] = useState<string>('all');
  const [myDishesOnly, setMyDishesOnly] = useState<boolean>(false);

  // Decide For Me Modal state
  const [decideModalVisible, setDecideModalVisible] = useState(false);
  const [chosenRecipe, setChosenRecipe] = useState<Recipe | null>(null);

  // Animations
  const [heroScale] = useState(() => new Animated.Value(0.92));
  const [heroFade] = useState(() => new Animated.Value(0));
  const [pulseAnim] = useState(() => new Animated.Value(1));
  const [btnScale] = useState(() => new Animated.Value(1));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(heroFade, {
        toValue: 1,
        duration: 400,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.spring(heroScale, {
        toValue: 1,
        friction: 7,
        tension: 45,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.08,
          duration: 1200,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1200,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
    );
    pulseLoop.start();

    return () => {
      pulseLoop.stop();
    };
  }, []);

  const loadData = useCallback(async () => {
    if (!isDbReady) return;
    try {
      const matched = await queryRecipes({
        budget: selectedBudget,
        time: selectedTime,
        skill: selectedSkill,
        searchQuery,
      });
      setRecipes(matched);
    } catch (e) {
      console.warn('Error loading recipes:', e);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, [isDbReady, selectedBudget, selectedTime, selectedSkill, searchQuery]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      const task = InteractionManager.runAfterInteractions(() => {
        loadData();
      });
      return () => task.cancel();
    }, [loadData])
  );

  const animateFilterChange = useCallback(() => {
    if (Platform.OS !== 'web') {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
  }, []);

  const handleSelectBudget = useCallback(
    (opt: string) => {
      animateFilterChange();
      setSelectedBudget(opt);
    },
    [animateFilterChange]
  );

  const handleSelectTime = useCallback(
    (opt: string) => {
      animateFilterChange();
      setSelectedTime(opt);
    },
    [animateFilterChange]
  );

  const handleSelectSkill = useCallback(
    (opt: string) => {
      animateFilterChange();
      setSelectedSkill(opt);
    },
    [animateFilterChange]
  );

  const handleOpenRecipe = useCallback(
    (id: string) => {
      router.push(`/recipe/${id}`);
    },
    [router]
  );

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const filteredRecipes = useMemo(() => {
    return recipes.filter((r) => {
      if (myDishesOnly && !r.isCustom) return false;
      return matchesRecipeFilters(r, {
        budget: selectedBudget,
        time: selectedTime,
        skill: selectedSkill,
        searchQuery,
      });
    });
  }, [recipes, myDishesOnly, selectedBudget, selectedTime, selectedSkill, searchQuery]);

  const displayedRecipes = useMemo(
    () => (isLoading && recipes.length === 0 ? [] : filteredRecipes),
    [isLoading, recipes.length, filteredRecipes]
  );

  const hasActiveFiltersOrSearch =
    myDishesOnly ||
    selectedBudget !== 'all' ||
    selectedTime !== 'all' ||
    selectedSkill !== 'all' ||
    searchQuery.trim().length > 0;

  const clearAllFilters = () => {
    setMyDishesOnly(false);
    setSearchQuery('');
    setSelectedBudget('all');
    setSelectedTime('all');
    setSelectedSkill('all');
    searchInputRef.current?.blur();
  };

  const handleDecideForMe = () => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      } catch (e) {
        // ignore
      }
    }

    const pool = filteredRecipes.length > 0 ? filteredRecipes : recipes;
    if (pool.length === 0) return;

    const randomIndex = Math.floor(Math.random() * pool.length);
    setChosenRecipe(pool[randomIndex]);
    setDecideModalVisible(true);
  };

  const handleReroll = () => {
    const pool = filteredRecipes.length > 0 ? filteredRecipes : recipes;
    if (pool.length <= 1) return;

    let nextPick: Recipe;
    do {
      const randomIndex = Math.floor(Math.random() * pool.length);
      nextPick = pool[randomIndex];
    } while (nextPick.id === chosenRecipe?.id);

    setChosenRecipe(nextPick);
  };

  const handleStartCooking = (recipe: Recipe) => {
    setDecideModalVisible(false);
    router.push(`/recipe/${recipe.id}`);
  };

  const contentPaddingBottom = insets.bottom + 100;

  const renderRecipeItem = useCallback(
    ({ item, index }: { item: Recipe; index: number }) => (
      <View style={numColumns > 1 ? { flex: 1 / numColumns } : undefined}>
        <RecipeCard
          recipe={item}
          index={index}
          isBookmarked={bookmarks.includes(item.id)}
          onPress={() => handleOpenRecipe(item.id)}
          onToggleBookmark={() => handleToggleBookmark(item.id)}
        />
      </View>
    ),
    [bookmarks, handleOpenRecipe, handleToggleBookmark, numColumns]
  );

  const listHeader = (
    <>
      {/* Header */}
      <View style={[styles.header, { paddingHorizontal: horizontalPadding, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Decide My Ulam</Text>
          <Text style={styles.headerSubtitle}>
            Filter by budget, time, or skill — or let UlamMate pick for you.
          </Text>
        </View>
        <HamburgerMenuButton />
      </View>

      {/* ── Search Bar ── */}
      <View style={[styles.searchBarWrapper, { marginHorizontal: horizontalPadding }]}>
        <Ionicons name="search-outline" size={18} color={colors.textMuted} style={styles.searchIcon} />
        <TextInput
          ref={searchInputRef}
          style={[styles.searchInput, isSmallPhone && { fontSize: 13 }]}
          placeholder="Search ulam or ingredients..."
          placeholderTextColor={colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
          returnKeyType="search"
          clearButtonMode="never"
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity
            onPress={() => setSearchQuery('')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.searchClearBtn}
          >
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Zero-Stress Picker Card */}
      <Animated.View
        style={[
          styles.heroSection,
          { paddingHorizontal: horizontalPadding },
          {
            opacity: heroFade,
            transform: [{ scale: heroScale }],
          },
        ]}
      >
        <View style={[styles.heroCard, shadows.hero]}>
          <View style={styles.heroTopRow}>
            <Animated.View
              style={[
                styles.pickerPill,
                { transform: [{ scale: pulseAnim }] },
              ]}
            >
              <Ionicons name="sparkles" size={13} color={colors.white} />
              <Text style={styles.pickerPillText}>ZERO-STRESS PICKER</Text>
            </Animated.View>
            <Text style={styles.dishesMatchText}>
              {isLoading && recipes.length === 0 ? 'Loading dishes…' : `${displayedRecipes.length} dishes match`}
            </Text>
          </View>

          <Text style={styles.heroTitle}>Can't decide what ulam to make?</Text>
          <Text style={styles.heroBody}>
            Tap below and we'll pick an approachable dish based on your filters.
          </Text>

          <Animated.View style={{ transform: [{ scale: btnScale }] }}>
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={handleDecideForMe}
              onPressIn={() => {
                Animated.spring(btnScale, {
                  toValue: 0.95,
                  friction: 5,
                  useNativeDriver: Platform.OS !== 'web',
                }).start();
              }}
              onPressOut={() => {
                Animated.spring(btnScale, {
                  toValue: 1,
                  friction: 4,
                  useNativeDriver: Platform.OS !== 'web',
                }).start();
              }}
              style={styles.pickButton}
            >
              <Ionicons name="reload" size={16} color={colors.primary} />
              <Text style={styles.pickButtonText}>Pick My Ulam</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </Animated.View>

      {/* Quick Filters */}
      <View style={styles.filtersContainer}>
        <View style={[styles.filterSectionHeader, { paddingHorizontal: horizontalPadding }]}>
          <Ionicons name="options-outline" size={15} color={colors.textPrimary} />
          <Text style={styles.filterSectionTitle}>Quick Filters</Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.filterPillScroll, { paddingHorizontal: horizontalPadding }]}
          keyboardShouldPersistTaps="handled"
        >
          {BUDGET_OPTIONS.map((opt) => {
            const active = selectedBudget === opt.value;
            return (
              <TouchableOpacity
                key={opt.value}
                onPress={() => handleSelectBudget(opt.value)}
                style={[styles.pill, active && styles.budgetPillActive]}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.filterPillScroll, { paddingHorizontal: horizontalPadding }]}
          keyboardShouldPersistTaps="handled"
        >
          {TIME_OPTIONS.map((opt) => {
            const active = selectedTime === opt.value;
            return (
              <TouchableOpacity
                key={opt.value}
                onPress={() => handleSelectTime(opt.value)}
                style={[styles.pill, active && styles.timePillActive]}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.filterPillScroll, { paddingHorizontal: horizontalPadding }]}
          keyboardShouldPersistTaps="handled"
        >
          {SKILL_OPTIONS.map((opt) => {
            const active = selectedSkill === opt.value;
            return (
              <TouchableOpacity
                key={opt.value}
                onPress={() => handleSelectSkill(opt.value)}
                style={[styles.pill, active && styles.skillPillActive]}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity
            onPress={() => {
              animateFilterChange();
              setMyDishesOnly((prev) => !prev);
            }}
            style={[
              styles.pill,
              myDishesOnly && {
                backgroundColor: '#22C55E',
                borderColor: '#22C55E',
              },
            ]}
          >
            <Text
              style={[
                styles.pillText,
                myDishesOnly && { color: '#0A0F0D', fontWeight: '700' },
              ]}
            >
              My Dishes
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Market price disclaimer */}
      <View style={[styles.priceNoteBanner, { marginHorizontal: horizontalPadding }]}>
        <Ionicons name="information-circle-outline" size={14} color={colors.textSecondary} />
        <Text style={styles.priceNoteText}>
          Estimated costs are approximate and may vary depending on local market prices.
        </Text>
      </View>

      {/* Section Title */}
      <View
        style={[
          styles.listHeaderRow,
          {
            paddingHorizontal: horizontalPadding,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          },
        ]}
      >
        <Text style={styles.listHeaderTitle}>
          {myDishesOnly ? 'My Dishes' : 'Everyday Ulam Ideas'} (
          {isLoading && recipes.length === 0 ? '…' : displayedRecipes.length})
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {myDishesOnly && displayedRecipes.length > 0 && (
            <TouchableOpacity
              onPress={() => router.push('/backup?from=decide' as any)}
              activeOpacity={0.85}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 16,
              }}
            >
              <Ionicons name="cloud-upload-outline" size={15} color={colors.textPrimary} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textPrimary }}>
                Backup
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => router.push('/recipe/create' as any)}
            activeOpacity={0.85}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              backgroundColor: '#22C55E',
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 16,
            }}
          >
            <Ionicons name="add" size={16} color="#0A0F0D" />
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#0A0F0D' }}>
              Add Dish
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Skeleton while loading */}
      {isLoading && recipes.length === 0 && (
        <View style={{ paddingHorizontal: 18, gap: 10 }}>
          {[0, 1, 2].map((k) => (
            <View
              key={k}
              style={{
                height: 82,
                borderRadius: 16,
                backgroundColor: colors.surfaceSoft,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            />
          ))}
        </View>
      )}
    </>
  );

  return (
    <View style={[styles.safeArea, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <FlatList
          key={`cols-${numColumns}`}
          numColumns={numColumns}
          style={styles.container}
          contentContainerStyle={[styles.contentContainer, { paddingBottom: contentPaddingBottom }]}
          data={displayedRecipes}
          keyExtractor={(item) => item.id}
          renderItem={renderRecipeItem}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={
            !isLoading ? (
              myDishesOnly ? (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyEmoji}>📝</Text>
                  <Text style={styles.emptyTitle}>No custom dishes yet</Text>
                  <Text style={styles.emptyBody}>
                    Save your family favorites offline with photos, ingredients, and custom steps.
                  </Text>
                  <TouchableOpacity
                    onPress={() => router.push('/recipe/create' as any)}
                    style={[
                      styles.clearBtn,
                      { backgroundColor: '#22C55E', borderColor: '#22C55E' },
                    ]}
                  >
                    <Text style={[styles.clearBtnText, { color: '#0A0F0D', fontWeight: '800' }]}>
                      Add Your First Dish
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => router.push('/backup?from=decide' as any)}
                    style={[styles.clearBtn, { marginTop: 8 }]}
                  >
                    <Text style={styles.clearBtnText}>Restore from Backup</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyEmoji}>🍳</Text>
                  <Text style={styles.emptyTitle}>Walang match</Text>
                  <Text style={styles.emptyBody}>
                    No dishes found for your current search and filters.
                  </Text>
                  {hasActiveFiltersOrSearch && (
                    <TouchableOpacity onPress={clearAllFilters} style={styles.clearBtn}>
                      <Text style={styles.clearBtnText}>Clear search & filters</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )
            ) : null
          }
          initialNumToRender={Math.max(displayedRecipes.length, 50)}
          maxToRenderPerBatch={20}
          windowSize={21}
          removeClippedSubviews={false}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
            />
          }
        />
      </KeyboardAvoidingView>

      {/* Decide Modal */}
      <DecideModal
        visible={decideModalVisible}
        recipe={chosenRecipe}
        onClose={() => setDecideModalVisible(false)}
        onReroll={handleReroll}
        onStartCooking={handleStartCooking}
      />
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
    flexGrow: 1,
    paddingBottom: 100,
  },
  header: {
    paddingTop: 4,
    paddingBottom: 8,
  },
  headerTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 1,
  },
  // Search bar
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 8 : 4,
    marginBottom: 10,
    minHeight: 40,
  },
  searchIcon: {
    marginRight: 8,
    flexShrink: 0,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
    paddingVertical: 0,
    minWidth: 0,
  },
  searchClearBtn: {
    marginLeft: 6,
    flexShrink: 0,
  },
  heroSection: {
    marginBottom: 10,
  },
  heroCard: {
    backgroundColor: colors.primary,
    borderRadius: 18,
    padding: 13,
    gap: 6,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  pickerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  pickerPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.white,
    letterSpacing: 0.6,
  },
  dishesMatchText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.85)',
    fontWeight: '500',
  },
  heroTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.white,
    marginTop: 1,
    lineHeight: 21,
  },
  heroBody: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.88)',
    lineHeight: 16,
  },
  pickButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.white,
    borderRadius: 12,
    paddingVertical: 9,
    marginTop: 2,
  },
  pickButtonText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
  filtersContainer: {
    gap: 6,
    marginBottom: 8,
  },
  filterSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  filterSectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  filterPillScroll: {
    gap: 6,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: colors.pillInactiveBg,
    borderWidth: 1,
    borderColor: colors.pillInactiveBorder,
  },
  budgetPillActive: {
    backgroundColor: colors.pillBudget,
    borderColor: colors.pillBudget,
  },
  timePillActive: {
    backgroundColor: colors.pillTime,
    borderColor: colors.pillTime,
  },
  skillPillActive: {
    backgroundColor: colors.pillSkill,
    borderColor: colors.pillSkill,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  pillTextActive: {
    color: colors.white,
    fontWeight: '700',
  },
  priceNoteBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: colors.surfaceSoft,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  priceNoteText: {
    flex: 1,
    fontSize: 11,
    color: colors.textSecondary,
    lineHeight: 15,
  },
  listHeaderRow: {
    marginBottom: 6,
    marginTop: 2,
  },
  listHeaderTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  // Empty state
  emptyState: {
    alignItems: 'center',
    paddingVertical: 36,
    paddingHorizontal: 24,
    gap: 8,
  },
  emptyEmoji: {
    fontSize: 40,
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  emptyBody: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  clearBtn: {
    marginTop: 8,
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 14,
  },
  clearBtnText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
});
