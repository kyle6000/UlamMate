import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Recipe, PantryCategory } from '../../src/types';
import {
  getAllRecipes,
  getPantryCatalog,
  getUserPantryItemIds,
  saveUserPantryItemIds,
  DEFAULT_PANTRY_STAPLES,
} from '../../src/db';
import { RecipeCard } from '../../src/components/RecipeCard';
import { Colors, Shadows } from '../../src/constants/theme';

interface PantryChipProps {
  name: string;
  isSelected: boolean;
  onPress: () => void;
}

const PantryChip: React.FC<PantryChipProps> = ({ name, isSelected, onPress }) => {
  const [scaleAnim] = useState(() => new Animated.Value(1));

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 0.9,
        duration: 75,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 4,
        tension: 130,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
    onPress();
  };

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={handlePress}
        style={[styles.chip, isSelected && styles.chipSelected]}
      >
        {isSelected && (
          <Ionicons
            name="checkmark"
            size={13}
            color={Colors.white}
            style={{ marginRight: 2 }}
          />
        )}
        <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
          {name}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
};

export default function PantryMatchScreen() {
  const router = useRouter();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [catalog, setCatalog] = useState<PantryCategory[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    async function load() {
      const [allRecipes, savedPantry] = await Promise.all([
        getAllRecipes(),
        getUserPantryItemIds(),
      ]);
      setRecipes(allRecipes);
      setCatalog(getPantryCatalog());
      setSelectedIds(savedPantry);
    }
    load();
  }, []);

  const handleToggleItem = async (itemId: string) => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.selectionAsync();
      } catch (e) {
        // ignore
      }
    }
    const updated = selectedIds.includes(itemId)
      ? selectedIds.filter((id) => id !== itemId)
      : [...selectedIds, itemId];

    setSelectedIds(updated);
    await saveUserPantryItemIds(updated);
  };

  const handleSelectStaples = async () => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch (e) {
        // ignore
      }
    }
    const merged = Array.from(new Set([...selectedIds, ...DEFAULT_PANTRY_STAPLES]));
    setSelectedIds(merged);
    await saveUserPantryItemIds(merged);
  };

  const handleClearAll = async () => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch (e) {
        // ignore
      }
    }
    setSelectedIds([]);
    await saveUserPantryItemIds([]);
  };

  // Group pantry items into 3 clean sections matching Screenshot 2:
  // 1. PROTEINS, 2. VEGETABLES, 3. AROMATICS & STAPLES
  const groupedSections = useMemo(() => {
    const proteins = catalog.find((c) => c.category === 'Proteins')?.items || [];
    const vegetables = catalog.find((c) => c.category === 'Vegetables')?.items || [];
    const aromatics = catalog.find((c) => c.category === 'Aromatics')?.items || [];
    const staples = catalog.find((c) => c.category === 'Condiments & Staples')?.items || [];

    const aromaticsAndStaples = [...aromatics, ...staples];

    const filterList = (items: typeof proteins) => {
      if (!searchQuery.trim()) return items;
      const q = searchQuery.toLowerCase();
      return items.filter(
        (i) => i.name.toLowerCase().includes(q) || i.id.toLowerCase().includes(q)
      );
    };

    return [
      { title: 'PROTEINS', items: filterList(proteins) },
      { title: 'VEGETABLES', items: filterList(vegetables) },
      { title: 'AROMATICS & STAPLES', items: filterList(aromaticsAndStaples) },
    ];
  }, [catalog, searchQuery]);

  // Protein items detection for category-aware matching
  const proteinItemIds = useMemo(() => {
    const proteinCat = catalog.find((c) => c.category === 'Proteins');
    return (proteinCat?.items || []).map((i) => i.id);
  }, [catalog]);

  const selectedProteinIds = useMemo(() => {
    return selectedIds.filter((id) => proteinItemIds.includes(id));
  }, [selectedIds, proteinItemIds]);

  // Real-time Matching calculation
  const { readyToCook, almostThere, moreIdeas, totalMatches } = useMemo(() => {
    const ready: { recipe: Recipe; matchPercentage: number; missingIngredients: string[] }[] = [];
    const almost: { recipe: Recipe; matchPercentage: number; missingIngredients: string[] }[] = [];
    const more: { recipe: Recipe; matchPercentage: number; missingIngredients: string[] }[] = [];

    recipes.forEach((recipe) => {
      let matched = 0;
      const missing: string[] = [];

      recipe.ingredients.forEach((ing) => {
        if (selectedIds.includes(ing.id)) {
          matched++;
        } else {
          missing.push(ing.name);
        }
      });

      const total = recipe.ingredients.length;
      const percentage = Math.round((matched / total) * 100);
      const hasSelectedProtein =
        selectedProteinIds.length > 0 &&
        recipe.ingredients.some((ing) => selectedProteinIds.includes(ing.id));

      const item = {
        recipe,
        matchPercentage: percentage,
        missingIngredients: missing,
      };

      if (missing.length === 0) {
        ready.push(item);
      } else if (missing.length <= 2 && matched > 0) {
        almost.push(item);
      } else if (hasSelectedProtein) {
        // If user tapped a protein, also show ulam matching that protein
        more.push(item);
      }
    });

    ready.sort((a, b) => b.matchPercentage - a.matchPercentage);
    almost.sort((a, b) => b.matchPercentage - a.matchPercentage);
    more.sort((a, b) => b.matchPercentage - a.matchPercentage);

    return {
      readyToCook: ready,
      almostThere: almost,
      moreIdeas: more,
      totalMatches: ready.length + almost.length + more.length,
    };
  }, [recipes, selectedIds, selectedProteinIds]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Header matching Screenshot 2 */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>What's in My Kitchen?</Text>
          <Text style={styles.headerSubtitle}>
            Tap ingredients you have — we'll match ulam you can cook right now.
          </Text>
        </View>

        {/* Search Bar matching Screenshot 2 */}
        <View style={styles.searchSection}>
          <View style={styles.searchBar}>
            <Ionicons name="search" size={16} color={Colors.textMuted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search egg, sardines, sayote, soy sauce..."
              placeholderTextColor={Colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={16} color={Colors.textMuted} />
              </TouchableOpacity>
            ) : null}
          </View>

          {/* Quick Helper buttons */}
          <View style={styles.quickButtonsRow}>
            <TouchableOpacity
              onPress={handleSelectStaples}
              style={styles.selectStaplesBtn}
            >
              <Text style={styles.selectStaplesText}>+ Select Common Staples</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={handleClearAll} style={styles.clearBtn}>
              <Text style={styles.clearBtnText}>
                Clear All ({selectedIds.length})
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Grouped Chips Sections (Proteins, Vegetables, Aromatics & Staples) */}
        <View style={styles.chipsSection}>
          {groupedSections.map((sec) => (
            <View key={sec.title} style={styles.categoryBlock}>
              <Text style={styles.categoryTitle}>{sec.title}</Text>
              <View style={styles.chipsRow}>
                {sec.items.map((item) => (
                  <PantryChip
                    key={item.id}
                    name={item.name}
                    isSelected={selectedIds.includes(item.id)}
                    onPress={() => handleToggleItem(item.id)}
                  />
                ))}
              </View>
            </View>
          ))}
        </View>

        {/* Matching Ulam Section */}
        <View style={styles.matchingSection}>
          <Text style={styles.matchingTitle}>
            Matching Ulam ({totalMatches})
          </Text>

          {totalMatches > 0 ? (
            <>
              {/* Ready to Cook (0 Missing Items) */}
              {readyToCook.length > 0 && (
                <View style={styles.groupContainer}>
                  <View style={styles.groupHeaderRow}>
                    <Ionicons name="checkmark-circle" size={16} color={Colors.accentGreenDark} />
                    <Text style={styles.readyGroupTitle}>
                      Ready to Cook ({readyToCook.length})
                    </Text>
                  </View>
                  <Text style={styles.readyGroupSub}>
                    You have all ingredients ready in your kitchen!
                  </Text>
                  {readyToCook.map(({ recipe, matchPercentage, missingIngredients }, idx) => (
                    <RecipeCard
                      key={recipe.id}
                      recipe={recipe}
                      index={idx}
                      matchPercentage={matchPercentage}
                      missingIngredients={missingIngredients}
                      onPress={() => router.push(`/recipe/${recipe.id}`)}
                    />
                  ))}
                </View>
              )}

              {/* Almost There (Missing 1-2 Items) */}
              {almostThere.length > 0 && (
                <View style={styles.groupContainer}>
                  <View style={styles.groupHeaderRow}>
                    <Ionicons name="alert-circle-outline" size={16} color={Colors.primary} />
                    <Text style={styles.almostGroupTitle}>
                      Almost There — Missing 1–2 Items ({almostThere.length})
                    </Text>
                  </View>
                  {almostThere.map(({ recipe, matchPercentage, missingIngredients }, idx) => (
                    <RecipeCard
                      key={recipe.id}
                      recipe={recipe}
                      index={idx}
                      matchPercentage={matchPercentage}
                      missingIngredients={missingIngredients}
                      onPress={() => router.push(`/recipe/${recipe.id}`)}
                    />
                  ))}
                </View>
              )}

              {/* Other Dishes with Selected Protein */}
              {moreIdeas.length > 0 && (
                <View style={styles.groupContainer}>
                  <View style={styles.groupHeaderRow}>
                    <Ionicons name="restaurant-outline" size={16} color={Colors.textCharcoal} />
                    <Text style={styles.moreGroupTitle}>
                      Other Dishes with Selected Protein ({moreIdeas.length})
                    </Text>
                  </View>
                  {moreIdeas.map(({ recipe, matchPercentage, missingIngredients }, idx) => (
                    <RecipeCard
                      key={recipe.id}
                      recipe={recipe}
                      index={idx}
                      matchPercentage={matchPercentage}
                      missingIngredients={missingIngredients}
                      onPress={() => router.push(`/recipe/${recipe.id}`)}
                    />
                  ))}
                </View>
              )}
            </>
          ) : (
            <View style={styles.emptyMatchCard}>
              <Ionicons name="basket-outline" size={32} color={Colors.textMuted} />
              <Text style={styles.emptyMatchText}>
                Select a protein or vegetable above to see matching ulam recipes!
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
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
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 10,
  },
  headerTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: Colors.textCharcoal,
  },
  headerSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginTop: 2,
  },
  searchSection: {
    paddingHorizontal: 18,
    marginBottom: 14,
    gap: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: Colors.textCharcoal,
  },
  quickButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  selectStaplesBtn: {
    backgroundColor: Colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#C3E0C9',
  },
  selectStaplesText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.accentGreenDark,
  },
  clearBtn: {
    backgroundColor: Colors.surfaceSoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
  },
  clearBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  chipsSection: {
    paddingHorizontal: 18,
    gap: 14,
    marginBottom: 20,
  },
  categoryBlock: {
    gap: 8,
  },
  categoryTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textCharcoal,
    letterSpacing: 0.6,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: '#E6DFD5',
  },
  chipSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primaryDark,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textCharcoal,
  },
  chipTextSelected: {
    color: Colors.white,
    fontWeight: '700',
  },
  matchingSection: {
    marginTop: 4,
  },
  matchingTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textCharcoal,
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  groupContainer: {
    marginBottom: 14,
  },
  groupHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    marginBottom: 3,
  },
  readyGroupTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.accentGreenDark,
  },
  readyGroupSub: {
    fontSize: 11,
    color: Colors.textSecondary,
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  almostGroupTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.primary,
  },
  moreGroupTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.textCharcoal,
  },
  emptyMatchCard: {
    backgroundColor: Colors.surface,
    marginHorizontal: 18,
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.borderWarm,
    borderStyle: 'dashed',
    gap: 8,
  },
  emptyMatchText: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
});
