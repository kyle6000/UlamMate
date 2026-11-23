import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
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

  // Real-time Matching calculation matching Screenshot 3
  const matchingRecipes = useMemo(() => {
    const list: {
      recipe: Recipe;
      matchPercentage: number;
      missingIngredients: string[];
    }[] = [];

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

      // Only show recipes that have at least 1 ingredient or missing <= 2
      if (missing.length <= 2 && matched > 0) {
        list.push({
          recipe,
          matchPercentage: percentage,
          missingIngredients: missing,
        });
      }
    });

    // Sort by highest match % first
    list.sort((a, b) => b.matchPercentage - a.matchPercentage);
    return list;
  }, [recipes, selectedIds]);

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
                {sec.items.map((item) => {
                  const isSelected = selectedIds.includes(item.id);
                  return (
                    <TouchableOpacity
                      key={item.id}
                      activeOpacity={0.75}
                      onPress={() => handleToggleItem(item.id)}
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
                      <Text
                        style={[
                          styles.chipText,
                          isSelected && styles.chipTextSelected,
                        ]}
                      >
                        {item.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ))}
        </View>

        {/* Matching Ulam Section matching Screenshot 3 */}
        <View style={styles.matchingSection}>
          <Text style={styles.matchingTitle}>
            Matching Ulam ({matchingRecipes.length})
          </Text>
          <Text style={styles.almostThereLabel}>
            Almost There (Missing 1–2 Items)
          </Text>

          {matchingRecipes.length > 0 ? (
            matchingRecipes.map(({ recipe, matchPercentage, missingIngredients }) => (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
                matchPercentage={matchPercentage}
                missingIngredients={missingIngredients}
                onPress={() => router.push(`/recipe/${recipe.id}`)}
              />
            ))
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
    paddingBottom: 28,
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
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textCharcoal,
    paddingHorizontal: 20,
    marginBottom: 4,
  },
  almostThereLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
    paddingHorizontal: 20,
    marginBottom: 10,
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
