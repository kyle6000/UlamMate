import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Modal,
  BackHandler,
  useWindowDimensions,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import { speakText, stopSpeaking } from '../../src/utils/speech';
import { MealSlot, Recipe, RecipeIngredient } from '../../src/types';
import {
  deleteCustomRecipe,
  getRecipeById,
  useBookmarks,
  recordCookingLog,
  setMealPlanSlot,
} from '../../src/db';
import { DAYS_OF_WEEK, MEAL_SLOT_META } from '../../src/utils/mealPlanner';
import { StepTimer } from '../../src/components/StepTimer';
import { SubstituteModal } from '../../src/components/SubstituteModal';
import { TroubleshootModal } from '../../src/components/TroubleshootModal';
import { ThemeColors } from '../../src/constants/theme';
import { useTheme } from '../../src/context/ThemeContext';
import { useResponsive } from '../../src/hooks/useResponsive';
import { getRecipeImage } from '../../src/constants/recipeImages';
import { ScreenBackButton } from '../../src/components/ScreenBackButton';
import {
  ActiveSwap,
  applyIngredientSwapsToText,
} from '../../src/utils/ingredientSwap';

export default function RecipeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { isTabletLandscape } = useResponsive();
  const { colors, shadows, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const isCompact = width < 360;

  const { isBookmarked, toggleBookmark: toggleBm } = useBookmarks();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(true);

  // Modes: 'overview' | 'cooking'
  const [mode, setMode] = useState<'overview' | 'cooking'>('overview');
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  // Scaler: arbitrary target servings (defaults to recipe.servings on load)
  const [targetServings, setTargetServings] = useState<number>(4);

  // Add to #Plano modal state
  const [addToPlanoVisible, setAddToPlanoVisible] = useState(false);
  const [planDayIndex, setPlanDayIndex] = useState(0);
  const [planSlot, setPlanSlot] = useState<MealSlot>('tanghalian');
  const [planoToast, setPlanoToast] = useState<string | null>(null);

  // Multi-ingredient substitute state (stores built-in originals so user can restore any/all anytime)
  const [activeSwaps, setActiveSwaps] = useState<Record<string, ActiveSwap>>({});

  // Text-to-speech state
  const [isSpeaking, setIsSpeaking] = useState(false);

  // One-time contextual helpers callout (replaces old onboarding Step 9)
  const [showHelpersCallout, setShowHelpersCallout] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem('ulammate_recipe_helpers_tip_seen_v1')
      .then((val) => {
        if (!val) setShowHelpersCallout(true);
      })
      .catch(() => {});
  }, []);

  const dismissHelpersCallout = () => {
    setShowHelpersCallout(false);
    AsyncStorage.setItem('ulammate_recipe_helpers_tip_seen_v1', '1').catch(() => {});
  };

  // Timer running guard for back navigation
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [leaveConfirmVisible, setLeaveConfirmVisible] = useState(false);

  // Modals
  const [selectedSubIngredient, setSelectedSubIngredient] =
    useState<RecipeIngredient | null>(null);
  const [troubleshootVisible, setTroubleshootVisible] = useState(false);
  const [cookingCompleteVisible, setCookingCompleteVisible] = useState(false);

  // Keep screen awake while on recipe screen
  useKeepAwake();

  useEffect(() => {
    async function load() {
      if (!id) return;
      const found = await getRecipeById(id);
      if (found) {
        setRecipe(found);
        setTargetServings(Math.max(1, found.servings || 1));
      }
      setLoading(false);
    }
    load();
  }, [id]);

  // Stop speech when unmounting or changing steps/mode
  const stopSpeech = useCallback(() => {
    stopSpeaking();
    setIsSpeaking(false);
  }, []);

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, [stopSpeech]);

  useEffect(() => {
    stopSpeech();
    setIsTimerRunning(false);
  }, [currentStepIndex, mode, stopSpeech]);

  const performBackNavigation = useCallback(() => {
    stopSpeech();
    setIsTimerRunning(false);
    if (mode === 'cooking') {
      setMode('overview');
    } else {
      router.back();
    }
  }, [mode, router, stopSpeech]);

  const handleBackPress = useCallback(() => {
    if (mode === 'cooking' && isTimerRunning) {
      setLeaveConfirmVisible(true);
      return true;
    }
    performBackNavigation();
    return true;
  }, [mode, isTimerRunning, performBackNavigation]);

  // Intercept Android hardware back button when timer is running
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (mode === 'cooking' && isTimerRunning) {
        setLeaveConfirmVisible(true);
        return true;
      }
      if (mode === 'cooking') {
        stopSpeech();
        setMode('overview');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [mode, isTimerRunning, stopSpeech]);

  const bookmarked = recipe ? isBookmarked(recipe.id) : false;

  if (loading || !recipe) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <Ionicons name="restaurant-outline" size={48} color={colors.primary} />
        <Text style={styles.loadingText}>Loading recipe...</Text>
      </SafeAreaView>
    );
  }

  const baseServings = Math.max(1, recipe.servings || 1);
  const scaleFactor = targetServings / baseServings;
  const scaledCostPhp = Math.max(1, Math.round(recipe.estimatedCostPhp * scaleFactor));
  const perServingPhp = Math.max(1, Math.round(scaledCostPhp / Math.max(1, targetServings)));

  const scaledPrepMins =
    scaleFactor === 1
      ? recipe.prepTimeMins
      : scaleFactor > 1
      ? Math.round(recipe.prepTimeMins * (1 + (scaleFactor - 1) * 0.5))
      : Math.max(1, Math.round(recipe.prepTimeMins * scaleFactor));
  const scaledCookMins =
    scaleFactor > 1
      ? Math.round(recipe.cookTimeMins * (1 + (scaleFactor - 1) * 0.25))
      : recipe.cookTimeMins;
  const scaledTotalMins = scaledPrepMins + scaledCookMins;

  const handleToggleBookmark = async () => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {
        // ignore
      }
    }
    await toggleBm(recipe.id);
  };

  const handleStartCooking = () => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch {
        // ignore
      }
    }
    setMode('cooking');
    setCurrentStepIndex(0);
  };

  const handleNextStep = () => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {
        // ignore
      }
    }
    if (currentStepIndex < recipe.steps.length - 1) {
      setCurrentStepIndex(currentStepIndex + 1);
    }
  };

  const handlePrevStep = () => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {
        // ignore
      }
    }
    if (currentStepIndex > 0) {
      setCurrentStepIndex(currentStepIndex - 1);
    }
  };

  const handleFinishCooking = async () => {
    stopSpeech();
    setIsTimerRunning(false);
    if (Platform.OS !== 'web') {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // ignore
      }
    }
    await recordCookingLog(recipe.id, recipe.title);
    setCookingCompleteVisible(true);
  };

  const scaleAmount = (amountStr: string, multiplier: number) => {
    if (Math.abs(multiplier - 1) < 0.001) return amountStr;
    const formatNum = (val: number) => {
      const rounded = Math.round(val * 100) / 100;
      return Number.isInteger(rounded) ? rounded.toString() : parseFloat(rounded.toFixed(2)).toString();
    };
    return amountStr.replace(
      /(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)/g,
      (match) => {
        if (match.includes('/')) {
          const parts = match.trim().split(/\s+/);
          let num = 0;
          if (parts.length === 2) {
            const [numStr, denStr] = parts[1].split('/');
            num = parseFloat(parts[0]) + parseFloat(numStr) / parseFloat(denStr);
          } else {
            const [numStr, denStr] = parts[0].split('/');
            num = parseFloat(numStr) / parseFloat(denStr);
          }
          return formatNum(num * multiplier);
        }
        const num = parseFloat(match);
        return formatNum(num * multiplier);
      }
    );
  };

  const handleAddToPlano = async () => {
    await setMealPlanSlot(planDayIndex, planSlot, recipe.id);
    if (Platform.OS !== 'web') {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // ignore
      }
    }
    const slotLabel =
      MEAL_SLOT_META.find((m) => m.slot === planSlot)?.label ?? planSlot;
    setAddToPlanoVisible(false);
    setPlanoToast(`Added to #Plano · ${DAYS_OF_WEEK[planDayIndex]} ${slotLabel}`);
    setTimeout(() => setPlanoToast(null), 3000);
  };

  const currentStep = recipe.steps[currentStepIndex];
  const stepInstructionDisplay = applyIngredientSwapsToText(
    currentStep.instruction,
    activeSwaps
  );
  const stepSensoryDisplay = applyIngredientSwapsToText(
    currentStep.sensoryCue,
    activeSwaps
  );

  const handleToggleSpeech = async () => {
    try {
      if (isSpeaking) {
        stopSpeech();
        return;
      }
      if (!currentStep) {
        setIsSpeaking(false);
        return;
      }

      const textToSpeak = stepSensoryDisplay
        ? `Step ${currentStep.stepNumber}. ${stepInstructionDisplay}. What to look for: ${stepSensoryDisplay}`
        : `Step ${currentStep.stepNumber}. ${stepInstructionDisplay}`;

      setIsSpeaking(true);
      const started = await speakText(textToSpeak, {
        onDone: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      });
      if (!started) {
        setIsSpeaking(false);
      }
    } catch {
      setIsSpeaking(false);
      if (Platform.OS !== 'web') {
        Alert.alert(
          'Read Aloud Unavailable',
          'Text-to-speech could not start on this device. Please check your Android Text-to-Speech settings.'
        );
      }
    }
  };

  const handleSelectSubstitute = (substituteName: string) => {
    if (!selectedSubIngredient) return;
    if (Platform.OS !== 'web') {
      try {
        Haptics.selectionAsync();
      } catch {
        // ignore
      }
    }
    const ingId = selectedSubIngredient.id;
    const ingName = selectedSubIngredient.name;
    setActiveSwaps((prev) => ({
      ...prev,
      [ingId]: {
        ingredientId: ingId,
        originalName: ingName,
        substituteName,
      },
    }));
    setSelectedSubIngredient(null);
  };

  const handleRestoreIngredient = (ingredientId: string) => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.selectionAsync();
      } catch {
        // ignore
      }
    }
    setActiveSwaps((prev) => {
      const next = { ...prev };
      delete next[ingredientId];
      return next;
    });
    setSelectedSubIngredient(null);
  };

  const handleRestoreAll = () => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.selectionAsync();
      } catch {
        // ignore
      }
    }
    setActiveSwaps({});
  };

  const swapCount = Object.keys(activeSwaps).length;

  const getHeatBadgeProps = (heat: string) => {
    switch (heat) {
      case 'High':
        return isDark
          ? { bg: '#3B1818', text: '#FCA5A5', label: 'High Flame' }
          : { bg: '#FEE2E2', text: '#991B1B', label: 'High Flame' };
      case 'Medium-High':
        return isDark
          ? { bg: '#3A2112', text: '#FDBA74', label: 'Medium-High' }
          : { bg: '#FFEDD5', text: '#9A3412', label: 'Medium-High' };
      case 'Medium':
        return isDark
          ? { bg: '#382810', text: '#FDE68A', label: 'Medium Flame' }
          : { bg: colors.warningSoft, text: '#92400E', label: 'Medium Flame' };
      case 'Medium-Low':
      case 'Low':
        return isDark
          ? { bg: '#142B3A', text: '#7DD3FC', label: 'Low Simmer' }
          : { bg: '#E0F2FE', text: '#075985', label: 'Low Simmer' };
      default:
        return isDark
          ? { bg: colors.surfaceElevated, text: colors.textSecondary, label: 'Heat Off' }
          : { bg: '#F3F4F6', text: '#374151', label: 'Heat Off' };
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Top Navigation Bar (equal left/right widths so Screen Awake ON is truly centered) */}
      <View style={styles.navBar}>
        <View style={[styles.navSideLeft, isCompact && { width: 96 }]}>
          <ScreenBackButton
            onPress={handleBackPress}
            label={mode === 'cooking' ? 'Overview' : 'Back'}
            iconName={mode === 'cooking' ? 'chevron-back' : 'arrow-back'}
          />
        </View>

        <View style={styles.navCenter}>
          {mode === 'cooking' ? (
            <View style={styles.awakeBadge}>
              <View style={styles.awakeDot} />
              <Text style={styles.awakeText} numberOfLines={1}>
                Screen Awake ON
              </Text>
            </View>
          ) : (
            <Text style={styles.navTitle} numberOfLines={1}>
              {recipe.title}
            </Text>
          )}
        </View>

        <View style={[styles.navSideRight, isCompact && { width: 76 }]}>
          <TouchableOpacity
            onPress={handleToggleBookmark}
            style={styles.navIconBtn}
          >
            <Ionicons
              name={bookmarked ? 'bookmark' : 'bookmark-outline'}
              size={22}
              color={bookmarked ? colors.primary : colors.textCharcoal}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* OVERVIEW & COOKING MODE (Two-pane in tablet landscape) */}
      <View style={isTabletLandscape ? { flex: 1, flexDirection: 'row' } : { flex: 1 }}>
      {(isTabletLandscape || mode === 'overview') && (
        <ScrollView
          style={[
            styles.scrollContainer,
            isTabletLandscape && { borderRightWidth: 1, borderRightColor: colors.border },
          ]}
          contentContainerStyle={[
            styles.scrollContent,
            isCompact && { padding: 14, paddingBottom: 36 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero Recipe Card */}
          <View style={[styles.heroCard, shadows.card]}>
            {getRecipeImage(recipe.id, recipe.imageUri) && (
              <Image
                source={getRecipeImage(recipe.id, recipe.imageUri)!}
                style={styles.heroDishPhoto}
                resizeMode="cover"
              />
            )}
            <View style={styles.heroTop}>
              {!getRecipeImage(recipe.id, recipe.imageUri) && (
                <View
                  style={[
                    styles.heroIconBox,
                    { backgroundColor: recipe.accentColor + '20' },
                  ]}
                >
                  <Ionicons
                    name={(recipe.iconName as any) || 'restaurant-outline'}
                    size={36}
                    color={recipe.accentColor || colors.primary}
                  />
                </View>
              )}
              <View style={styles.heroTitles}>
                <Text style={styles.heroCategory}>{recipe.category}</Text>
                <Text style={styles.heroTitle}>{recipe.title}</Text>
                <Text style={styles.heroSubtitle}>{recipe.subtitle}</Text>
              </View>
            </View>

            {/* Badges row */}
            <View style={styles.badgesRow}>
              <View style={[styles.metaBadge, styles.budgetMeta]}>
                <Ionicons name="pricetag-outline" size={14} color={colors.primaryDark} />
                <Text style={styles.budgetMetaText}>
                  ~₱{scaledCostPhp} (~₱{perServingPhp}/serving)
                </Text>
              </View>

              <View style={[styles.metaBadge, styles.timeMeta]}>
                <Ionicons name="time-outline" size={14} color={colors.tagTime} />
                <Text style={styles.timeMetaText}>
                  {scaledTotalMins} mins total ({scaledPrepMins}m prep / {scaledCookMins}m cook)
                </Text>
              </View>

              <View style={[styles.metaBadge, styles.skillMeta]}>
                <Ionicons name="trophy-outline" size={14} color={colors.accentGreenDark} />
                <Text style={styles.skillMetaText}>{recipe.skillLevel}</Text>
              </View>
            </View>

            {/* Estimated Price Disclaimer */}
            <Text style={styles.priceDisclaimer}>
              * Estimated cost only; ingredient prices may vary depending on current market rates.
            </Text>

            {/* Why It Fits Callout */}
            <View style={styles.whyBox}>
              <Ionicons name="heart" size={16} color={colors.primary} />
              <Text style={styles.whyText}>{recipe.whyItFits}</Text>
            </View>

            {/* Custom Dish Actions (Delete) */}
            {recipe.isCustom && (
              <View style={styles.customActionsRow}>
                <TouchableOpacity
                  onPress={() => {
                    const doDelete = async () => {
                      await deleteCustomRecipe(recipe.id);
                      router.back();
                    };
                    if (Platform.OS === 'web') {
                      if (
                        typeof window !== 'undefined' &&
                        window.confirm(`Delete "${recipe.title}" from Decide?`)
                      ) {
                        doDelete();
                      }
                      return;
                    }
                    Alert.alert(
                      'Delete Dish',
                      `Remove "${recipe.title}" from Decide?`,
                      [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Delete', style: 'destructive', onPress: doDelete },
                      ]
                    );
                  }}
                  style={styles.customDeleteBtn}
                  activeOpacity={0.85}
                >
                  <Ionicons name="trash-outline" size={15} color={colors.danger} />
                  <Text style={styles.customDeleteText}>Delete</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* One-time Kusina Helpers Callout */}
          {showHelpersCallout && (
            <View
              style={{
                marginHorizontal: 18,
                marginBottom: 14,
                backgroundColor: colors.primarySoft,
                borderRadius: 14,
                padding: 14,
                borderWidth: 1,
                borderColor: colors.primarySoftBorder,
                gap: 6,
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: colors.primaryDark }}>
                  💡 Built-In Kusina Helpers
                </Text>
                <TouchableOpacity onPress={dismissHelpersCallout} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="close" size={18} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
              <Text style={{ fontSize: 12, color: colors.textCharcoal, lineHeight: 17 }}>
                • <Text style={{ fontWeight: '700' }}>Instant Ingredient Substitutes:</Text> Tap any ingredient below for offline household swaps.{'\n'}
                • <Text style={{ fontWeight: '700' }}>Hands-Free Step Timers:</Text> Tap Start Cooking to launch countdown timers on timed steps.
              </Text>
            </View>
          )}

          {/* Serving Scaler Header */}
          <View style={styles.scalerRow}>
            <View style={styles.scalerLeft}>
              <Text style={styles.sectionHeading}>Ingredients Checklist</Text>
              <Text style={styles.scalerSub}>
                {targetServings} {targetServings === 1 ? 'serving' : 'servings'} · ~₱{scaledCostPhp}
              </Text>
            </View>

            <View style={styles.scalerControlsCol}>
              {/* Stepper */}
              <View style={styles.stepperBox}>
                <TouchableOpacity
                  activeOpacity={0.75}
                  delayPressIn={0}
                  onPress={() => setTargetServings((prev) => Math.max(1, prev - 1))}
                  style={styles.stepperBtn}
                  accessibilityLabel="Decrease servings"
                >
                  <Ionicons name="remove" size={16} color={colors.textPrimary} />
                </TouchableOpacity>
                <Text style={styles.stepperValue}>{targetServings}</Text>
                <TouchableOpacity
                  activeOpacity={0.75}
                  delayPressIn={0}
                  onPress={() => setTargetServings((prev) => Math.min(20, prev + 1))}
                  style={styles.stepperBtn}
                  accessibilityLabel="Increase servings"
                >
                  <Ionicons name="add" size={16} color={colors.textPrimary} />
                </TouchableOpacity>
              </View>

              {/* Quick 1x / 2x / 3x Chips */}
              <View style={styles.multiplierToggle}>
                {[1, 2, 3].map((mult) => {
                  const presetServings = Math.min(20, baseServings * mult);
                  const active = targetServings === presetServings;
                  return (
                    <TouchableOpacity
                      key={mult}
                      activeOpacity={0.75}
                      delayPressIn={0}
                      onPress={() => setTargetServings(presetServings)}
                      style={[styles.multBtn, active && styles.multBtnActive]}
                    >
                      <Text style={[styles.multBtnText, active && styles.multBtnTextActive]}>
                        {mult}x
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>

          {/* Substitutes hint banner */}
          <View style={styles.subHintBanner}>
            <Ionicons name="swap-horizontal" size={16} color={colors.accentGreenDark} />
            <Text style={styles.subHintBannerText}>
              Missing something? Tap Substitutes on any ingredient to swap it across the checklist & cooking steps.
            </Text>
          </View>

          {/* Active Substitutes Restore Bar */}
          {swapCount > 0 && (
            <View style={styles.activeSwapCard}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.activeSwapTitle}>
                  {swapCount} {swapCount === 1 ? 'Ingredient' : 'Ingredients'} Swapped
                </Text>
                <Text style={styles.activeSwapSub}>
                  Updated in checklist & step-by-step instructions:{' '}
                  {Object.values(activeSwaps)
                    .map((s) => `${s.originalName} → ${s.substituteName}`)
                    .join(', ')}
                </Text>
              </View>
              <TouchableOpacity
                onPress={handleRestoreAll}
                style={styles.restoreInlineBtn}
              >
                <Ionicons name="refresh" size={13} color={colors.primaryDark} />
                <Text style={styles.restoreInlineText}>Restore All</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Ingredients list (clean list without non-functional checkboxes) */}
          <View style={[styles.ingredientsCard, shadows.card]}>
            {recipe.ingredients.map((ing, idx) => {
              const swap = activeSwaps[ing.id];
              const isSwapped = !!swap;
              const displayName = swap ? swap.substituteName : ing.name;

              return (
                <View key={`${ing.id}_${idx}`} style={styles.ingredientItemRow}>
                  <View
                    style={[
                      styles.ingDot,
                      ing.isOptional && styles.ingDotOptional,
                      isSwapped && styles.ingDotSwapped,
                    ]}
                  />

                  <View style={styles.ingTextCol}>
                    <View style={styles.ingNameRow}>
                      <Text
                        style={[
                          styles.ingName,
                          isSwapped && styles.ingNameSwapped,
                        ]}
                      >
                        {displayName}
                      </Text>
                      {ing.isOptional && (
                        <View style={styles.optionalPill}>
                          <Text style={styles.optionalPillText}>Optional</Text>
                        </View>
                      )}
                      {isSwapped && (
                        <View style={styles.swappedPill}>
                          <Text style={styles.swappedPillText}>Swapped</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.ingAmount}>
                      {scaleAmount(ing.amount, scaleFactor)}
                    </Text>
                    {swap && (
                      <Text style={styles.originalHint}>
                        Original: {swap.originalName}
                      </Text>
                    )}
                  </View>

                  {/* Substitute button */}
                  {ing.substitutes.length > 0 && (
                    <TouchableOpacity
                      onPress={() => setSelectedSubIngredient(ing)}
                      style={styles.subBadgeBtn}
                    >
                      <Ionicons
                        name="swap-horizontal"
                        size={13}
                        color={colors.primary}
                      />
                      <Text style={styles.subBadgeBtnText}>
                        {isSwapped ? 'Change' : 'Substitutes'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}
          </View>

          {planoToast && (
            <View style={styles.planoToastBanner}>
              <Ionicons name="checkmark-circle" size={16} color={colors.successText} />
              <Text style={styles.planoToastText}>{planoToast}</Text>
            </View>
          )}

          {/* Action Row */}
          <View style={styles.overviewActionRow}>
            <TouchableOpacity
              activeOpacity={0.88}
              delayPressIn={0}
              onPress={handleStartCooking}
              style={styles.startCookingBtn}
            >
              <Ionicons name="play" size={20} color={colors.white} />
              <Text style={styles.startCookingBtnText}>
                Start Cooking Step-by-Step
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.75}
              delayPressIn={0}
              onPress={() => setAddToPlanoVisible(true)}
              style={styles.addToPlanoBtn}
            >
              <Ionicons name="calendar-outline" size={18} color={colors.accentGreenDark} />
              <Text style={styles.addToPlanoBtnText}>Add to #Plano</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setTroubleshootVisible(true)}
              style={styles.uhOhBtn}
            >
              <Ionicons name="medkit-outline" size={18} color={colors.danger} />
              <Text style={styles.uhOhBtnText}>Uh-Oh, Fix My Dish</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}
      {(isTabletLandscape || mode !== 'overview') && (
        /* STEP-BY-STEP COOKING MODE */
        <View style={styles.cookingModeContainer}>
          {/* Step Progress Tracker */}
          <View style={styles.stepProgressContainer}>
            <View style={styles.stepProgressInfo}>
              <Text style={styles.stepProgressTitle}>
                Step {currentStep.stepNumber} of {recipe.steps.length}
              </Text>
              <Text style={styles.stepProgressDish}>{recipe.title}</Text>
            </View>

            <View style={styles.stepIndicatorBars}>
              {recipe.steps.map((s, idx) => (
                <View
                  key={s.stepNumber}
                  style={[
                    styles.stepBar,
                    idx < currentStepIndex && styles.stepBarDone,
                    idx === currentStepIndex && styles.stepBarCurrent,
                  ]}
                />
              ))}
            </View>
          </View>

          {/* Active Step Card */}
          <ScrollView
            style={styles.activeStepScroll}
            contentContainerStyle={styles.activeStepContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={[styles.activeStepCard, shadows.card]}>
              {/* Heat level badge + AI Text-to-Speech Button */}
              <View style={styles.stepBadgeHeader}>
                {currentStep.heatLevel ? (
                  <View
                    style={[
                      styles.heatPill,
                      {
                        backgroundColor: getHeatBadgeProps(currentStep.heatLevel)
                          .bg,
                      },
                    ]}
                  >
                    <Ionicons
                      name="flame"
                      size={14}
                      color={getHeatBadgeProps(currentStep.heatLevel).text}
                    />
                    <Text
                      style={[
                        styles.heatPillText,
                        {
                          color: getHeatBadgeProps(currentStep.heatLevel).text,
                        },
                      ]}
                    >
                      {getHeatBadgeProps(currentStep.heatLevel).label}
                    </Text>
                  </View>
                ) : (
                  <View />
                )}

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={handleToggleSpeech}
                  style={[
                    styles.ttsBtn,
                    isSpeaking && styles.ttsBtnActive,
                  ]}
                >
                  <Ionicons
                    name={isSpeaking ? 'volume-high' : 'volume-medium-outline'}
                    size={16}
                    color={isSpeaking ? colors.white : colors.primaryDark}
                  />
                  <Text
                    style={[
                      styles.ttsBtnText,
                      isSpeaking && styles.ttsBtnTextActive,
                    ]}
                  >
                    {isSpeaking ? 'Stop Audio' : 'Read Aloud'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Instruction (with active substitute applied if any) */}
              <Text style={styles.stepInstructionText}>
                {stepInstructionDisplay}
              </Text>

              {/* Sensory Cue Box */}
              {stepSensoryDisplay ? (
                <View style={styles.sensoryCueBox}>
                  <View style={styles.sensoryCueHeader}>
                    <Ionicons name="eye" size={16} color={colors.accentGreenDark} />
                    <Text style={styles.sensoryCueHeading}>
                      WHAT TO LOOK, SMELL & HEAR FOR
                    </Text>
                  </View>
                  <Text style={styles.sensoryCueText}>
                    {stepSensoryDisplay}
                  </Text>
                </View>
              ) : null}

              {/* Step Countdown Timer */}
              {currentStep.timerSeconds > 0 && (
                <StepTimer
                  initialSeconds={currentStep.timerSeconds}
                  stepNumber={currentStep.stepNumber}
                  onRunningChange={setIsTimerRunning}
                  onTimerComplete={() => {
                    if (Platform.OS !== 'web') {
                      try {
                        Haptics.notificationAsync(
                          Haptics.NotificationFeedbackType.Success
                        );
                      } catch {
                        // ignore
                      }
                    }
                  }}
                />
              )}
            </View>

            {/* Quick emergency rescue button */}
            <TouchableOpacity
              onPress={() => setTroubleshootVisible(true)}
              style={styles.cookingRescueBtn}
            >
              <Ionicons name="medkit-outline" size={16} color={colors.danger} />
              <Text style={styles.cookingRescueBtnText}>
                Uh-Oh, Something wrong? Fix My Dish
              </Text>
            </TouchableOpacity>
          </ScrollView>

          {/* Bottom Cooking Navigation Bar */}
          <View style={styles.cookingBottomBar}>
            <TouchableOpacity
              onPress={handlePrevStep}
              disabled={currentStepIndex === 0}
              style={[
                styles.stepNavBtn,
                currentStepIndex === 0 && styles.stepNavBtnDisabled,
              ]}
            >
              <Ionicons
                name="arrow-back"
                size={18}
                color={
                  currentStepIndex === 0 ? colors.textMuted : colors.textCharcoal
                }
              />
              <Text
                style={[
                  styles.stepNavBtnText,
                  currentStepIndex === 0 && styles.stepNavBtnTextDisabled,
                ]}
              >
                Previous
              </Text>
            </TouchableOpacity>

            {currentStepIndex < recipe.steps.length - 1 ? (
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={handleNextStep}
                style={styles.stepNextBtn}
              >
                <Text style={styles.stepNextBtnText}>Next Step</Text>
                <Ionicons name="arrow-forward" size={18} color={colors.white} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={handleFinishCooking}
                style={styles.finishCookingBtn}
              >
                <Ionicons name="checkmark-done" size={20} color={colors.white} />
                <Text style={styles.finishCookingBtnText}>
                  Finish & Log Ulam!
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}
      </View>

      {/* Substitute Modal */}
      <SubstituteModal
        visible={!!selectedSubIngredient}
        ingredient={selectedSubIngredient}
        activeSubstitute={
          selectedSubIngredient
            ? activeSwaps[selectedSubIngredient.id]?.substituteName || null
            : null
        }
        onSelectSubstitute={handleSelectSubstitute}
        onRestoreOriginal={
          selectedSubIngredient
            ? () => handleRestoreIngredient(selectedSubIngredient.id)
            : undefined
        }
        onClose={() => setSelectedSubIngredient(null)}
      />

      {/* Troubleshoot Bottom Sheet / Modal */}
      <TroubleshootModal
        visible={troubleshootVisible}
        recipeTitle={recipe.title}
        troubleshooting={recipe.troubleshooting}
        onClose={() => setTroubleshootVisible(false)}
      />

      {/* Add to #Plano Modal */}
      <Modal
        visible={addToPlanoVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAddToPlanoVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.planoModalCard}>
            <Text style={styles.planoModalTitle}>Add to #Plano</Text>
            <Text style={styles.planoModalSub}>
              Schedule {recipe.title} ({targetServings} servings · ~₱{scaledCostPhp})
            </Text>

            <Text style={styles.planoPickerLabel}>Day of Week</Text>
            <View style={styles.planoDayGrid}>
              {DAYS_OF_WEEK.map((day, idx) => {
                const active = planDayIndex === idx;
                return (
                  <TouchableOpacity
                    key={day}
                    activeOpacity={0.75}
                    delayPressIn={0}
                    onPress={() => setPlanDayIndex(idx)}
                    style={[styles.planoChip, active && styles.planoChipActive]}
                  >
                    <Text style={[styles.planoChipText, active && styles.planoChipTextActive]}>
                      {day}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.planoPickerLabel}>Meal Slot</Text>
            <View style={styles.planoSlotRow}>
              {MEAL_SLOT_META.map(({ slot, label }) => {
                const active = planSlot === slot;
                return (
                  <TouchableOpacity
                    key={slot}
                    activeOpacity={0.75}
                    delayPressIn={0}
                    onPress={() => setPlanSlot(slot)}
                    style={[styles.planoChip, { flex: 1 }, active && styles.planoChipActive]}
                  >
                    <Text style={[styles.planoChipText, active && styles.planoChipTextActive]}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.planoModalActions}>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => setAddToPlanoVisible(false)}
                style={styles.planoCancelBtn}
              >
                <Text style={styles.planoCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.8}
                delayPressIn={0}
                onPress={handleAddToPlano}
                style={styles.planoConfirmBtn}
              >
                <Ionicons name="checkmark" size={16} color={colors.white} />
                <Text style={styles.planoConfirmText}>Save to Plan</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Timer Running Back Confirmation Modal */}
      <Modal
        visible={leaveConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setLeaveConfirmVisible(false)}
      >
        <View style={styles.confirmOverlay}>
          <View style={[styles.confirmCard, shadows.popover]}>
            <View style={styles.confirmIconBox}>
              <Ionicons name="timer-outline" size={28} color={colors.warning} />
            </View>
            <Text style={styles.confirmTitle}>Timer Is Still Running</Text>
            <Text style={styles.confirmBody}>
              Your cooking timer is currently active. Going back now will stop and reset the timer. Are you sure you want to leave?
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity
                onPress={() => setLeaveConfirmVisible(false)}
                style={styles.confirmKeepBtn}
              >
                <Text style={styles.confirmKeepText}>Keep Cooking</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setLeaveConfirmVisible(false);
                  performBackNavigation();
                }}
                style={styles.confirmLeaveBtn}
              >
                <Text style={styles.confirmLeaveText}>Leave Anyway</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Cooking Complete Celebration Modal */}
      {cookingCompleteVisible && (
        <View style={styles.celebrationOverlay}>
          <View style={[styles.celebrationCard, shadows.popover]}>
            <View style={styles.celebrationIconBox}>
              <Ionicons name="restaurant" size={38} color={colors.white} />
            </View>
            <Text style={styles.celebrationTitle}>Kainan Na! Delicious Work!</Text>
            <Text style={styles.celebrationSubtitle}>
              You just cooked authentic {recipe.title}! It has been added to your cooking log.
            </Text>

            <View style={styles.celebrationActions}>
              <TouchableOpacity
                onPress={() => {
                  setCookingCompleteVisible(false);
                  router.push('/(tabs)/saved');
                }}
                style={styles.viewHistoryBtn}
              >
                <Ionicons name="time" size={16} color={colors.primary} />
                <Text style={styles.viewHistoryBtnText}>View Cooking Log</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setCookingCompleteVisible(false);
                  setMode('overview');
                  router.push('/(tabs)');
                }}
                style={styles.doneHomeBtn}
              >
                <Text style={styles.doneHomeBtnText}>Back to Home</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderWarm,
    backgroundColor: colors.surface,
  },
  navSideLeft: {
    width: 92,
    alignItems: 'flex-start',
  },
  navSideRight: {
    width: 92,
    alignItems: 'flex-end',
  },
  navBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  navBackText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textCharcoal,
  },
  navCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textCharcoal,
  },
  awakeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accentGreenLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.success,
  },
  awakeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.accentGreenDark,
  },
  awakeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.accentGreenDark,
  },
  navIconBtn: {
    padding: 6,
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.borderWarm,
    marginBottom: 20,
  },
  heroDishPhoto: {
    width: '100%',
    height: 180,
    borderRadius: 14,
    marginBottom: 14,
    backgroundColor: colors.surfaceSoft,
  },
  heroTop: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  heroIconBox: {
    width: 64,
    height: 64,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  heroDishImage: {
    width: '100%',
    height: '100%',
  },
  heroTitles: {
    flex: 1,
  },
  heroCategory: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textCharcoal,
    marginTop: 2,
  },
  heroSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
    marginTop: 4,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  metaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  budgetMeta: {
    backgroundColor: colors.primaryLight,
  },
  budgetMetaText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  timeMeta: {
    backgroundColor: '#EDF2F7',
  },
  timeMetaText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.tagTime,
  },
  skillMeta: {
    backgroundColor: colors.accentGreenLight,
  },
  skillMetaText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.accentGreenDark,
  },
  priceDisclaimer: {
    fontSize: 11,
    color: colors.textMuted,
    fontStyle: 'italic',
    marginBottom: 12,
    lineHeight: 15,
  },
  whyBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.surfaceSoft,
    padding: 12,
    borderRadius: 12,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  whyText: {
    flex: 1,
    fontSize: 13,
    color: colors.textCharcoal,
    lineHeight: 18,
  },
  scalerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  scalerLeft: {
    gap: 2,
  },
  sectionHeading: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textCharcoal,
  },
  scalerSub: {
    fontSize: 12,
    color: colors.textMuted,
  },
  multiplierToggle: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
    borderColor: colors.borderWarm,
  },
  multBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  multBtnActive: {
    backgroundColor: colors.primary,
  },
  multBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textCharcoal,
  },
  multBtnTextActive: {
    color: colors.white,
  },
  scalerControlsCol: {
    alignItems: 'flex-end',
    gap: 6,
  },
  stepperBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.borderWarm,
    padding: 3,
    gap: 6,
  },
  stepperBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: colors.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: {
    minWidth: 24,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  subHintBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accentGreenLight,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.success,
  },
  subHintBannerText: {
    flex: 1,
    fontSize: 12,
    color: colors.accentGreenDark,
    fontWeight: '600',
  },
  activeSwapCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.primaryLight,
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
  activeSwapTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  activeSwapSub: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 1,
  },
  restoreInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surface,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
  restoreInlineText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  ingredientsCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderWarm,
    marginBottom: 20,
    gap: 12,
  },
  ingredientItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  ingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  ingDotOptional: {
    backgroundColor: colors.textMuted,
  },
  ingDotSwapped: {
    backgroundColor: colors.accentGreenDark,
  },
  ingTextCol: {
    flex: 1,
  },
  ingNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  ingName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textCharcoal,
  },
  ingNameSwapped: {
    color: colors.accentGreenDark,
    fontWeight: '700',
  },
  optionalPill: {
    backgroundColor: colors.surfaceSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.borderWarm,
  },
  optionalPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  swappedPill: {
    backgroundColor: colors.accentGreenLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  swappedPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.accentGreenDark,
  },
  ingAmount: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 1,
  },
  originalHint: {
    fontSize: 11,
    color: colors.textSecondary,
    fontStyle: 'italic',
    marginTop: 1,
  },
  subBadgeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  subBadgeBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  overviewActionRow: {
    gap: 10,
  },
  startCookingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.primary,
    borderRadius: 16,
    paddingVertical: 16,
  },
  startCookingBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.white,
  },
  uhOhBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FEE2E2',
    borderRadius: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.mistakeBorder,
  },
  uhOhBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.danger,
  },
  addToPlanoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.accentGreenLight,
    borderRadius: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.successBorder,
  },
  addToPlanoBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.accentGreenDark,
  },
  planoToastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.successSoft,
    borderColor: colors.successBorder,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  planoToastText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.successText,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  planoModalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.borderWarm,
  },
  planoModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  planoModalSub: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
    marginBottom: 14,
  },
  planoPickerLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 8,
    marginTop: 6,
  },
  planoDayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  planoSlotRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 18,
  },
  planoChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.borderWarm,
    alignItems: 'center',
  },
  planoChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  planoChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  planoChipTextActive: {
    color: colors.white,
  },
  planoModalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  planoCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.surfaceSoft,
    alignItems: 'center',
  },
  planoCancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  planoConfirmBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planoConfirmText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
  },
  cookingModeContainer: {
    flex: 1,
  },
  stepProgressContainer: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderWarm,
    gap: 8,
  },
  stepProgressInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stepProgressTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  stepProgressDish: {
    fontSize: 12,
    color: colors.textMuted,
  },
  stepIndicatorBars: {
    flexDirection: 'row',
    gap: 4,
    height: 4,
  },
  stepBar: {
    flex: 1,
    height: '100%',
    backgroundColor: colors.borderWarm,
    borderRadius: 2,
  },
  stepBarDone: {
    backgroundColor: colors.accentGreen,
  },
  stepBarCurrent: {
    backgroundColor: colors.primary,
  },
  activeStepScroll: {
    flex: 1,
  },
  activeStepContent: {
    padding: 20,
    paddingBottom: 30,
  },
  activeStepCard: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.borderWarm,
    gap: 14,
  },
  stepBadgeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  heatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  heatPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  ttsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
  ttsBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primaryDark,
  },
  ttsBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  ttsBtnTextActive: {
    color: colors.white,
  },
  stepInstructionText: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.textCharcoal,
    lineHeight: 25,
  },
  sensoryCueBox: {
    backgroundColor: colors.accentGreenLight,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.success,
    gap: 6,
  },
  sensoryCueHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sensoryCueHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.accentGreenDark,
    letterSpacing: 0.5,
  },
  sensoryCueText: {
    fontSize: 13,
    color: colors.textCharcoal,
    lineHeight: 18,
    fontStyle: 'italic',
  },
  cookingRescueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.mistakeBorder,
  },
  cookingRescueBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.danger,
  },
  cookingBottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.borderWarm,
    gap: 12,
  },
  stepNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.borderWarm,
  },
  stepNavBtnDisabled: {
    opacity: 0.4,
  },
  stepNavBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textCharcoal,
  },
  stepNavBtnTextDisabled: {
    color: colors.textMuted,
  },
  stepNextBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 14,
  },
  stepNextBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.white,
  },
  finishCookingBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.accentGreenDark,
    paddingVertical: 14,
    borderRadius: 14,
  },
  finishCookingBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.white,
  },
  confirmOverlay: {
    flex: 1,
    backgroundColor: 'rgba(25, 20, 15, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 350,
    backgroundColor: colors.surface,
    borderRadius: 22,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderWarm,
    gap: 10,
  },
  confirmIconBox: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.warningSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textCharcoal,
    textAlign: 'center',
  },
  confirmBody: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 8,
  },
  confirmKeepBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  confirmKeepText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.white,
  },
  confirmLeaveBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.borderWarm,
    alignItems: 'center',
  },
  confirmLeaveText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.danger,
  },
  celebrationOverlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(25, 20, 15, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    zIndex: 999,
  },
  celebrationCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.borderWarm,
  },
  celebrationIconBox: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.accentGreenDark,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  celebrationTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: colors.textCharcoal,
    textAlign: 'center',
  },
  celebrationSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  celebrationActions: {
    width: '100%',
    gap: 8,
    marginTop: 8,
  },
  viewHistoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primaryLight,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
  viewHistoryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  doneHomeBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  doneHomeBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
  },
  customActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  customEditBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
  customEditText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  customDeleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.mistakeBg,
    borderWidth: 1,
    borderColor: colors.mistakeBorder,
  },
  customDeleteText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.danger,
  },
});
