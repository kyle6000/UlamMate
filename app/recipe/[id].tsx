import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import { Recipe, RecipeIngredient, RecipeStep } from '../../src/types';
import {
  getRecipeById,
  isRecipeBookmarked,
  toggleBookmark,
  recordCookingLog,
} from '../../src/db';
import { StepTimer } from '../../src/components/StepTimer';
import { SubstituteModal } from '../../src/components/SubstituteModal';
import { TroubleshootModal } from '../../src/components/TroubleshootModal';
import { Colors, Shadows } from '../../src/constants/theme';

export default function RecipeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(true);
  const [bookmarked, setBookmarked] = useState(false);

  // Modes: 'overview' | 'cooking'
  const [mode, setMode] = useState<'overview' | 'cooking'>('overview');
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  // Scaler: 1 or 2
  const [servingMultiplier, setServingMultiplier] = useState<1 | 2>(1);

  // Prepped ingredients checklist
  const [preppedIngredientIds, setPreppedIngredientIds] = useState<string[]>([]);

  // Modals
  const [selectedSubIngredient, setSelectedSubIngredient] = useState<RecipeIngredient | null>(null);
  const [troubleshootVisible, setTroubleshootVisible] = useState(false);
  const [cookingCompleteVisible, setCookingCompleteVisible] = useState(false);

  // Keep screen awake while in Step-by-Step cooking mode
  useKeepAwake();

  useEffect(() => {
    async function load() {
      if (!id) return;
      const found = await getRecipeById(id);
      if (found) {
        setRecipe(found);
        const bm = await isRecipeBookmarked(found.id);
        setBookmarked(bm);
      }
      setLoading(false);
    }
    load();
  }, [id]);

  if (loading || !recipe) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <Ionicons name="restaurant-outline" size={48} color={Colors.primary} />
        <Text style={styles.loadingText}>Loading recipe...</Text>
      </SafeAreaView>
    );
  }

  const handleToggleBookmark = async () => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch (e) {
        // ignore
      }
    }
    const next = await toggleBookmark(recipe.id);
    setBookmarked(next);
  };

  const handleTogglePrepped = (ingId: string) => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.selectionAsync();
      } catch (e) {
        // ignore
      }
    }
    setPreppedIngredientIds((prev) =>
      prev.includes(ingId) ? prev.filter((i) => i !== ingId) : [...prev, ingId]
    );
  };

  const handleStartCooking = () => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch (e) {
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
      } catch (e) {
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
      } catch (e) {
        // ignore
      }
    }
    if (currentStepIndex > 0) {
      setCurrentStepIndex(currentStepIndex - 1);
    }
  };

  const handleFinishCooking = async () => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch (e) {
        // ignore
      }
    }
    await recordCookingLog(recipe.id, recipe.title);
    setCookingCompleteVisible(true);
  };

  // Helper to scale amounts for 1x vs 2x
  const scaleAmount = (amountStr: string, multiplier: number) => {
    if (multiplier === 1) return amountStr;
    // Replace numbers with 2x
    return amountStr.replace(/(\d+(\.\d+)?)/g, (match) => {
      const num = parseFloat(match);
      return (num * multiplier).toString();
    });
  };

  const currentStep = recipe.steps[currentStepIndex];

  const getHeatBadgeProps = (heat: string) => {
    switch (heat) {
      case 'High':
        return { bg: '#FEE2E2', text: '#991B1B', label: 'High Flame' };
      case 'Medium-High':
        return { bg: '#FFEDD5', text: '#9A3412', label: 'Medium-High' };
      case 'Medium':
        return { bg: '#FEF3C7', text: '#92400E', label: 'Medium Flame' };
      case 'Medium-Low':
      case 'Low':
        return { bg: '#E0F2FE', text: '#075985', label: 'Low Simmer' };
      default:
        return { bg: '#F3F4F6', text: '#374151', label: 'Heat Off' };
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Top Navigation Bar */}
      <View style={styles.navBar}>
        <TouchableOpacity
          onPress={() => (mode === 'cooking' ? setMode('overview') : router.back())}
          style={styles.navBackBtn}
        >
          <Ionicons
            name={mode === 'cooking' ? 'chevron-back' : 'arrow-back'}
            size={22}
            color={Colors.textCharcoal}
          />
          <Text style={styles.navBackText}>
            {mode === 'cooking' ? 'Overview' : 'Back'}
          </Text>
        </TouchableOpacity>

        <View style={styles.navCenter}>
          {mode === 'cooking' ? (
            <View style={styles.awakeBadge}>
              <View style={styles.awakeDot} />
              <Text style={styles.awakeText}>Screen Awake ON</Text>
            </View>
          ) : (
            <Text style={styles.navTitle} numberOfLines={1}>
              {recipe.title}
            </Text>
          )}
        </View>

        <View style={styles.navRight}>
          <TouchableOpacity
            onPress={handleToggleBookmark}
            style={styles.navIconBtn}
          >
            <Ionicons
              name={bookmarked ? 'bookmark' : 'bookmark-outline'}
              size={22}
              color={bookmarked ? Colors.primary : Colors.textCharcoal}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* OVERVIEW MODE */}
      {mode === 'overview' ? (
        <ScrollView
          style={styles.scrollContainer}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero Recipe Card */}
          <View style={[styles.heroCard, Shadows.card]}>
            <View style={styles.heroTop}>
              <View
                style={[
                  styles.heroIconBox,
                  { backgroundColor: recipe.accentColor + '20' },
                ]}
              >
                <Ionicons
                  name={(recipe.iconName as any) || 'restaurant-outline'}
                  size={36}
                  color={recipe.accentColor || Colors.primary}
                />
              </View>
              <View style={styles.heroTitles}>
                <Text style={styles.heroCategory}>{recipe.category}</Text>
                <Text style={styles.heroTitle}>{recipe.title}</Text>
                <Text style={styles.heroSubtitle}>{recipe.subtitle}</Text>
              </View>
            </View>

            {/* Badges row */}
            <View style={styles.badgesRow}>
              <View style={[styles.metaBadge, styles.budgetMeta]}>
                <Ionicons name="pricetag-outline" size={14} color={Colors.primaryDark} />
                <Text style={styles.budgetMetaText}>
                  ~₱{recipe.estimatedCostPhp * servingMultiplier}
                </Text>
              </View>

              <View style={[styles.metaBadge, styles.timeMeta]}>
                <Ionicons name="time-outline" size={14} color={Colors.tagTime} />
                <Text style={styles.timeMetaText}>
                  {recipe.totalTimeMins} mins total ({recipe.prepTimeMins}m prep / {recipe.cookTimeMins}m cook)
                </Text>
              </View>

              <View style={[styles.metaBadge, styles.skillMeta]}>
                <Ionicons name="trophy-outline" size={14} color={Colors.accentGreenDark} />
                <Text style={styles.skillMetaText}>{recipe.skillLevel}</Text>
              </View>
            </View>

            {/* Why It Fits Callout */}
            <View style={styles.whyBox}>
              <Ionicons name="heart" size={16} color={Colors.primary} />
              <Text style={styles.whyText}>{recipe.whyItFits}</Text>
            </View>
          </View>

          {/* Serving Scaler Header */}
          <View style={styles.scalerRow}>
            <View style={styles.scalerLeft}>
              <Text style={styles.sectionHeading}>Ingredients Checklist</Text>
              <Text style={styles.scalerSub}>
                {recipe.servings * servingMultiplier} servings
              </Text>
            </View>

            {/* 1x / 2x Toggle */}
            <View style={styles.multiplierToggle}>
              <TouchableOpacity
                onPress={() => setServingMultiplier(1)}
                style={[
                  styles.multBtn,
                  servingMultiplier === 1 && styles.multBtnActive,
                ]}
              >
                <Text
                  style={[
                    styles.multBtnText,
                    servingMultiplier === 1 && styles.multBtnTextActive,
                  ]}
                >
                  1x
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setServingMultiplier(2)}
                style={[
                  styles.multBtn,
                  servingMultiplier === 2 && styles.multBtnActive,
                ]}
              >
                <Text
                  style={[
                    styles.multBtnText,
                    servingMultiplier === 2 && styles.multBtnTextActive,
                  ]}
                >
                  2x Double
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Substitutes hint banner */}
          <View style={styles.subHintBanner}>
            <Ionicons name="swap-horizontal" size={16} color={Colors.accentGreenDark} />
            <Text style={styles.subHintBannerText}>
              Missing something? Tap any ingredient below for household substitutes!
            </Text>
          </View>

          {/* Ingredients list with checkmarks */}
          <View style={[styles.ingredientsCard, Shadows.card]}>
            {recipe.ingredients.map((ing) => {
              const isPrepped = preppedIngredientIds.includes(ing.id);
              return (
                <View key={ing.id} style={styles.ingredientItemRow}>
                  {/* Checkbox */}
                  <TouchableOpacity
                    onPress={() => handleTogglePrepped(ing.id)}
                    style={[
                      styles.checkbox,
                      isPrepped && styles.checkboxChecked,
                    ]}
                  >
                    {isPrepped && (
                      <Ionicons name="checkmark" size={15} color={Colors.white} />
                    )}
                  </TouchableOpacity>

                  {/* Name and Amount */}
                  <TouchableOpacity
                    style={styles.ingTextCol}
                    onPress={() => handleTogglePrepped(ing.id)}
                  >
                    <Text
                      style={[
                        styles.ingName,
                        isPrepped && styles.ingNameChecked,
                      ]}
                    >
                      {ing.name}
                    </Text>
                    <Text style={styles.ingAmount}>
                      {scaleAmount(ing.amount, servingMultiplier)}
                    </Text>
                  </TouchableOpacity>

                  {/* Substitute button */}
                  {ing.substitutes.length > 0 && (
                    <TouchableOpacity
                      onPress={() => setSelectedSubIngredient(ing)}
                      style={styles.subBadgeBtn}
                    >
                      <Ionicons name="swap-horizontal" size={13} color={Colors.primary} />
                      <Text style={styles.subBadgeBtnText}>Substitutes</Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}
          </View>

          {/* Action Row */}
          <View style={styles.overviewActionRow}>
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={handleStartCooking}
              style={styles.startCookingBtn}
            >
              <Ionicons name="play" size={20} color={Colors.white} />
              <Text style={styles.startCookingBtnText}>
                Start Cooking Step-by-Step
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setTroubleshootVisible(true)}
              style={styles.uhOhBtn}
            >
              <Ionicons name="medkit-outline" size={18} color="#DC2626" />
              <Text style={styles.uhOhBtnText}>Uh-Oh, Fix My Dish</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      ) : (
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
            <View style={[styles.activeStepCard, Shadows.card]}>
              {/* Heat level badge */}
              <View style={styles.stepBadgeHeader}>
                {currentStep.heatLevel && (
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
                )}
              </View>

              {/* Instruction */}
              <Text style={styles.stepInstructionText}>
                {currentStep.instruction}
              </Text>

              {/* Sensory Cue Box ("What to look/listen/smell for") */}
              {currentStep.sensoryCue ? (
                <View style={styles.sensoryCueBox}>
                  <View style={styles.sensoryCueHeader}>
                    <Ionicons name="eye" size={16} color={Colors.accentGreenDark} />
                    <Text style={styles.sensoryCueHeading}>
                      WHAT TO LOOK, SMELL & HEAR FOR
                    </Text>
                  </View>
                  <Text style={styles.sensoryCueText}>
                    {currentStep.sensoryCue}
                  </Text>
                </View>
              ) : null}

              {/* Step Countdown Timer if timerSeconds > 0 */}
              {currentStep.timerSeconds > 0 && (
                <StepTimer
                  initialSeconds={currentStep.timerSeconds}
                  stepNumber={currentStep.stepNumber}
                  onTimerComplete={(step) => {
                    // Trigger haptic alert
                    if (Platform.OS !== 'web') {
                      try {
                        Haptics.notificationAsync(
                          Haptics.NotificationFeedbackType.Success
                        );
                      } catch (e) {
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
              <Ionicons name="medkit-outline" size={16} color="#DC2626" />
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
                  currentStepIndex === 0 ? Colors.textMuted : Colors.textCharcoal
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
                <Ionicons name="arrow-forward" size={18} color={Colors.white} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={handleFinishCooking}
                style={styles.finishCookingBtn}
              >
                <Ionicons name="checkmark-done" size={20} color={Colors.white} />
                <Text style={styles.finishCookingBtnText}>
                  Finish & Log Ulam!
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* Substitute Modal */}
      <SubstituteModal
        visible={!!selectedSubIngredient}
        ingredient={selectedSubIngredient}
        onClose={() => setSelectedSubIngredient(null)}
      />

      {/* Troubleshoot Bottom Sheet / Modal */}
      <TroubleshootModal
        visible={troubleshootVisible}
        recipeTitle={recipe.title}
        troubleshooting={recipe.troubleshooting}
        onClose={() => setTroubleshootVisible(false)}
      />

      {/* Cooking Complete Celebration Modal */}
      {cookingCompleteVisible && (
        <View style={styles.celebrationOverlay}>
          <View style={[styles.celebrationCard, Shadows.popover]}>
            <View style={styles.celebrationIconBox}>
              <Ionicons name="restaurant" size={38} color={Colors.white} />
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
                <Ionicons name="time" size={16} color={Colors.primary} />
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

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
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
    color: Colors.textSecondary,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderWarm,
    backgroundColor: Colors.surface,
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
    color: Colors.textCharcoal,
  },
  navCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  navTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textCharcoal,
  },
  awakeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.accentGreenLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C3E0C9',
  },
  awakeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.accentGreenDark,
  },
  awakeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.accentGreenDark,
  },
  navRight: {
    flexDirection: 'row',
    alignItems: 'center',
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
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
    marginBottom: 20,
  },
  heroTop: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  heroIconBox: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitles: {
    flex: 1,
  },
  heroCategory: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.textCharcoal,
    marginTop: 2,
  },
  heroSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginTop: 4,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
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
    backgroundColor: Colors.primaryLight,
  },
  budgetMetaText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  timeMeta: {
    backgroundColor: '#EDF2F7',
  },
  timeMetaText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.tagTime,
  },
  skillMeta: {
    backgroundColor: Colors.accentGreenLight,
  },
  skillMetaText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.accentGreenDark,
  },
  whyBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: Colors.surfaceSoft,
    padding: 12,
    borderRadius: 12,
    borderLeftWidth: 3,
    borderLeftColor: Colors.primary,
  },
  whyText: {
    flex: 1,
    fontSize: 13,
    color: Colors.textCharcoal,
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
    color: Colors.textCharcoal,
  },
  scalerSub: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  multiplierToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
  },
  multBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  multBtnActive: {
    backgroundColor: Colors.primary,
  },
  multBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textCharcoal,
  },
  multBtnTextActive: {
    color: Colors.white,
  },
  subHintBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.accentGreenLight,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#C3E0C9',
  },
  subHintBannerText: {
    flex: 1,
    fontSize: 12,
    color: Colors.accentGreenDark,
    fontWeight: '600',
  },
  ingredientsCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
    marginBottom: 20,
    gap: 12,
  },
  ingredientItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.borderWarm,
    backgroundColor: Colors.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primaryDark,
  },
  ingTextCol: {
    flex: 1,
  },
  ingName: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textCharcoal,
  },
  ingNameChecked: {
    textDecorationLine: 'line-through',
    color: Colors.textMuted,
  },
  ingAmount: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 1,
  },
  subBadgeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  subBadgeBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  overviewActionRow: {
    gap: 10,
  },
  startCookingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: Colors.primary,
    borderRadius: 16,
    paddingVertical: 16,
  },
  startCookingBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.white,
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
    borderColor: '#FECACA',
  },
  uhOhBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#DC2626',
  },
  cookingModeContainer: {
    flex: 1,
  },
  stepProgressContainer: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderWarm,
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
    color: Colors.primaryDark,
  },
  stepProgressDish: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  stepIndicatorBars: {
    flexDirection: 'row',
    gap: 4,
    height: 4,
  },
  stepBar: {
    flex: 1,
    height: '100%',
    backgroundColor: Colors.borderWarm,
    borderRadius: 2,
  },
  stepBarDone: {
    backgroundColor: Colors.accentGreen,
  },
  stepBarCurrent: {
    backgroundColor: Colors.primary,
  },
  activeStepScroll: {
    flex: 1,
  },
  activeStepContent: {
    padding: 20,
    paddingBottom: 30,
  },
  activeStepCard: {
    backgroundColor: Colors.surface,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
    gap: 14,
  },
  stepBadgeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  stepInstructionText: {
    fontSize: 17,
    fontWeight: '600',
    color: Colors.textCharcoal,
    lineHeight: 25,
  },
  sensoryCueBox: {
    backgroundColor: Colors.accentGreenLight,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#C3E0C9',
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
    color: Colors.accentGreenDark,
    letterSpacing: 0.5,
  },
  sensoryCueText: {
    fontSize: 13,
    color: Colors.textCharcoal,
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
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  cookingRescueBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#DC2626',
  },
  cookingBottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.borderWarm,
    gap: 12,
  },
  stepNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: Colors.surfaceSoft,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
  },
  stepNavBtnDisabled: {
    opacity: 0.4,
  },
  stepNavBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textCharcoal,
  },
  stepNavBtnTextDisabled: {
    color: Colors.textMuted,
  },
  stepNextBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 14,
    borderRadius: 14,
  },
  stepNextBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.white,
  },
  finishCookingBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.accentGreenDark,
    paddingVertical: 14,
    borderRadius: 14,
  },
  finishCookingBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.white,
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
    backgroundColor: Colors.surface,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
  },
  celebrationIconBox: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.accentGreenDark,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  celebrationTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: Colors.textCharcoal,
    textAlign: 'center',
  },
  celebrationSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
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
    backgroundColor: Colors.primaryLight,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.primarySoftBorder,
  },
  viewHistoryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  doneHomeBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  doneHomeBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
  },
});
