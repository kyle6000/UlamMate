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
  getAllRecipes,
  useBookmarks,
} from '../../src/db';
import { RecipeCard } from '../../src/components/RecipeCard';
import { DecideModal } from '../../src/components/DecideModal';
import { Colors, Shadows } from '../../src/constants/theme';
import { HamburgerMenuButton } from '../../src/context/SideNavContext';
import { useResponsive } from '../../src/hooks/useResponsive';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function DecideScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isSmallPhone, horizontalPadding } = useResponsive();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { bookmarks, toggleBookmark: handleToggleBookmark } = useBookmarks();
  const [refreshing, setRefreshing] = useState(false);

  // Search bar state
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<TextInput>(null);

  // Filters
  const [selectedBudget, setSelectedBudget] = useState<string>('Any Budget');
  const [selectedTime, setSelectedTime] = useState<string>('Any Time');
  const [selectedSkill, setSelectedSkill] = useState<string>('Any Skill');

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
    try {
      const allRecipes = await getAllRecipes();
      setRecipes(allRecipes);
    } catch (e) {
      console.warn('Error loading recipes:', e);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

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
    const q = searchQuery.trim().toLowerCase();

    return recipes.filter((r) => {
      // Budget filter
      let matchBudget = true;
      if (selectedBudget === 'Under ₱150') matchBudget = r.budgetTier === '₱';
      else if (selectedBudget === '₱150 - ₱300') matchBudget = r.budgetTier === '₱₱';
      else if (selectedBudget === '₱300+') matchBudget = r.budgetTier === '₱₱₱';

      // Time filter
      let matchTime = true;
      if (selectedTime === 'Under 20 mins') {
        matchTime = r.totalTimeMins <= 20 || r.timeBucket === '15 mins';
      } else if (selectedTime === '25-35 mins') {
        matchTime =
          (r.totalTimeMins > 20 && r.totalTimeMins <= 35) ||
          r.timeBucket === '30 mins';
      } else if (selectedTime === '45+ mins') {
        matchTime = r.totalTimeMins > 35 || r.timeBucket === '45+ mins';
      }

      // Skill filter
      let matchSkill = true;
      if (selectedSkill === 'Beginner') {
        matchSkill = r.skillLevel === 'Beginner' || r.skillLevel === 'Zero Experience';
      } else if (selectedSkill === 'Confident') {
        matchSkill = r.skillLevel === 'Confident';
      }

      // Search query filter — matches dish title, subtitle, category, whyItFits, ingredients, skill, budget
      let matchSearch = true;
      if (q.length > 0) {
        const haystack = [
          r.title ?? '',
          r.subtitle ?? '',
          r.category ?? '',
          r.whyItFits ?? '',
          r.skillLevel ?? '',
          r.budgetTier ?? '',
          ...(r.ingredients ?? []).map((ing) => ing?.name ?? ''),
        ]
          .join(' ')
          .toLowerCase();
        matchSearch = haystack.includes(q);
      }

      return matchBudget && matchTime && matchSkill && matchSearch;
    });
  }, [recipes, selectedBudget, selectedTime, selectedSkill, searchQuery]);

  const hasActiveFiltersOrSearch =
    selectedBudget !== 'Any Budget' ||
    selectedTime !== 'Any Time' ||
    selectedSkill !== 'Any Skill' ||
    searchQuery.trim().length > 0;

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedBudget('Any Budget');
    setSelectedTime('Any Time');
    setSelectedSkill('Any Skill');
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
      <RecipeCard
        recipe={item}
        index={index}
        isBookmarked={bookmarks.includes(item.id)}
        onPress={() => handleOpenRecipe(item.id)}
        onToggleBookmark={() => handleToggleBookmark(item.id)}
      />
    ),
    [bookmarks, handleOpenRecipe, handleToggleBookmark]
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
        <Ionicons name="search-outline" size={18} color={Colors.textMuted} style={styles.searchIcon} />
        <TextInput
          ref={searchInputRef}
          style={[styles.searchInput, isSmallPhone && { fontSize: 13 }]}
          placeholder="Search ulam or ingredients..."
          placeholderTextColor={Colors.textMuted}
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
            <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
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
        <View style={[styles.heroCard, Shadows.hero]}>
          <View style={styles.heroTopRow}>
            <Animated.View
              style={[
                styles.pickerPill,
                { transform: [{ scale: pulseAnim }] },
              ]}
            >
              <Ionicons name="sparkles" size={13} color={Colors.white} />
              <Text style={styles.pickerPillText}>ZERO-STRESS PICKER</Text>
            </Animated.View>
            <Text style={styles.dishesMatchText}>
              {isLoading ? 'Loading dishes…' : `${filteredRecipes.length} dishes match`}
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
              <Ionicons name="reload" size={16} color={Colors.primary} />
              <Text style={styles.pickButtonText}>Pick My Ulam</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </Animated.View>

      {/* Quick Filters */}
      <View style={styles.filtersContainer}>
        <View style={[styles.filterSectionHeader, { paddingHorizontal: horizontalPadding }]}>
          <Ionicons name="options-outline" size={15} color={Colors.textCharcoal} />
          <Text style={styles.filterSectionTitle}>Quick Filters</Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.filterPillScroll, { paddingHorizontal: horizontalPadding }]}
          keyboardShouldPersistTaps="handled"
        >
          {['Any Budget', 'Under ₱150', '₱150 - ₱300', '₱300+'].map((opt) => {
            const active = selectedBudget === opt;
            return (
              <TouchableOpacity
                key={opt}
                onPress={() => handleSelectBudget(opt)}
                style={[styles.pill, active && styles.budgetPillActive]}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  {opt}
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
          {['Any Time', 'Under 20 mins', '25-35 mins', '45+ mins'].map((opt) => {
            const active = selectedTime === opt;
            return (
              <TouchableOpacity
                key={opt}
                onPress={() => handleSelectTime(opt)}
                style={[styles.pill, active && styles.timePillActive]}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  {opt}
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
          {['Any Skill', 'Beginner', 'Confident'].map((opt) => {
            const active = selectedSkill === opt;
            return (
              <TouchableOpacity
                key={opt}
                onPress={() => handleSelectSkill(opt)}
                style={[styles.pill, active && styles.skillPillActive]}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  {opt}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Market price disclaimer */}
      <View style={[styles.priceNoteBanner, { marginHorizontal: horizontalPadding }]}>
        <Ionicons name="information-circle-outline" size={14} color={Colors.textSecondary} />
        <Text style={styles.priceNoteText}>
          Estimated costs are approximate and may vary depending on local market prices.
        </Text>
      </View>

      {/* Section Title */}
      <View style={[styles.listHeaderRow, { paddingHorizontal: horizontalPadding }]}>
        <Text style={styles.listHeaderTitle}>
          Everyday Ulam Ideas ({isLoading ? '…' : filteredRecipes.length})
        </Text>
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
                backgroundColor: Colors.surfaceSoft,
                borderWidth: 1,
                borderColor: Colors.borderWarm,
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
          style={styles.container}
          contentContainerStyle={[styles.contentContainer, { paddingBottom: contentPaddingBottom }]}
          data={isLoading && recipes.length === 0 ? [] : filteredRecipes}
          keyExtractor={(item) => item.id}
          renderItem={renderRecipeItem}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={
            !isLoading ? (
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
            ) : null
          }
          initialNumToRender={Platform.OS === 'web' ? 50 : 8}
          maxToRenderPerBatch={10}
          windowSize={11}
          removeClippedSubviews={Platform.OS !== 'web'}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={Colors.primary}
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
    paddingTop: 8,
    paddingBottom: 10,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.textCharcoal,
  },
  headerSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  // Search bar
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 10 : 6,
    marginBottom: 14,
    minHeight: 44,
  },
  searchIcon: {
    marginRight: 8,
    flexShrink: 0,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.textCharcoal,
    paddingVertical: 0,
    minWidth: 0,
  },
  searchClearBtn: {
    marginLeft: 6,
    flexShrink: 0,
  },
  heroSection: {
    marginBottom: 16,
  },
  heroCard: {
    backgroundColor: Colors.primary,
    borderRadius: 20,
    padding: 18,
    gap: 10,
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
    color: Colors.white,
    letterSpacing: 0.6,
  },
  dishesMatchText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.85)',
    fontWeight: '500',
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.white,
    marginTop: 2,
    lineHeight: 24,
  },
  heroBody: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.88)',
    lineHeight: 17,
  },
  pickButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.white,
    borderRadius: 14,
    paddingVertical: 12,
    marginTop: 4,
  },
  pickButtonText: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.primary,
  },
  filtersContainer: {
    gap: 8,
    marginBottom: 12,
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
    color: Colors.textCharcoal,
  },
  filterPillScroll: {
    gap: 6,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: Colors.pillInactiveBg,
    borderWidth: 1,
    borderColor: Colors.pillInactiveBorder,
  },
  budgetPillActive: {
    backgroundColor: Colors.pillBudget,
    borderColor: Colors.pillBudget,
  },
  timePillActive: {
    backgroundColor: Colors.pillTime,
    borderColor: Colors.pillTime,
  },
  skillPillActive: {
    backgroundColor: Colors.pillSkill,
    borderColor: Colors.pillSkill,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textCharcoal,
  },
  pillTextActive: {
    color: Colors.white,
    fontWeight: '700',
  },
  priceNoteBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: Colors.surfaceSoft,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
  },
  priceNoteText: {
    flex: 1,
    fontSize: 11,
    color: Colors.textSecondary,
    lineHeight: 15,
  },
  listHeaderRow: {
    marginBottom: 10,
    marginTop: 4,
  },
  listHeaderTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textCharcoal,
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
    color: Colors.textCharcoal,
  },
  emptyBody: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  clearBtn: {
    marginTop: 8,
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 14,
  },
  clearBtnText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
});
