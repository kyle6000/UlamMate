import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  RefreshControl,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Recipe } from '../../src/types';
import {
  getAllRecipes,
  getBookmarkedRecipeIds,
  toggleBookmark,
} from '../../src/db';
import { RecipeCard } from '../../src/components/RecipeCard';
import { DecideModal } from '../../src/components/DecideModal';
import { Colors, Shadows } from '../../src/constants/theme';

export default function DecideScreen() {
  const router = useRouter();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [selectedBudget, setSelectedBudget] = useState<string>('Any Budget');
  const [selectedTime, setSelectedTime] = useState<string>('Any Time');
  const [selectedSkill, setSelectedSkill] = useState<string>('Any Skill');

  // Decide For Me Modal state
  const [decideModalVisible, setDecideModalVisible] = useState(false);
  const [chosenRecipe, setChosenRecipe] = useState<Recipe | null>(null);

  const loadData = async () => {
    try {
      const [allRecipes, bookmarkedIds] = await Promise.all([
        getAllRecipes(),
        getBookmarkedRecipeIds(),
      ]);
      setRecipes(allRecipes);
      setBookmarks(bookmarkedIds);
    } catch (e) {
      console.warn('Error loading recipes:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleToggleBookmark = async (id: string) => {
    await toggleBookmark(id);
    const updated = await getBookmarkedRecipeIds();
    setBookmarks(updated);
  };

  // Filtered recipes
  const filteredRecipes = useMemo(() => {
    return recipes.filter((r) => {
      let matchBudget = true;
      if (selectedBudget === 'Under ₱150') matchBudget = r.budgetTier === '₱';
      else if (selectedBudget === '₱150 - ₱300') matchBudget = r.budgetTier === '₱₱';
      else if (selectedBudget === '₱300+') matchBudget = r.budgetTier === '₱₱₱';

      let matchTime = true;
      if (selectedTime !== 'Any Time') {
        matchTime = r.timeBucket === selectedTime;
      }

      let matchSkill = true;
      if (selectedSkill !== 'Any Skill') {
        matchSkill = r.skillLevel === selectedSkill;
      }

      return matchBudget && matchTime && matchSkill;
    });
  }, [recipes, selectedBudget, selectedTime, selectedSkill]);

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

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={Colors.primary}
          />
        }
      >
        {/* Header with Logo */}
        <View style={styles.header}>
          <View style={styles.logoRow}>
            <Image
              source={require('../../assets/images/logo.jpg')}
              style={styles.logoImage}
              resizeMode="contain"
            />
            <View style={styles.greetingTextBlock}>
              <Text style={styles.greetingTitle}>Magandang araw!</Text>
              <Text style={styles.greetingSubtitle}>Not sure what to cook today?</Text>
            </View>
          </View>
        </View>

        {/* Zero-Stress Picker Card matching Screenshot 1 */}
        <View style={styles.heroSection}>
          <View style={[styles.heroCard, Shadows.hero]}>
            {/* Top row */}
            <View style={styles.heroTopRow}>
              <View style={styles.pickerPill}>
                <Ionicons name="sparkles" size={13} color={Colors.white} />
                <Text style={styles.pickerPillText}>ZERO-STRESS PICKER</Text>
              </View>
              <Text style={styles.dishesMatchText}>
                {filteredRecipes.length} dishes match
              </Text>
            </View>

            {/* Title & Body */}
            <Text style={styles.heroTitle}>Can't decide what ulam to make?</Text>
            <Text style={styles.heroBody}>
              Tap below and we'll pick an approachable dish based on your filters.
            </Text>

            {/* White CTA Button */}
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={handleDecideForMe}
              style={styles.pickButton}
            >
              <Ionicons name="reload" size={16} color={Colors.primary} />
              <Text style={styles.pickButtonText}>Pick My Ulam</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Filters matching Screenshot 1 */}
        <View style={styles.filtersContainer}>
          <View style={styles.filterSectionHeader}>
            <Ionicons name="options-outline" size={15} color={Colors.textCharcoal} />
            <Text style={styles.filterSectionTitle}>Quick Filters</Text>
          </View>

          {/* Budget row */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterPillScroll}
          >
            {['Any Budget', 'Under ₱150', '₱150 - ₱300', '₱300+'].map((opt) => {
              const active = selectedBudget === opt;
              return (
                <TouchableOpacity
                  key={opt}
                  onPress={() => setSelectedBudget(opt)}
                  style={[styles.pill, active && styles.budgetPillActive]}
                >
                  <Text style={[styles.pillText, active && styles.pillTextActive]}>
                    {opt}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Time row */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterPillScroll}
          >
            {['Any Time', '15 mins', '30 mins', '45+ mins'].map((opt) => {
              const active = selectedTime === opt;
              return (
                <TouchableOpacity
                  key={opt}
                  onPress={() => setSelectedTime(opt)}
                  style={[styles.pill, active && styles.timePillActive]}
                >
                  <Text style={[styles.pillText, active && styles.pillTextActive]}>
                    {opt}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Skill row */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterPillScroll}
          >
            {['Any Skill', 'Zero Experience', 'Beginner', 'Confident'].map((opt) => {
              const active = selectedSkill === opt;
              return (
                <TouchableOpacity
                  key={opt}
                  onPress={() => setSelectedSkill(opt)}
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

        {/* Section Title: Everyday Ulam Ideas (N) */}
        <View style={styles.listHeaderRow}>
          <Text style={styles.listHeaderTitle}>
            Everyday Ulam Ideas ({filteredRecipes.length})
          </Text>
        </View>

        {/* Recipe Cards List */}
        {filteredRecipes.map((recipe) => (
          <RecipeCard
            key={recipe.id}
            recipe={recipe}
            isBookmarked={bookmarks.includes(recipe.id)}
            onPress={() => router.push(`/recipe/${recipe.id}`)}
            onToggleBookmark={() => handleToggleBookmark(recipe.id)}
          />
        ))}
      </ScrollView>

      {/* Decide Modal */}
      <DecideModal
        visible={decideModalVisible}
        recipe={chosenRecipe}
        onClose={() => setDecideModalVisible(false)}
        onReroll={handleReroll}
        onStartCooking={handleStartCooking}
      />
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
    paddingBottom: 24,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoImage: {
    width: 52,
    height: 52,
    borderRadius: 14,
  },
  greetingTextBlock: {
    flex: 1,
  },
  greetingTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.textCharcoal,
    letterSpacing: -0.3,
  },
  greetingSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  heroSection: {
    paddingHorizontal: 18,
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
    marginBottom: 16,
  },
  filterSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    marginBottom: 2,
  },
  filterSectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textCharcoal,
  },
  filterPillScroll: {
    paddingHorizontal: 18,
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
  listHeaderRow: {
    paddingHorizontal: 20,
    marginBottom: 10,
    marginTop: 6,
  },
  listHeaderTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textCharcoal,
  },
});
