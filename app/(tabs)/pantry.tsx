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
  Modal,
  KeyboardAvoidingView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Recipe, PantryCategory, PantryItem, RecipeIngredient } from '../../src/types';
import {
  getAllRecipes,
  getPantryCatalog,
  getUserPantryItemIds,
  saveUserPantryItemIds,
  getCustomPantryItems,
  saveCustomPantryItems,
  DEFAULT_PANTRY_STAPLES,
} from '../../src/db';
import { RecipeCard } from '../../src/components/RecipeCard';
import { ThemeColors } from '../../src/constants/theme';
import { useTheme } from '../../src/context/ThemeContext';
import { HamburgerMenuButton } from '../../src/context/SideNavContext';

type CustomCategory = 'Proteins' | 'Vegetables' | 'Aromatics & Staples';

const CUSTOM_SYNONYMS: Record<string, string[]> = {
  egg: ['itlog', 'egg', 'eggs'],
  chicken: ['manok', 'chicken'],
  pork: ['baboy', 'pork', 'liempo', 'kasim'],
  ground_pork: ['giniling', 'ground pork'],
  fish: ['isda', 'fish', 'bangus', 'tilapia', 'galunggong', 'milkfish', 'tuna'],
  squid: ['pusit', 'squid', 'calamari'],
  canned_sardines: ['sardinas', 'sardines'],
  canned_tuna: ['tuna', 'canned tuna'],
  corned_beef: ['corned beef'],
  tofu: ['tokwa', 'tofu'],
  mung_beans: ['munggo', 'monggo', 'mung beans'],
  eggplant: ['talong', 'eggplant'],
  tomato: ['kamatis', 'tomato', 'tomatoes'],
  kangkong: ['kangkong', 'water spinach'],
  sayote: ['sayote', 'chayote'],
  potato: ['patatas', 'potato', 'potatoes'],
  carrot: ['karot', 'carrot', 'carrots'],
  cabbage: ['repolyo', 'cabbage'],
  string_beans: ['sitaw', 'string beans'],
  radish: ['labanos', 'radish'],
  pechay: ['pechay', 'bok choy', 'petsay'],
  taro_leaves: ['gabi', 'dahon ng gabi', 'taro leaves'],
  garlic: ['bawang', 'garlic'],
  onion: ['sibuyas', 'onion', 'onions'],
  ginger: ['luya', 'ginger'],
  calamansi: ['calamansi', 'kalamansi', 'lemon', 'lime'],
  chili: ['sili', 'chili', 'siling labuyo', 'siling haba'],
  soy_sauce: ['toyo', 'soy sauce'],
  vinegar: ['suka', 'vinegar'],
  fish_sauce: ['patis', 'fish sauce'],
  oyster_sauce: ['oyster sauce'],
  sinigang_mix: ['sinigang mix', 'sampaloc', 'tamarind'],
  mayonnaise: ['mayonnaise', 'mayo'],
  cooking_oil: ['mantika', 'oil', 'cooking oil'],
  salt: ['asin', 'salt'],
  black_pepper: ['paminta', 'pepper', 'black pepper'],
  sugar: ['asukal', 'sugar'],
  bay_leaves: ['laurel', 'bay leaf', 'bay leaves'],
  coconut_milk: ['gata', 'coconut milk', 'coconut cream'],
  rice: ['bigas', 'kanin', 'rice', 'malagkit'],
};

function doesCustomItemMatchIngredient(
  customItem: PantryItem,
  ing: RecipeIngredient
): boolean {
  const query = customItem.name.trim().toLowerCase();
  if (!query) return false;

  const ingId = ing.id.toLowerCase();
  const ingName = ing.name.toLowerCase();

  // Direct substring match against ingredient name or id
  if (ingName.includes(query) || query.includes(ingId.replace(/_/g, ' '))) {
    return true;
  }

  // Synonym mapping match
  const aliases = CUSTOM_SYNONYMS[ing.id];
  if (aliases && aliases.some((a) => query.includes(a) || a.includes(query))) {
    return true;
  }

  // Match against ingredient substitutes
  if (ing.substitutes.some((sub) => sub.toLowerCase().includes(query))) {
    return true;
  }

  return false;
}

interface PantryChipProps {
  name: string;
  isSelected: boolean;
  isCustom?: boolean;
  onPress: () => void;
  onDelete?: () => void;
  styles: ReturnType<typeof createStyles>;
}

const PantryChip: React.FC<PantryChipProps> = ({
  name,
  isSelected,
  isCustom,
  onPress,
  onDelete,
  styles,
}) => {
  const { colors } = useTheme();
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
            color={colors.white}
            style={{ marginRight: 3 }}
          />
        )}
        <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
          {name}
        </Text>
        {isCustom && onDelete && (
          <TouchableOpacity
            onPress={onDelete}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 8 }}
            style={{ marginLeft: 5 }}
          >
            <Ionicons
              name="close-circle"
              size={14}
              color={isSelected ? 'rgba(255,255,255,0.85)' : colors.textMuted}
            />
          </TouchableOpacity>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

export default function PantryMatchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, shadows } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [catalog, setCatalog] = useState<PantryCategory[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customItems, setCustomItems] = useState<PantryItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  // Add Item Modal state
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemCategory, setNewItemCategory] =
    useState<CustomCategory>('Proteins');

  useEffect(() => {
    async function load() {
      const [allRecipes, savedPantry, savedCustom] = await Promise.all([
        getAllRecipes(),
        getUserPantryItemIds(),
        getCustomPantryItems(),
      ]);
      setRecipes(allRecipes);
      setCatalog(getPantryCatalog());
      setSelectedIds(savedPantry);
      setCustomItems(savedCustom);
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

  const handleAddCustomItem = async () => {
    const trimmed = newItemName.trim();
    if (!trimmed) return;

    if (Platform.OS !== 'web') {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // ignore
      }
    }

    const newItem: PantryItem = {
      id: `custom_${Date.now()}_${trimmed.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
      name: trimmed,
      icon: 'add-circle-outline',
      unit: 'pcs',
      defaultAmount: '1',
      category: newItemCategory,
      isCustom: true,
    };

    const nextCustom = [...customItems, newItem];
    const nextSelected = [...selectedIds, newItem.id];

    setCustomItems(nextCustom);
    setSelectedIds(nextSelected);
    setNewItemName('');
    setAddModalVisible(false);

    await Promise.all([
      saveCustomPantryItems(nextCustom),
      saveUserPantryItemIds(nextSelected),
    ]);
  };

  const handleDeleteCustomItem = async (itemId: string) => {
    const nextCustom = customItems.filter((i) => i.id !== itemId);
    const nextSelected = selectedIds.filter((id) => id !== itemId);
    setCustomItems(nextCustom);
    setSelectedIds(nextSelected);

    await Promise.all([
      saveCustomPantryItems(nextCustom),
      saveUserPantryItemIds(nextSelected),
    ]);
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

  const groupedSections = useMemo(() => {
    const proteins = [
      ...(catalog.find((c) => c.category === 'Proteins')?.items || []),
      ...customItems.filter((c) => c.category === 'Proteins'),
    ];
    const vegetables = [
      ...(catalog.find((c) => c.category === 'Vegetables')?.items || []),
      ...customItems.filter((c) => c.category === 'Vegetables'),
    ];
    const aromatics = catalog.find((c) => c.category === 'Aromatics')?.items || [];
    const staples =
      catalog.find((c) => c.category === 'Condiments & Staples')?.items || [];

    const aromaticsAndStaples = [
      ...aromatics,
      ...staples,
      ...customItems.filter((c) => c.category === 'Aromatics & Staples'),
    ];

    const filterList = (items: PantryItem[]) => {
      if (!searchQuery.trim()) return items;
      const q = searchQuery.toLowerCase();
      return items.filter(
        (i) => i.name.toLowerCase().includes(q) || i.id.toLowerCase().includes(q)
      );
    };

    return [
      { title: 'PROTEINS', categoryKey: 'Proteins' as CustomCategory, items: filterList(proteins) },
      { title: 'VEGETABLES', categoryKey: 'Vegetables' as CustomCategory, items: filterList(vegetables) },
      {
        title: 'AROMATICS & STAPLES',
        categoryKey: 'Aromatics & Staples' as CustomCategory,
        items: filterList(aromaticsAndStaples),
      },
    ];
  }, [catalog, customItems, searchQuery]);

  const proteinItemIds = useMemo(() => {
    const proteinCat = catalog.find((c) => c.category === 'Proteins');
    return (proteinCat?.items || []).map((i) => i.id);
  }, [catalog]);

  const selectedProteinIds = useMemo(() => {
    return selectedIds.filter((id) => proteinItemIds.includes(id));
  }, [selectedIds, proteinItemIds]);

  const selectedCustomItems = useMemo(() => {
    return customItems.filter((c) => selectedIds.includes(c.id));
  }, [customItems, selectedIds]);

  // Real-time Matching calculation (excludes optional ingredients from missing count, includes custom items)
  const { readyToCook, almostThere, moreIdeas, totalMatches } = useMemo(() => {
    const ready: { recipe: Recipe; matchPercentage: number; missingIngredients: string[] }[] = [];
    const almost: { recipe: Recipe; matchPercentage: number; missingIngredients: string[] }[] = [];
    const more: { recipe: Recipe; matchPercentage: number; missingIngredients: string[] }[] = [];

    recipes.forEach((recipe) => {
      const requiredIngredients = recipe.ingredients.filter((ing) => !ing.isOptional);
      let matched = 0;
      const missing: string[] = [];

      requiredIngredients.forEach((ing) => {
        const directMatch = selectedIds.includes(ing.id);
        const customMatch = selectedCustomItems.some((ci) =>
          doesCustomItemMatchIngredient(ci, ing)
        );
        if (directMatch || customMatch) {
          matched++;
        } else {
          missing.push(ing.name);
        }
      });

      const total = Math.max(1, requiredIngredients.length);
      const percentage = Math.round((matched / total) * 100);
      const hasSelectedProtein =
        (selectedProteinIds.length > 0 &&
          requiredIngredients.some((ing) => selectedProteinIds.includes(ing.id))) ||
        selectedCustomItems.some(
          (ci) =>
            ci.category === 'Proteins' &&
            requiredIngredients.some((ing) => doesCustomItemMatchIngredient(ci, ing))
        );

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
  }, [recipes, selectedIds, selectedProteinIds, selectedCustomItems]);

  return (
    <View style={[styles.safeArea, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.contentContainer, { paddingBottom: insets.bottom + 88 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={[styles.header, { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>What's in My Kitchen?</Text>
            <Text style={styles.headerSubtitle}>
              Tap ingredients you have — we'll match ulam you can cook right now.
            </Text>
          </View>
          <HamburgerMenuButton />
        </View>

        {/* Search Bar & Quick Actions */}
        <View style={styles.searchSection}>
          <View style={styles.searchBar}>
            <Ionicons name="search" size={16} color={colors.textMuted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search egg, fish, sardines, soy sauce..."
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.quickButtonsRow}>
            <TouchableOpacity
              onPress={() => setAddModalVisible(true)}
              style={styles.addItemBtn}
            >
              <Ionicons name="add" size={15} color={colors.white} />
              <Text style={styles.addItemBtnText}>Add Item</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleSelectStaples}
              style={styles.selectStaplesBtn}
            >
              <Text style={styles.selectStaplesText}>+ Staples</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={handleClearAll} style={styles.clearBtn}>
              <Text style={styles.clearBtnText}>
                Clear ({selectedIds.length})
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Grouped Chips Sections */}
        <View style={styles.chipsSection}>
          {groupedSections.map((sec) => (
            <View key={sec.title} style={styles.categoryBlock}>
              <View style={styles.categoryHeaderRow}>
                <Text style={styles.categoryTitle}>{sec.title}</Text>
                <TouchableOpacity
                  onPress={() => {
                    setNewItemCategory(sec.categoryKey);
                    setAddModalVisible(true);
                  }}
                >
                  <Text style={styles.categoryAddLink}>+ Add</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.chipsRow}>
                {sec.items.map((item) => (
                  <PantryChip
                    key={item.id}
                    name={item.name}
                    isSelected={selectedIds.includes(item.id)}
                    isCustom={item.isCustom}
                    onPress={() => handleToggleItem(item.id)}
                    onDelete={
                      item.isCustom
                        ? () => handleDeleteCustomItem(item.id)
                        : undefined
                    }
                    styles={styles}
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
              {readyToCook.length > 0 && (
                <View style={styles.groupContainer}>
                  <View style={styles.groupHeaderRow}>
                    <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                    <Text style={styles.readyGroupTitle}>
                      Ready to Cook ({readyToCook.length})
                    </Text>
                  </View>
                  <Text style={styles.readyGroupSub}>
                    You have all required ingredients ready in your kitchen!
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

              {almostThere.length > 0 && (
                <View style={styles.groupContainer}>
                  <View style={styles.groupHeaderRow}>
                    <Ionicons name="alert-circle-outline" size={16} color={colors.primary} />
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

              {moreIdeas.length > 0 && (
                <View style={styles.groupContainer}>
                  <View style={styles.groupHeaderRow}>
                    <Ionicons name="restaurant-outline" size={16} color={colors.textPrimary} />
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
              <Ionicons name="basket-outline" size={32} color={colors.textMuted} />
              <Text style={styles.emptyMatchText}>
                Select a protein or vegetable above to see matching ulam recipes!
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Add Custom Pantry Item Modal */}
      <Modal
        visible={addModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAddModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalCard, shadows.popover]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Kitchen Item</Text>
              <TouchableOpacity onPress={() => setAddModalVisible(false)}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSubtitle}>
              Add an ingredient you have at home and we'll match it with UlamMate dishes.
            </Text>

            <TextInput
              style={styles.modalInput}
              placeholder="e.g., Tilapia, Malunggay, Gata, Oyster Sauce..."
              placeholderTextColor={colors.textMuted}
              value={newItemName}
              onChangeText={setNewItemName}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleAddCustomItem}
            />

            <Text style={styles.modalCatLabel}>Category</Text>
            <View style={styles.catPillsRow}>
              {(['Proteins', 'Vegetables', 'Aromatics & Staples'] as CustomCategory[]).map(
                (cat) => {
                  const active = newItemCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      onPress={() => setNewItemCategory(cat)}
                      style={[styles.catPill, active && styles.catPillActive]}
                    >
                      <Text
                        style={[
                          styles.catPillText,
                          active && styles.catPillTextActive,
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                }
              )}
            </View>

            <TouchableOpacity
              onPress={handleAddCustomItem}
              disabled={!newItemName.trim()}
              style={[
                styles.saveItemBtn,
                !newItemName.trim() && { opacity: 0.45 },
              ]}
            >
              <Ionicons name="add-circle-outline" size={18} color={colors.white} />
              <Text style={styles.saveItemBtnText}>Add to Pantry</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
    paddingBottom: 10,
  },
  headerTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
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
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.textPrimary,
  },
  quickButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  addItemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  addItemBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.white,
  },
  selectStaplesBtn: {
    backgroundColor: colors.successSoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.success,
  },
  selectStaplesText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.success,
  },
  clearBtn: {
    backgroundColor: colors.surfaceElevated,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  clearBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  chipsSection: {
    paddingHorizontal: 18,
    gap: 14,
    marginBottom: 20,
  },
  categoryBlock: {
    gap: 8,
  },
  categoryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  categoryTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: 0.6,
  },
  categoryAddLink: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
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
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primaryDark,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  chipTextSelected: {
    color: colors.white,
    fontWeight: '700',
  },
  matchingSection: {
    marginTop: 4,
  },
  matchingTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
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
    color: colors.success,
  },
  readyGroupSub: {
    fontSize: 11,
    color: colors.textSecondary,
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  almostGroupTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
  },
  moreGroupTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  emptyMatchCard: {
    backgroundColor: colors.surface,
    marginHorizontal: 18,
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    gap: 8,
  },
  emptyMatchText: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  modalSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  modalInput: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.textPrimary,
  },
  modalCatLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  catPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  catPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  catPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primaryDark,
  },
  catPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  catPillTextActive: {
    color: colors.white,
    fontWeight: '700',
  },
  saveItemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 4,
  },
  saveItemBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.white,
  },
});
