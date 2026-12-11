import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Modal,
  FlatList,
  TextInput,
  InteractionManager,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import {
  MealPlanEntry,
  MealSlot,
  PalengkeCategory,
  PalengkeChecklistItem,
  PantryItem,
  Recipe,
} from '../../src/types';
import {
  getAllRecipes,
  getCustomPalengkePrices,
  getCustomPantryItems,
  getMealPlans,
  getPalengkeChecklistState,
  getSavedOnboardingPrefs,
  getUserPantryItemIds,
  resetCustomPalengkePrice,
  saveAllMealPlans,
  setCustomPalengkePrice,
  setMealPlanSlot,
  setPalengkeItemChecked,
  clearMealPlans,
} from '../../src/db';
import { ThemeColors } from '../../src/constants/theme';
import { useTheme } from '../../src/context/ThemeContext';
import { HamburgerMenuButton } from '../../src/context/SideNavContext';
import { useResponsive } from '../../src/hooks/useResponsive';
import { getRecipeImage } from '../../src/constants/recipeImages';
import {
  autoFillWeeklyPlan,
  buildPalengkeChecklist,
  DAYS_OF_WEEK,
  MEAL_SLOT_META,
} from '../../src/utils/mealPlanner';

type PlanoSegment = 'weekly' | 'palengke';

const PALENGKE_CATEGORIES: {
  category: PalengkeCategory;
  emoji: string;
  accent: string;
}[] = [
  { category: 'Karne', emoji: '🥩', accent: '#C8502E' },
  { category: 'Isda & Seafood', emoji: '🐟', accent: '#0284C7' },
  { category: 'Gulay & Prutas', emoji: '🥬', accent: 'green' },
  { category: 'Sari-Sari Staples', emoji: '🧂', accent: '#D97706' },
];

interface PickerRowProps {
  recipe: Recipe;
  onSelect: (recipe: Recipe) => void;
  styles: ReturnType<typeof createStyles>;
}

const PickerRecipeRow = React.memo<PickerRowProps>(({ recipe, onSelect, styles }) => {
  const { colors, shadows } = useTheme();
  const imgSource = getRecipeImage(recipe.id, recipe.imageUri);
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => onSelect(recipe)}
      style={[styles.pickerRow, shadows.subtle]}
    >
      <View style={styles.pickerThumbBox}>
        {imgSource ? (
          <Image
            source={imgSource}
            style={styles.pickerThumb}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={150}
          />
        ) : (
          <Ionicons
            name={(recipe.iconName as any) || 'restaurant-outline'}
            size={20}
            color={colors.primary}
          />
        )}
      </View>
      <View style={styles.pickerInfo}>
        <Text style={styles.pickerTitle} numberOfLines={1}>
          {recipe.title}
        </Text>
        <Text style={styles.pickerMeta} numberOfLines={1}>
          ~₱{recipe.estimatedCostPhp} · {recipe.totalTimeMins} mins · {recipe.skillLevel}
        </Text>
      </View>
      <Ionicons name="add-circle-outline" size={22} color={colors.primary} />
    </TouchableOpacity>
  );
});

PickerRecipeRow.displayName = 'PickerRecipeRow';

export default function PlanoScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isTabletLandscape } = useResponsive();
  const { colors, shadows } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [segment, setSegment] = useState<PlanoSegment>('weekly');
  const [selectedDay, setSelectedDay] = useState<number>(0);

  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [plans, setPlans] = useState<MealPlanEntry[]>([]);
  const [pantryIds, setPantryIds] = useState<string[]>([]);
  const [customPantry, setCustomPantry] = useState<PantryItem[]>([]);
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [customPricesMap, setCustomPricesMap] = useState<Record<string, number>>({});
  const [showInPantry, setShowInPantry] = useState<boolean>(false);

  // Edit Palengke Price Modal
  const [editingPriceItem, setEditingPriceItem] = useState<PalengkeChecklistItem | null>(null);
  const [priceInput, setPriceInput] = useState('');

  // Recipe Picker Modal
  const [pickerSlot, setPickerSlot] = useState<MealSlot | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [allRecipes, mealPlans, uPantry, cPantry, checkState, customPrices] =
        await Promise.all([
          getAllRecipes(),
          getMealPlans(),
          getUserPantryItemIds(),
          getCustomPantryItems(),
          getPalengkeChecklistState(),
          getCustomPalengkePrices(),
        ]);
      setRecipes(allRecipes);
      setPlans(mealPlans);
      setPantryIds(uPantry);
      setCustomPantry(cPantry);
      setCheckedMap(checkState);
      setCustomPricesMap(customPrices);
    } catch (e) {
      console.warn('Error loading Plano data:', e);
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

  const recipeMap = useMemo(
    () => new Map(recipes.map((r) => [r.id, r])),
    [recipes]
  );

  const weeklyEstimatedTotal = useMemo(() => {
    let total = 0;
    for (const p of plans) {
      const r = recipeMap.get(p.recipeId);
      if (r) total += r.estimatedCostPhp || 0;
    }
    return total;
  }, [plans, recipeMap]);

  const daySlotCounts = useMemo(() => {
    const counts = [0, 0, 0, 0, 0, 0, 0];
    for (const p of plans) {
      if (p.dayIndex >= 0 && p.dayIndex < 7 && recipeMap.has(p.recipeId)) {
        counts[p.dayIndex] += 1;
      }
    }
    return counts;
  }, [plans, recipeMap]);

  const handleAutoFillWeek = async () => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch {
        // ignore
      }
    }
    const activeRecipes = recipes.length > 0 ? recipes : await getAllRecipes();
    if (recipes.length === 0) setRecipes(activeRecipes);
    const activePantry = pantryIds.length > 0 ? pantryIds : await getUserPantryItemIds();
    const activeCustom = customPantry.length > 0 ? customPantry : await getCustomPantryItems();
    const prefs = await getSavedOnboardingPrefs();
    const generated = autoFillWeeklyPlan(activeRecipes, activePantry, activeCustom, prefs);
    setPlans(generated);
    await saveAllMealPlans(generated);
  };

  const handleClearWeek = async () => {
    setPlans([]);
    await clearMealPlans();
  };

  const handleSelectRecipeForSlot = async (recipe: Recipe) => {
    if (!pickerSlot) return;
    const slot = pickerSlot;
    setPickerSlot(null);
    setPickerSearch('');

    setPlans((prev) => {
      const filtered = prev.filter(
        (e) => !(e.dayIndex === selectedDay && e.mealSlot === slot)
      );
      return [...filtered, { dayIndex: selectedDay, mealSlot: slot, recipeId: recipe.id }];
    });
    await setMealPlanSlot(selectedDay, slot, recipe.id);
  };

  const handleClearSlot = async (slot: MealSlot) => {
    setPlans((prev) =>
      prev.filter((e) => !(e.dayIndex === selectedDay && e.mealSlot === slot))
    );
    await setMealPlanSlot(selectedDay, slot, null);
  };

  const handleTogglePalengkeItem = async (item: PalengkeChecklistItem) => {
    const nextChecked = !item.isChecked;
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {
        // ignore
      }
    }
    setCheckedMap((prev) => ({ ...prev, [item.itemKey]: nextChecked }));
    await setPalengkeItemChecked(item.itemKey, nextChecked, {
      name: item.name,
      amount: item.amount,
      category: item.category,
      estimatedCostPhp: item.estimatedCostPhp,
    });
  };

  const palengkeData = useMemo(
    () =>
      buildPalengkeChecklist(
        plans,
        recipes,
        pantryIds,
        customPantry,
        checkedMap,
        customPricesMap
      ),
    [plans, recipes, pantryIds, customPantry, checkedMap, customPricesMap]
  );

  const handleOpenPriceEditor = (item: PalengkeChecklistItem) => {
    setEditingPriceItem(item);
    setPriceInput(String(item.estimatedCostPhp));
  };

  const handleSaveCustomPrice = async () => {
    if (!editingPriceItem) return;
    const parsed = parseFloat(priceInput.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(parsed) || parsed < 0) return;
    const rounded = Math.round(parsed * 100) / 100;
    const key = editingPriceItem.itemKey;
    setEditingPriceItem(null);
    setCustomPricesMap((prev) => ({ ...prev, [key]: rounded }));
    await setCustomPalengkePrice(key, rounded);
    if (Platform.OS !== 'web') {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // ignore
      }
    }
  };

  const handleResetCustomPrice = async () => {
    if (!editingPriceItem) return;
    const key = editingPriceItem.itemKey;
    setEditingPriceItem(null);
    setCustomPricesMap((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    await resetCustomPalengkePrice(key);
  };

  const filteredPickerRecipes = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return recipes;
    return recipes.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.subtitle.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
    );
  }, [recipes, pickerSearch]);

  const renderPickerItem = useCallback(
    ({ item }: { item: Recipe }) => (
      <PickerRecipeRow recipe={item} onSelect={handleSelectRecipeForSlot} styles={styles} />
    ),
    [pickerSlot, selectedDay, styles]
  );

  const remainingToBuyCount = useMemo(
    () =>
      Object.values(palengkeData.missingByCategory).reduce(
        (sum, list) =>
          sum + list.filter((item) => !item.inPantry && !item.isChecked).length,
        0
      ),
    [palengkeData]
  );

  return (
    <View style={[styles.safeArea, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Plano & Palengke</Text>
            <Text style={styles.headerSubtitle}>
              Plan your 7-day ulam & baon, then auto-generate your market list.
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={styles.totalBadge}>
              <Text style={styles.totalBadgeLabel}>WEEKLY EST.</Text>
              <Text style={styles.totalBadgeValue}>~₱{weeklyEstimatedTotal}</Text>
            </View>
            <HamburgerMenuButton />
          </View>
        </View>

        {/* Segmented Control (hidden in tablet landscape two-pane mode) */}
        {!isTabletLandscape && (
          <View style={styles.segmentWrap}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setSegment('weekly')}
              style={[
                styles.segmentBtn,
                segment === 'weekly' && styles.segmentBtnActive,
              ]}
            >
              <Ionicons
                name="calendar-outline"
                size={15}
                color={segment === 'weekly' ? colors.white : colors.textSecondary}
              />
              <Text
                style={[
                  styles.segmentText,
                  segment === 'weekly' && styles.segmentTextActive,
                ]}
              >
                Weekly Plan
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setSegment('palengke')}
              style={[
                styles.segmentBtn,
                segment === 'palengke' && styles.segmentBtnActive,
              ]}
            >
              <Ionicons
                name="cart-outline"
                size={15}
                color={segment === 'palengke' ? colors.white : colors.textSecondary}
              />
              <Text
                style={[
                  styles.segmentText,
                  segment === 'palengke' && styles.segmentTextActive,
                ]}
              >
                Palengke List{remainingToBuyCount > 0 ? ` (${remainingToBuyCount})` : ''}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <View style={isTabletLandscape ? { flex: 1, flexDirection: 'row' } : { flex: 1 }}>
      {(isTabletLandscape || segment === 'weekly') && (
        <ScrollView
          style={[styles.container, isTabletLandscape && { borderRightWidth: 1, borderRightColor: colors.border }]}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + 96 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Auto-Fill & Clear Actions */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={handleAutoFillWeek}
              style={[styles.autoFillBtn, shadows.hero]}
            >
              <Ionicons name="sparkles" size={16} color={colors.white} />
              <Text style={styles.autoFillText}>Auto-Fill My Week</Text>
            </TouchableOpacity>

            {plans.length > 0 && (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleClearWeek}
                style={styles.clearWeekBtn}
                accessibilityLabel="Clear week"
              >
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
              </TouchableOpacity>
            )}
          </View>

          {/* Horizontal Day Selector (Mon - Sun) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dayStrip}
          >
            {DAYS_OF_WEEK.map((dayLabel, idx) => {
              const active = selectedDay === idx;
              const count = daySlotCounts[idx];
              return (
                <TouchableOpacity
                  key={dayLabel}
                  activeOpacity={0.85}
                  onPress={() => setSelectedDay(idx)}
                  style={[styles.dayPill, active && styles.dayPillActive]}
                >
                  <Text
                    style={[
                      styles.dayPillText,
                      active && styles.dayPillTextActive,
                    ]}
                  >
                    {dayLabel}
                  </Text>
                  <View
                    style={[
                      styles.dayDot,
                      active && styles.dayDotActive,
                      count > 0 && !active && styles.dayDotFilled,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayCountText,
                        active && { color: colors.primary },
                      ]}
                    >
                      {count}/3
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Meal Slots for Selected Day */}
          <View style={styles.slotsSection}>
            {MEAL_SLOT_META.map(({ slot, label, subtitle, icon }) => {
              const entry = plans.find(
                (p) => p.dayIndex === selectedDay && p.mealSlot === slot
              );
              const assigned = entry ? recipeMap.get(entry.recipeId) : undefined;
              const imgSource = assigned
                ? getRecipeImage(assigned.id, assigned.imageUri)
                : null;

              return (
                <View key={slot} style={[styles.slotCard, shadows.card]}>
                  <View style={styles.slotHeader}>
                    <View style={styles.slotLabelRow}>
                      <Ionicons name={icon} size={16} color={colors.primary} />
                      <Text style={styles.slotTitle}>{label}</Text>
                      <Text style={styles.slotSubtitle}>· {subtitle}</Text>
                    </View>
                    {assigned && (
                      <TouchableOpacity
                        onPress={() => handleClearSlot(slot)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons
                          name="close-circle-outline"
                          size={20}
                          color={colors.textMuted}
                        />
                      </TouchableOpacity>
                    )}
                  </View>

                  {assigned ? (
                    <View style={styles.assignedRow}>
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => router.push(`/recipe/${assigned.id}`)}
                        style={styles.assignedMain}
                      >
                        <View style={styles.assignedThumbBox}>
                          {imgSource ? (
                            <Image
                              source={imgSource}
                              style={styles.assignedThumb}
                              contentFit="cover"
                              cachePolicy="memory-disk"
                              transition={150}
                            />
                          ) : (
                            <Ionicons
                              name={(assigned.iconName as any) || 'restaurant-outline'}
                              size={22}
                              color={colors.primary}
                            />
                          )}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.assignedTitle} numberOfLines={1}>
                            {assigned.title}
                          </Text>
                          <Text style={styles.assignedMeta}>
                            ~₱{assigned.estimatedCostPhp} · {assigned.totalTimeMins} mins ·{' '}
                            {assigned.skillLevel}
                          </Text>
                        </View>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setPickerSlot(slot)}
                        style={styles.swapBtn}
                      >
                        <Ionicons
                          name="swap-horizontal"
                          size={15}
                          color={colors.primary}
                        />
                        <Text style={styles.swapBtnText}>Swap</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => setPickerSlot(slot)}
                      style={styles.emptySlotBtn}
                    >
                      <Ionicons
                        name="add-circle-outline"
                        size={18}
                        color={colors.primary}
                      />
                      <Text style={styles.emptySlotText}>
                        Pick an Ulam for {DAYS_OF_WEEK[selectedDay]}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}
      {(isTabletLandscape || segment === 'palengke') && (
        <ScrollView
          style={styles.container}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + 96 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Market Budget Summary */}
          <View style={[styles.palengkeBanner, shadows.card]}>
            <View style={styles.palengkeBannerTop}>
              <View style={styles.palengkeBudgetCol}>
                <Text style={styles.palengkeBannerLabel}>REMAINING TO BUY</Text>
                <Text style={styles.palengkeBannerValue}>
                  ~₱{palengkeData.remainingToBuyPhp}
                </Text>
              </View>
              <View style={styles.palengkeDivider} />
              <View style={styles.palengkeBudgetCol}>
                <Text style={styles.palengkeBannerLabelSecondary}>
                  EST. TOTAL NEEDED
                </Text>
                <Text style={styles.palengkeBannerValueSecondary}>
                  ~₱{palengkeData.totalNeededPhp}
                </Text>
              </View>
              <View style={styles.palengkeIconCircle}>
                <Ionicons name="basket" size={22} color={colors.success} />
              </View>
            </View>
            <Text style={styles.palengkeBannerSub}>
              {remainingToBuyCount > 0
                ? `${remainingToBuyCount} ${remainingToBuyCount === 1 ? 'item' : 'items'} to buy · ${palengkeData.inPantryItems.length} already in Pantry`
                : '0 items remaining · All bought!'}
            </Text>
          </View>

          <View style={styles.estimateCaptionBanner}>
            <Ionicons
              name="information-circle-outline"
              size={15}
              color={colors.textSecondary}
            />
            <Text style={styles.estimateCaptionText}>
              Estimated palengke prices based on quantity needed — actual market
              prices may vary.
            </Text>
          </View>

          {plans.length === 0 ? (
            <View style={styles.emptyPalengke}>
              <Text style={styles.emptyPalengkeEmoji}>🧺</Text>
              <Text style={styles.emptyPalengkeTitle}>No Meals Planned Yet</Text>
              <Text style={styles.emptyPalengkeBody}>
                Plan your week or tap Auto-Fill My Week to generate your
                categorized Palengke shopping list automatically.
              </Text>
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={() => setSegment('weekly')}
                style={styles.goPlanBtn}
              >
                <Text style={styles.goPlanBtnText}>Go to Weekly Plan</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {PALENGKE_CATEGORIES.map(({ category, emoji, accent }) => {
                const items = palengkeData.missingByCategory[category];
                if (items.length === 0) return null;
                const subtotal = palengkeData.categorySubtotals[category] ?? 0;
                const resolvedAccent = accent === 'green' ? colors.successText : accent;
                return (
                  <View key={category} style={styles.catGroup}>
                    <View style={styles.catHeader}>
                      <Text style={styles.catTitle}>
                        {emoji} {category}
                      </Text>
                      <Text style={[styles.catCount, { color: resolvedAccent }]}>
                        {items.length} item{items.length === 1 ? '' : 's'} · ~₱
                        {subtotal}
                      </Text>
                    </View>
                    <View style={[styles.catCard, shadows.card]}>
                      {items.map((item, idx) => (
                        <TouchableOpacity
                          key={item.itemKey}
                          activeOpacity={0.8}
                          onPress={() => handleTogglePalengkeItem(item)}
                          style={[
                            styles.checkRow,
                            idx < items.length - 1 && styles.checkRowBorder,
                          ]}
                        >
                          <Ionicons
                            name={
                              item.isChecked
                                ? 'checkbox'
                                : 'square-outline'
                            }
                            size={22}
                            color={
                              item.isChecked
                                ? colors.success
                                : colors.textMuted
                            }
                          />
                          <View
                            style={[
                              styles.qtyPill,
                              item.isChecked && styles.qtyPillDone,
                            ]}
                          >
                            <Text
                              style={[
                                styles.qtyPillText,
                                item.isChecked && styles.qtyPillTextDone,
                              ]}
                            >
                              {item.amount}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[
                                styles.checkName,
                                item.isChecked && styles.checkNameDone,
                              ]}
                            >
                              {item.name}
                            </Text>
                            {item.recipeCount > 1 && (
                              <Text style={styles.checkMeta}>
                                Used in {item.recipeCount} dishes
                              </Text>
                            )}
                          </View>
                          <TouchableOpacity
                            activeOpacity={0.75}
                            delayPressIn={0}
                            onPress={() => handleOpenPriceEditor(item)}
                            style={[
                              styles.priceEditPill,
                              item.hasCustomPrice && styles.priceEditPillCustom,
                            ]}
                            accessibilityLabel={`Edit price for ${item.name}`}
                          >
                            <Text
                              style={[
                                styles.checkPrice,
                                item.isChecked && styles.checkPriceDone,
                                item.hasCustomPrice && !item.isChecked && styles.checkPriceCustom,
                              ]}
                            >
                              {item.hasCustomPrice ? `₱${item.estimatedCostPhp}` : `~₱${item.estimatedCostPhp}`}
                            </Text>
                            <Ionicons
                              name="create-outline"
                              size={12}
                              color={
                                item.isChecked
                                  ? colors.textMuted
                                  : item.hasCustomPrice
                                  ? colors.successText
                                  : colors.textSecondary
                              }
                            />
                          </TouchableOpacity>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                );
              })}

              {/* In Pantry Section */}
              {palengkeData.inPantryItems.length > 0 && (
                <View style={styles.catGroup}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setShowInPantry((prev) => !prev)}
                    style={styles.inPantryToggle}
                  >
                    <View style={styles.inPantryBadge}>
                      <Ionicons
                        name="checkmark-circle"
                        size={15}
                        color={colors.successText}
                      />
                      <Text style={styles.inPantryBadgeText}>
                        In Pantry ({palengkeData.inPantryItems.length})
                      </Text>
                    </View>
                    <Ionicons
                      name={showInPantry ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color={colors.textSecondary}
                    />
                  </TouchableOpacity>

                  {showInPantry && (
                    <View style={[styles.catCard, shadows.subtle]}>
                      {palengkeData.inPantryItems.map((item, idx) => (
                        <View
                          key={item.itemKey}
                          style={[
                            styles.checkRow,
                            idx < palengkeData.inPantryItems.length - 1 &&
                              styles.checkRowBorder,
                          ]}
                        >
                          <Ionicons
                            name="checkmark-done-circle"
                            size={20}
                            color={colors.success}
                          />
                          <View style={styles.qtyPill}>
                            <Text style={styles.qtyPillText}>{item.amount}</Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.checkName}>{item.name}</Text>
                          </View>
                          <View style={styles.inPantryPill}>
                            <Text style={styles.inPantryPillText}>In Pantry</Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              )}
            </>
          )}
        </ScrollView>
      )}
      </View>

      {/* Recipe Picker Modal */}
      <Modal
        visible={pickerSlot !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setPickerSlot(null)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              { paddingBottom: Math.max(16, insets.bottom + 12) },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Pick Ulam · {DAYS_OF_WEEK[selectedDay]}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setPickerSlot(null);
                  setPickerSearch('');
                }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={24} color={colors.textCharcoal} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalSearchBox}>
              <Ionicons
                name="search-outline"
                size={18}
                color={colors.textMuted}
              />
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Search recipes..."
                placeholderTextColor={colors.textMuted}
                value={pickerSearch}
                onChangeText={setPickerSearch}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <FlatList
              data={filteredPickerRecipes}
              keyExtractor={(item) => item.id}
              renderItem={renderPickerItem}
              initialNumToRender={Platform.OS === 'web' ? 50 : 8}
              maxToRenderPerBatch={10}
              windowSize={11}
              removeClippedSubviews={Platform.OS !== 'web'}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 16 }}
            />
          </View>
        </View>
      </Modal>

      {/* Edit Local Palengke Price Modal */}
      <Modal
        visible={!!editingPriceItem}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingPriceItem(null)}
      >
        <View style={styles.priceModalBackdrop}>
          <View style={styles.priceModalCard}>
            <Text style={styles.priceModalTitle}>Edit Palengke Price</Text>
            {editingPriceItem && (
              <>
                <Text style={styles.priceModalSub}>
                  {editingPriceItem.name} · {editingPriceItem.amount}
                </Text>
                <Text style={styles.priceModalDefault}>
                  Default estimate: ~₱
                  {editingPriceItem.defaultEstimatedCostPhp ??
                    editingPriceItem.estimatedCostPhp}
                </Text>

                <View style={styles.priceInputWrap}>
                  <Text style={styles.priceInputPrefix}>₱</Text>
                  <TextInput
                    value={priceInput}
                    onChangeText={setPriceInput}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={colors.textMuted}
                    style={styles.priceInputField}
                    autoFocus
                    selectTextOnFocus
                  />
                </View>

                <View style={styles.priceModalActions}>
                  {editingPriceItem.hasCustomPrice && (
                    <TouchableOpacity
                      activeOpacity={0.75}
                      delayPressIn={0}
                      onPress={handleResetCustomPrice}
                      style={styles.priceResetBtn}
                    >
                      <Text style={styles.priceResetText}>Reset</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    activeOpacity={0.75}
                    delayPressIn={0}
                    onPress={() => setEditingPriceItem(null)}
                    style={styles.priceCancelBtn}
                  >
                    <Text style={styles.priceCancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    delayPressIn={0}
                    onPress={handleSaveCustomPrice}
                    style={styles.priceSaveBtn}
                  >
                    <Ionicons name="checkmark" size={16} color={colors.white} />
                    <Text style={styles.priceSaveText}>Save</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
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
  header: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderWarm,
    backgroundColor: colors.background,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.textCharcoal,
  },
  headerSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  totalBadge: {
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: 'flex-end',
  },
  totalBadgeLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.primaryDark,
    letterSpacing: 0.5,
  },
  totalBadgeValue: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.primary,
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceSoft,
    borderRadius: 12,
    padding: 4,
    marginTop: 12,
    gap: 6,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
  },
  segmentBtnActive: {
    backgroundColor: colors.primary,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  segmentTextActive: {
    color: colors.white,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 14,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    gap: 10,
    marginBottom: 14,
  },
  autoFillBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 13,
    borderRadius: 14,
  },
  autoFillText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.white,
  },
  clearWeekBtn: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.mistakeBg,
    borderWidth: 1,
    borderColor: colors.mistakeBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayStrip: {
    paddingHorizontal: 18,
    gap: 8,
    marginBottom: 14,
  },
  dayPill: {
    minWidth: 58,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderWarm,
    alignItems: 'center',
    gap: 4,
  },
  dayPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  dayPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textCharcoal,
  },
  dayPillTextActive: {
    color: colors.white,
  },
  dayDot: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
    backgroundColor: colors.surfaceSoft,
  },
  dayDotActive: {
    backgroundColor: colors.white,
  },
  dayDotFilled: {
    backgroundColor: colors.accentGreenLight,
  },
  dayCountText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  slotsSection: {
    paddingHorizontal: 18,
    gap: 12,
  },
  slotCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderWarm,
    gap: 10,
  },
  slotHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  slotLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  slotTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textCharcoal,
  },
  slotSubtitle: {
    fontSize: 12,
    color: colors.textMuted,
  },
  assignedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  assignedMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  assignedThumbBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  assignedThumb: {
    width: '100%',
    height: '100%',
  },
  assignedTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textCharcoal,
  },
  assignedMeta: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  swapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  swapBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  emptySlotBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primarySoftBorder,
    backgroundColor: colors.primaryLight,
  },
  emptySlotText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  palengkeBanner: {
    marginHorizontal: 18,
    marginBottom: 10,
    backgroundColor: colors.successSoft,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.successBorder,
    gap: 8,
  },
  palengkeBannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  palengkeBudgetCol: {
    flex: 1,
  },
  palengkeDivider: {
    width: 1,
    height: 36,
    backgroundColor: colors.border,
  },
  palengkeBannerLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.successText,
    letterSpacing: 0.5,
  },
  palengkeBannerValue: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.success,
    marginTop: 2,
  },
  palengkeBannerLabelSecondary: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.4,
  },
  palengkeBannerValueSecondary: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textCharcoal,
    marginTop: 2,
  },
  palengkeBannerSub: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  palengkeIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  estimateCaptionBanner: {
    marginHorizontal: 18,
    marginBottom: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.borderWarm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  estimateCaptionText: {
    flex: 1,
    fontSize: 11,
    color: colors.textSecondary,
    lineHeight: 15,
  },
  emptyPalengke: {
    marginHorizontal: 18,
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderWarm,
  },
  emptyPalengkeEmoji: {
    fontSize: 38,
    marginBottom: 8,
  },
  emptyPalengkeTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textCharcoal,
  },
  emptyPalengkeBody: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  goPlanBtn: {
    marginTop: 16,
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
  },
  goPlanBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.white,
  },
  catGroup: {
    marginHorizontal: 18,
    marginBottom: 16,
  },
  catHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  catTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textCharcoal,
  },
  catCount: {
    fontSize: 12,
    fontWeight: '700',
  },
  catCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.borderWarm,
    overflow: 'hidden',
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  checkRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  qtyPill: {
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    minWidth: 56,
    alignItems: 'center',
  },
  qtyPillDone: {
    backgroundColor: colors.surfaceSoft,
    borderColor: colors.borderWarm,
  },
  qtyPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  qtyPillTextDone: {
    color: colors.textMuted,
  },
  priceEditPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.borderWarm,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  priceEditPillCustom: {
    backgroundColor: colors.successSoft,
    borderColor: colors.successBorder,
  },
  checkPriceCustom: {
    color: colors.successText,
  },
  priceModalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  priceModalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.borderWarm,
  },
  priceModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  priceModalSub: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textCharcoal,
    marginTop: 6,
  },
  priceModalDefault: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    marginBottom: 14,
  },
  priceInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.borderWarm,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 18,
    gap: 6,
  },
  priceInputPrefix: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  priceInputField: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    padding: 0,
  },
  priceModalActions: {
    flexDirection: 'row',
    gap: 8,
  },
  priceResetBtn: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: colors.mistakeBg,
    borderWidth: 1,
    borderColor: colors.mistakeBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priceResetText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.danger,
  },
  priceCancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: colors.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priceCancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  priceSaveBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priceSaveText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
  },
  checkName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textCharcoal,
  },
  checkNameDone: {
    textDecorationLine: 'line-through',
    color: colors.textMuted,
  },
  checkMeta: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 1,
  },
  checkPrice: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
  },
  checkPriceDone: {
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  inPantryToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    marginBottom: 6,
  },
  inPantryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inPantryBadgeText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.successText,
  },
  inPantryPill: {
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: colors.successBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  inPantryPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.successText,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '82%',
    paddingTop: 16,
    paddingHorizontal: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textCharcoal,
  },
  modalSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderWarm,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.textCharcoal,
    padding: 0,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.borderWarm,
  },
  pickerThumbBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pickerThumb: {
    width: '100%',
    height: '100%',
  },
  pickerInfo: {
    flex: 1,
  },
  pickerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textCharcoal,
  },
  pickerMeta: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
