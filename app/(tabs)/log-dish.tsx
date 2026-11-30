import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import {
  addCustomIngredientsToPantry,
  deleteCustomRecipe,
  getAllRecipes,
  getCustomRecipes,
  recordCookingLog,
  saveCustomRecipe,
} from '../../src/db';
import {
  BudgetTier,
  Recipe,
  RecipeStep,
  RecipeTroubleshooting,
  SkillLevel,
  TimeBucket,
} from '../../src/types';
import {
  buildEmergencyRescues,
  fetchOnlineRecipeSteps,
} from '../../src/utils/recipeLookup';
import { Colors, Shadows } from '../../src/constants/theme';
import { useResponsive } from '../../src/hooks/useResponsive';

function deriveBudgetTier(cost: number): BudgetTier {
  if (cost < 150) return '₱';
  if (cost <= 300) return '₱₱';
  return '₱₱₱';
}

function isValidImageAsset(asset: ImagePicker.ImagePickerAsset): boolean {
  if (asset.mimeType) {
    return asset.mimeType.toLowerCase().startsWith('image/');
  }
  const uri = (asset.uri || '').toLowerCase();
  if (uri.startsWith('data:image/')) return true;
  if (uri.startsWith('blob:')) return true;
  return /\.(jpg|jpeg|png|webp|gif|heic|heif|bmp)(\?.*)?$/.test(uri);
}

const SKILL_OPTIONS: SkillLevel[] = ['Zero Experience', 'Beginner', 'Confident'];

export default function LogDishScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ editId?: string }>();
  const insets = useSafeAreaInsets();
  const { horizontalPadding } = useResponsive();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [dishName, setDishName] = useState('');
  const [imageUri, setImageUri] = useState<string | undefined>(undefined);
  const [ingredientInput, setIngredientInput] = useState('');
  const [ingredients, setIngredients] = useState<string[]>([]);
  const [budgetInput, setBudgetInput] = useState('200');
  const [skillLevel, setSkillLevel] = useState<SkillLevel>('Beginner');
  const [cookTimeInput, setCookTimeInput] = useState('30');
  const [notes, setNotes] = useState('');

  const [steps, setSteps] = useState<RecipeStep[]>([]);
  const [troubleshooting, setTroubleshooting] = useState<RecipeTroubleshooting[]>([]);
  const [stepSourceLabel, setStepSourceLabel] = useState<string | null>(null);
  const [fetchingSteps, setFetchingSteps] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<{
    id: string;
    title: string;
    updated?: boolean;
  } | null>(null);

  const [customDishes, setCustomDishes] = useState<Recipe[]>([]);

  const loadCustomDishes = useCallback(async () => {
    const list = await getCustomRecipes();
    setCustomDishes(list);
    return list;
  }, []);

  const startEditingDish = useCallback((dish: Recipe) => {
    setEditingId(dish.id);
    setDishName(dish.title);
    setImageUri(dish.imageUri);
    setIngredients(dish.ingredients.map((i) => i.name));
    setIngredientInput('');
    setBudgetInput(String(dish.estimatedCostPhp || 200));
    setSkillLevel(dish.skillLevel);
    setCookTimeInput(String(dish.totalTimeMins || 30));
    setNotes(dish.subtitle || '');
    setSteps(dish.steps || []);
    setTroubleshooting(dish.troubleshooting || []);
    setStepSourceLabel('Saved Dish');
    setFormError(null);
    setSavedBanner(null);
  }, []);

  const resetForm = useCallback(() => {
    setEditingId(null);
    setDishName('');
    setImageUri(undefined);
    setIngredientInput('');
    setIngredients([]);
    setBudgetInput('200');
    setCookTimeInput('30');
    setNotes('');
    setSteps([]);
    setTroubleshooting([]);
    setStepSourceLabel(null);
    setFormError(null);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadCustomDishes().then((list) => {
        if (params.editId) {
          const target = list.find((d) => d.id === params.editId);
          if (target) {
            startEditingDish(target);
          }
        }
      });
    }, [loadCustomDishes, params.editId, startEditingDish])
  );

  const handlePickImage = async () => {
    setFormError(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.75,
      });

      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        if (!isValidImageAsset(asset)) {
          const msg = 'Only image files (JPG, PNG, WEBP, GIF, HEIC) are allowed.';
          setFormError(msg);
          if (Platform.OS !== 'web') {
            Alert.alert('Invalid File', msg);
          }
          return;
        }
        setImageUri(asset.uri);
      }
    } catch {
      if (Platform.OS !== 'web') {
        Alert.alert('Photo Error', 'Could not open your photo library. Please check permissions.');
      }
    }
  };

  const handleAddIngredient = () => {
    const parts = ingredientInput
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    if (parts.length === 0) return;

    setIngredients((prev) => {
      const existingLower = new Set(prev.map((p) => p.toLowerCase()));
      const additions = parts.filter((p) => !existingLower.has(p.toLowerCase()));
      return [...prev, ...additions];
    });
    setIngredientInput('');
  };

  const handleRemoveIngredient = (name: string) => {
    setIngredients((prev) => prev.filter((item) => item !== name));
  };

  const handleFetchOnlineSteps = async (
    overrideIngredients?: string[]
  ): Promise<{
    steps: RecipeStep[];
    troubleshooting: RecipeTroubleshooting[];
    existsOnline: boolean;
    sourceLabel: string;
  }> => {
    const trimmed = dishName.trim();
    if (!trimmed) {
      const msg = 'Enter a dish name first so we can look up the steps.';
      setFormError(msg);
      if (Platform.OS !== 'web') {
        Alert.alert('Dish Name Needed', msg);
      }
      return { steps: [], troubleshooting: [], existsOnline: false, sourceLabel: '' };
    }

    setFormError(null);
    setFetchingSteps(true);
    try {
      const activeIngs = overrideIngredients ?? ingredients;
      const res = await fetchOnlineRecipeSteps(trimmed, activeIngs);

      // Check if it matches an existing built-in dish if online lookup found nothing
      let exists = res.existsOnline;
      if (!exists) {
        const all = await getAllRecipes();
        const lower = trimmed.toLowerCase();
        exists = all.some((r) => r.title.toLowerCase().includes(lower));
      }

      if (!exists) {
        const msg = `Dish not found: "${trimmed}" doesn't appear to exist. Please check the spelling or enter a real dish name.`;
        setFormError(msg);
        setSteps([]);
        setTroubleshooting([]);
        setStepSourceLabel(null);
        return {
          steps: [],
          troubleshooting: [],
          existsOnline: false,
          sourceLabel: res.sourceLabel,
        };
      }

      setSteps(res.steps);
      setTroubleshooting(res.troubleshooting);
      setStepSourceLabel(res.sourceLabel);
      return {
        steps: res.steps,
        troubleshooting: res.troubleshooting,
        existsOnline: true,
        sourceLabel: res.sourceLabel,
      };
    } finally {
      setFetchingSteps(false);
    }
  };

  const handleSaveDish = async () => {
    const trimmedName = dishName.trim();
    if (!trimmedName) {
      const msg = 'Please enter the name of the dish you cooked.';
      setFormError(msg);
      if (Platform.OS !== 'web') {
        Alert.alert('Missing Dish Name', msg);
      }
      return;
    }

    const parsedBudget = parseFloat(budgetInput.replace(/[^0-9.]/g, ''));
    if (Number.isNaN(parsedBudget) || parsedBudget <= 0) {
      const msg = 'Please enter a valid numeric estimated budget in ₱ (e.g. 150).';
      setFormError(msg);
      if (Platform.OS !== 'web') {
        Alert.alert('Invalid Budget', msg);
      }
      return;
    }

    setFormError(null);

    // Include any un-submitted text in ingredientInput
    const pendingParts = ingredientInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const finalIngredients = Array.from(new Set([...ingredients, ...pendingParts]));

    setSaving(true);
    try {
      // Check duplicate dish name when adding a new dish
      if (!editingId) {
        const allRecipes = await getAllRecipes();
        const duplicate = allRecipes.find(
          (r) => r.title.trim().toLowerCase() === trimmedName.toLowerCase()
        );
        if (duplicate) {
          const msg = `"${trimmedName}" already exists in Decide. ${
            duplicate.isCustom
              ? 'You can edit it from Your Logged Dishes below.'
              : 'Try a different variation name.'
          }`;
          setFormError(msg);
          if (Platform.OS !== 'web') {
            Alert.alert('Dish Already Exists', msg);
          }
          return;
        }
      }

      // Always verify dish exists & get ingredient-aware steps + Fix My Dish rescues
      let finalSteps = steps;
      let finalTroubleshooting = troubleshooting;
      let activeSourceLabel = stepSourceLabel;

      if (finalSteps.length === 0 || !editingId) {
        const lookup = await handleFetchOnlineSteps(finalIngredients);
        if (!lookup.existsOnline) {
          if (Platform.OS !== 'web') {
            Alert.alert(
              'Dish Not Found',
              `"${trimmedName}" doesn't appear to exist. Please enter a real dish name.`
            );
          }
          return;
        }
        finalSteps = lookup.steps;
        finalTroubleshooting = lookup.troubleshooting;
        activeSourceLabel = lookup.sourceLabel;
      } else if (finalTroubleshooting.length === 0) {
        finalTroubleshooting = buildEmergencyRescues(trimmedName, finalIngredients);
      }

      const mins = Math.max(5, parseInt(cookTimeInput, 10) || 30);
      const timeBucket: TimeBucket =
        mins <= 20 ? '15 mins' : mins <= 35 ? '30 mins' : '45+ mins';
      const estimatedCostPhp = Math.round(parsedBudget);
      const budgetTier = deriveBudgetTier(estimatedCostPhp);

      const slug = trimmedName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const recipeId = editingId || `custom-${slug || 'dish'}-${Date.now().toString(36)}`;

      const updatedRecipe: Recipe = {
        id: recipeId,
        title: trimmedName,
        subtitle: notes.trim() || `Home-cooked ${trimmedName} logged by you`,
        category: 'My Kusina',
        budgetTier,
        estimatedCostPhp,
        prepTimeMins: Math.max(5, Math.round(mins * 0.3)),
        cookTimeMins: Math.max(5, Math.round(mins * 0.7)),
        totalTimeMins: mins,
        timeBucket,
        skillLevel,
        servings: 3,
        accentColor: Colors.primary,
        iconName: 'restaurant-outline',
        imageUri,
        isCustom: true,
        whyItFits:
          notes.trim() ||
          `Added to Decide & Pantry from your Kusina cooking log (${activeSourceLabel ?? 'Step-by-step guide'}).`,
        ingredients: finalIngredients.map((name, idx) => ({
          id: `custom_ing_${idx}_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
          name,
          amount: 'As needed',
          isPantryStaple: false,
          substitutes: [],
        })),
        steps: finalSteps,
        troubleshooting: finalTroubleshooting,
      };

      await saveCustomRecipe(updatedRecipe);
      await addCustomIngredientsToPantry(finalIngredients);
      if (!editingId) {
        await recordCookingLog(updatedRecipe.id, updatedRecipe.title);
      }

      if (Platform.OS !== 'web') {
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch {
          // ignore
        }
      }

      const wasEditing = Boolean(editingId);
      setSavedBanner({
        id: updatedRecipe.id,
        title: updatedRecipe.title,
        updated: wasEditing,
      });
      resetForm();
      await loadCustomDishes();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDish = (dish: Recipe) => {
    const performDelete = async () => {
      await deleteCustomRecipe(dish.id);
      if (editingId === dish.id) {
        resetForm();
      }
      if (savedBanner?.id === dish.id) {
        setSavedBanner(null);
      }
      await loadCustomDishes();
    };

    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(`Delete "${dish.title}" from Decide?`)) {
        performDelete();
      }
      return;
    }

    Alert.alert(
      'Delete Dish',
      `Remove "${dish.title}" from Decide and Your Logged Dishes?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: performDelete },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={styles.container}
          contentContainerStyle={[
            styles.contentContainer,
            { paddingBottom: insets.bottom + 88, paddingHorizontal: horizontalPadding },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>
              {editingId ? 'Edit Your Ulam' : 'Add & Log Ulam'}
            </Text>
            <Text style={styles.headerSubtitle}>
              {editingId
                ? 'Update your dish details, ingredients, or budget in Decide & Pantry.'
                : 'Log your own dish & ingredients. It automatically adds to Decide, Pantry, and your Kusina activity graph.'}
            </Text>
          </View>

          {formError && (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color="#B91C1C" />
              <Text style={styles.errorBannerText}>{formError}</Text>
            </View>
          )}

          {savedBanner && (
            <View style={[styles.successBanner, Shadows.card]}>
              <View style={styles.successTopRow}>
                <Ionicons name="checkmark-circle" size={20} color={Colors.accentGreenDark} />
                <Text style={styles.successTitle}>
                  “{savedBanner.title}” {savedBanner.updated ? 'updated in' : 'added to'} Decide & Pantry!
                </Text>
              </View>
              <View style={styles.successActions}>
                <TouchableOpacity
                  onPress={() => router.push(`/recipe/${savedBanner.id}`)}
                  style={styles.successActionBtn}
                >
                  <Text style={styles.successActionText}>View Recipe Steps</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => router.push('/(tabs)/decide')}
                  style={[styles.successActionBtn, styles.successActionBtnOutline]}
                >
                  <Text style={styles.successActionTextOutline}>Open Decide</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Form Card */}
          <View style={[styles.formCard, Shadows.card]}>
            {/* Photo Picker */}
            <Text style={styles.fieldLabel}>DISH PHOTO (OPTIONAL)</Text>
            {imageUri ? (
              <View style={styles.imagePreviewWrap}>
                <Image source={{ uri: imageUri }} style={styles.imagePreview} resizeMode="cover" />
                <View style={styles.imageOverlayActions}>
                  <TouchableOpacity onPress={handlePickImage} style={styles.imageActionChip}>
                    <Ionicons name="camera-outline" size={14} color={Colors.white} />
                    <Text style={styles.imageActionText}>Change</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setImageUri(undefined)}
                    style={[styles.imageActionChip, { backgroundColor: 'rgba(220,38,38,0.88)' }]}
                  >
                    <Ionicons name="trash-outline" size={14} color={Colors.white} />
                    <Text style={styles.imageActionText}>Remove</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity
                onPress={handlePickImage}
                activeOpacity={0.85}
                style={styles.imagePickerBtn}
              >
                <Ionicons name="image-outline" size={24} color={Colors.primary} />
                <Text style={styles.imagePickerTitle}>Insert Dish Photo</Text>
                <Text style={styles.imagePickerSub}>Pick from gallery to display in Decide</Text>
              </TouchableOpacity>
            )}

            {/* Dish Name */}
            <Text style={styles.fieldLabel}>DISH NAME *</Text>
            <TextInput
              value={dishName}
              onChangeText={setDishName}
              placeholder="e.g., Bicol Express, Kare-Kare, Carbonara"
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
              returnKeyType="next"
            />

            {/* Ingredients */}
            <Text style={styles.fieldLabel}>INGREDIENTS (ADDED TO PANTRY)</Text>
            <View style={styles.ingInputRow}>
              <TextInput
                value={ingredientInput}
                onChangeText={setIngredientInput}
                placeholder="e.g., Pork belly, Gata, Chili"
                placeholderTextColor={Colors.textMuted}
                style={[styles.input, { flex: 1 }]}
                onSubmitEditing={handleAddIngredient}
                returnKeyType="done"
              />
              <TouchableOpacity onPress={handleAddIngredient} style={styles.addIngBtn}>
                <Ionicons name="add" size={20} color={Colors.white} />
              </TouchableOpacity>
            </View>

            {ingredients.length > 0 && (
              <View style={styles.ingChipWrap}>
                {ingredients.map((item) => (
                  <View key={item} style={styles.ingChip}>
                    <Text style={styles.ingChipText}>{item}</Text>
                    <TouchableOpacity onPress={() => handleRemoveIngredient(item)}>
                      <Ionicons name="close-circle" size={16} color={Colors.primary} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}

            {/* Budget & Time */}
            <View style={styles.twoColRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>COOK TIME (MINS)</Text>
                <TextInput
                  value={cookTimeInput}
                  onChangeText={setCookTimeInput}
                  keyboardType="numeric"
                  placeholder="30"
                  placeholderTextColor={Colors.textMuted}
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1.4 }}>
                <Text style={styles.fieldLabel}>EST. BUDGET (₱)</Text>
                <View style={styles.budgetInputWrap}>
                  <Text style={styles.budgetPrefix}>₱</Text>
                  <TextInput
                    value={budgetInput}
                    onChangeText={(txt) => setBudgetInput(txt.replace(/[^0-9.]/g, ''))}
                    keyboardType="numeric"
                    placeholder="200"
                    placeholderTextColor={Colors.textMuted}
                    style={styles.budgetTextInput}
                  />
                  <View style={styles.budgetTierBadge}>
                    <Text style={styles.budgetTierBadgeText}>
                      {deriveBudgetTier(parseFloat(budgetInput) || 0)}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Skill Level */}
            <Text style={styles.fieldLabel}>SKILL LEVEL</Text>
            <View style={styles.pillRow}>
              {SKILL_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt}
                  onPress={() => setSkillLevel(opt)}
                  style={[styles.smallPill, skillLevel === opt && styles.smallPillActive]}
                >
                  <Text
                    style={[
                      styles.smallPillText,
                      skillLevel === opt && styles.smallPillTextActive,
                    ]}
                  >
                    {opt}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Notes */}
            <Text style={styles.fieldLabel}>SHORT DESCRIPTION / NOTES</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Creamy, spicy, family favorite..."
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
            />

            {/* Online Step-by-Step Lookup */}
            <View style={styles.stepsHeaderRow}>
              <Text style={styles.fieldLabel}>STEP-BY-STEP PROCESS</Text>
              <TouchableOpacity
                onPress={() => handleFetchOnlineSteps()}
                disabled={fetchingSteps}
                style={styles.fetchStepsBtn}
              >
                {fetchingSteps ? (
                  <ActivityIndicator size="small" color={Colors.primary} />
                ) : (
                  <Ionicons name="globe-outline" size={14} color={Colors.primary} />
                )}
                <Text style={styles.fetchStepsBtnText}>
                  {fetchingSteps ? 'Looking up...' : 'Fetch Steps Online'}
                </Text>
              </TouchableOpacity>
            </View>

            {steps.length > 0 ? (
              <View style={styles.stepsPreviewBox}>
                {stepSourceLabel && (
                  <Text style={styles.stepSourceBadge}>Source: {stepSourceLabel}</Text>
                )}
                {steps.map((st) => (
                  <View key={st.stepNumber} style={styles.stepPreviewItem}>
                    <Text style={styles.stepNumBadge}>{st.stepNumber}</Text>
                    <Text style={styles.stepPreviewText}>{st.instruction}</Text>
                  </View>
                ))}
                {troubleshooting.length > 0 && (
                  <View style={styles.rescuePreviewBox}>
                    <Text style={styles.rescuePreviewTitle}>
                      Fix My Dish · Instant Emergency Rescues ({troubleshooting.length})
                    </Text>
                    {troubleshooting.slice(0, 2).map((t, i) => (
                      <Text key={i} style={styles.rescuePreviewItem}>
                        • {t.issue}: {t.fix}
                      </Text>
                    ))}
                  </View>
                )}
              </View>
            ) : (
              <Text style={styles.stepsHint}>
                Tap “Fetch Steps Online” or save directly — UlamMate will verify the dish online and generate step-by-step instructions & Fix My Dish rescues using your ingredients.
              </Text>
            )}

            {/* Save CTA */}
            <TouchableOpacity
              onPress={handleSaveDish}
              disabled={saving}
              activeOpacity={0.88}
              style={[styles.saveBtn, saving && { opacity: 0.7 }]}
            >
              {saving ? (
                <ActivityIndicator size="small" color={Colors.white} />
              ) : (
                <Ionicons name="checkmark-circle-outline" size={19} color={Colors.white} />
              )}
              <Text style={styles.saveBtnText}>
                {saving
                  ? 'Verifying & Saving...'
                  : editingId
                  ? 'Update Dish in Decide + Pantry'
                  : 'Save & Add to Decide + Pantry'}
              </Text>
            </TouchableOpacity>

            {editingId && (
              <TouchableOpacity
                onPress={resetForm}
                style={styles.cancelEditBtn}
                activeOpacity={0.8}
              >
                <Text style={styles.cancelEditText}>Cancel Editing</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Recently Logged Custom Dishes */}
          {customDishes.length > 0 && (
            <View style={styles.customListSection}>
              <Text style={styles.sectionTitle}>
                Your Logged Dishes ({customDishes.length})
              </Text>
              {customDishes.map((dish) => (
                <View key={dish.id} style={[styles.customDishCard, Shadows.card]}>
                  <TouchableOpacity
                    onPress={() => router.push(`/recipe/${dish.id}`)}
                    style={styles.customDishMainTap}
                    activeOpacity={0.85}
                  >
                    {dish.imageUri ? (
                      <Image source={{ uri: dish.imageUri }} style={styles.customDishThumb} />
                    ) : (
                      <View style={styles.customDishIconFallback}>
                        <Ionicons name="restaurant-outline" size={20} color={Colors.primary} />
                      </View>
                    )}
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.customDishTitle} numberOfLines={1}>
                        {dish.title}
                      </Text>
                      <Text style={styles.customDishMeta} numberOfLines={1}>
                        ₱{dish.estimatedCostPhp} · {dish.ingredients.length} ingredients · {dish.steps.length} steps
                      </Text>
                    </View>
                  </TouchableOpacity>

                  <View style={styles.customDishActions}>
                    <TouchableOpacity
                      onPress={() => startEditingDish(dish)}
                      style={styles.iconActionBtn}
                      accessibilityLabel={`Edit ${dish.title}`}
                    >
                      <Ionicons name="pencil-outline" size={16} color={Colors.primary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleDeleteDish(dish)}
                      style={[styles.iconActionBtn, styles.iconDeleteBtn]}
                      accessibilityLabel={`Delete ${dish.title}`}
                    >
                      <Ionicons name="trash-outline" size={16} color="#DC2626" />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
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
    gap: 14,
  },
  header: {
    paddingTop: 8,
    gap: 4,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.textCharcoal,
  },
  headerSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  successBanner: {
    backgroundColor: Colors.accentGreenLight,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#B8DEC5',
    gap: 10,
  },
  successTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  successTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
    color: Colors.accentGreenDark,
  },
  successActions: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  successActionBtn: {
    backgroundColor: Colors.accentGreenDark,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  successActionText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  successActionBtnOutline: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.accentGreenDark,
  },
  successActionTextOutline: {
    color: Colors.accentGreenDark,
    fontSize: 12,
    fontWeight: '700',
  },
  formCard: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
    gap: 10,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textMuted,
    letterSpacing: 0.6,
    marginTop: 4,
  },
  imagePickerBtn: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.primarySoftBorder,
    backgroundColor: Colors.primaryLight,
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 4,
  },
  imagePickerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
  },
  imagePickerSub: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  imagePreviewWrap: {
    borderRadius: 16,
    overflow: 'hidden',
    height: 170,
    position: 'relative',
  },
  imagePreview: {
    width: '100%',
    height: '100%',
  },
  imageOverlayActions: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    flexDirection: 'row',
    gap: 8,
  },
  imageActionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(26,31,29,0.78)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  imageActionText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  input: {
    backgroundColor: Colors.surfaceSoft,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 11 : 9,
    fontSize: 14,
    color: Colors.textCharcoal,
  },
  ingInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addIngBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ingChipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  ingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primaryLight,
    borderWidth: 1,
    borderColor: Colors.primarySoftBorder,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  ingChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  smallPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: Colors.pillInactiveBg,
    borderWidth: 1,
    borderColor: Colors.pillInactiveBorder,
  },
  smallPillActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  smallPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textCharcoal,
  },
  smallPillTextActive: {
    color: Colors.white,
  },
  stepsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  fetchStepsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.primarySoftBorder,
  },
  fetchStepsBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  stepsHint: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 17,
  },
  stepsPreviewBox: {
    backgroundColor: Colors.surfaceSoft,
    borderRadius: 14,
    padding: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
  },
  stepSourceBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.accentGreenDark,
  },
  stepPreviewItem: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
  },
  stepNumBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.primary,
    color: Colors.white,
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 20,
    overflow: 'hidden',
  },
  stepPreviewText: {
    flex: 1,
    fontSize: 12,
    color: Colors.textCharcoal,
    lineHeight: 17,
  },
  saveBtn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: 16,
    paddingVertical: 14,
  },
  saveBtnText: {
    color: Colors.white,
    fontSize: 15,
    fontWeight: '800',
  },
  customListSection: {
    gap: 10,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textCharcoal,
  },
  customDishCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
  },
  customDishMainTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  customDishActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.primaryLight,
    borderWidth: 1,
    borderColor: Colors.primarySoftBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconDeleteBtn: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    padding: 12,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#991B1B',
    lineHeight: 17,
  },
  budgetInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceSoft,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
    paddingHorizontal: 10,
    gap: 6,
    overflow: 'hidden',
  },
  budgetPrefix: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.primary,
    flexShrink: 0,
  },
  budgetTextInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: Platform.OS === 'ios' ? 11 : 9,
    fontSize: 14,
    color: Colors.textCharcoal,
  },
  budgetTierBadge: {
    backgroundColor: Colors.primaryLight,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
    flexShrink: 0,
  },
  budgetTierBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primaryDark,
  },
  rescuePreviewBox: {
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.borderWarm,
    gap: 4,
  },
  rescuePreviewTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primaryDark,
  },
  rescuePreviewItem: {
    fontSize: 11.5,
    color: Colors.textSecondary,
    lineHeight: 16,
  },
  cancelEditBtn: {
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
    backgroundColor: Colors.surfaceSoft,
  },
  cancelEditText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  customDishThumb: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  customDishIconFallback: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customDishTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textCharcoal,
  },
  customDishMeta: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
});
