import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import {
  BudgetTier,
  Recipe,
  RecipeIngredient,
  RecipeStep,
  RecipeTroubleshooting,
  SkillLevel,
  TimeBucket,
} from '../../src/types';
import { ThemeColors } from '../../src/constants/theme';
import { useTheme } from '../../src/context/ThemeContext';
import { useResponsive } from '../../src/hooks/useResponsive';
import { ScreenBackButton } from '../../src/components/ScreenBackButton';
import {
  COVER_PRESETS,
  CoverPresetKey,
  getCoverPreset,
  renderPresetIcon,
} from '../../src/constants/customDishPresets';
import { getRecipeById, saveCustomRecipe } from '../../src/db';
import { persistDishImage } from '../../src/utils/customDishMedia';

const CATEGORIES = [
  'Everyday Classic',
  'Sabaw / Soup',
  'Gisa / Stir-Fry',
  'Prito / Crispy',
  'Gulay',
  'Seafood',
  'Silog / Almusal',
  'Merienda / Other',
];

const DIFFICULTIES: SkillLevel[] = ['Zero Experience', 'Beginner', 'Confident'];

const FIX_STARTER_CHIPS: { issue: string; fix: string }[] = [
  {
    issue: 'Too salty',
    fix: 'Add a splash of water or unsalted broth, a pinch of sugar, or sliced potato and simmer 5 minutes.',
  },
  {
    issue: 'Too sour',
    fix: 'Balance with 1/2 tsp sugar, a splash of hot water, or a pinch of salt and simmer gently.',
  },
  {
    issue: 'Too watery',
    fix: 'Simmer uncovered for 3–5 minutes to reduce, or stir in 1 tsp cornstarch mixed with 2 tbsp water.',
  },
  {
    issue: 'Too dry',
    fix: 'Add 2–4 tbsp warm water, broth, or cooking oil, cover, and steam on low heat for 2 minutes.',
  },
  {
    issue: 'Bland',
    fix: 'Add patis, soy sauce, or a pinch of salt and pepper gradually, plus a squeeze of calamansi to brighten.',
  },
  {
    issue: 'Too oily',
    fix: 'Spoon off excess oil from the top or gently blot with a clean paper towel before serving.',
  },
];

interface IngredientDraft {
  id: string;
  quantity: string;
  name: string;
  substitute: string;
}

interface StepDraft {
  id: string;
  instruction: string;
  timerMins: string;
}

interface FixDraft {
  id: string;
  issue: string;
  fix: string;
}

const makeId = (prefix: string) =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

function deriveBudgetTier(costPhp: number): BudgetTier {
  if (costPhp <= 150) return '₱';
  if (costPhp <= 300) return '₱₱';
  return '₱₱₱';
}

function deriveTimeBucket(totalMins: number): TimeBucket {
  if (totalMins <= 20) return '15 mins';
  if (totalMins <= 35) return '30 mins';
  return '45+ mins';
}

export default function CreateCustomDishScreen() {
  const { editId } = useLocalSearchParams<{ editId?: string }>();
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { isSmallPhone, isTablet, isTabletLandscape, horizontalPadding } =
    useResponsive();
  const isEditing = Boolean(editId && editId.trim().length > 0);
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const containerMaxWidth = isTabletLandscape ? 1080 : isTablet ? 760 : undefined;
  const presetTileBasis = isTablet ? '23%' : isSmallPhone ? '47%' : '22.5%';

  const [loadingExisting, setLoadingExisting] = useState(isEditing);
  const [saving, setSaving] = useState(false);

  // Basic info
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [servings, setServings] = useState('4');
  const [estimatedCost, setEstimatedCost] = useState('180');
  const [cookTime, setCookTime] = useState('25');
  const [difficulty, setDifficulty] = useState<SkillLevel>('Beginner');

  // Media
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [coverPreset, setCoverPreset] = useState<CoverPresetKey>('adobo');

  // Ingredients
  const [ingredients, setIngredients] = useState<IngredientDraft[]>([
    { id: makeId('ing'), quantity: '', name: '', substitute: '' },
  ]);

  // Steps (optional)
  const [steps, setSteps] = useState<StepDraft[]>([]);

  // Fix My Dish (optional)
  const [fixes, setFixes] = useState<FixDraft[]>([]);

  // Validation
  const [errors, setErrors] = useState<{
    title?: string;
    servings?: string;
    cost?: string;
    time?: string;
    ingredients?: string;
  }>({});

  // Load existing custom dish in edit mode
  useEffect(() => {
    if (!editId) return;
    let active = true;
    (async () => {
      try {
        const existing = await getRecipeById(editId);
        if (!active || !existing) return;
        setTitle(existing.title || '');
        setCategory(
          CATEGORIES.includes(existing.category) ? existing.category : CATEGORIES[0]
        );
        setServings(String(existing.servings || 4));
        setEstimatedCost(String(existing.estimatedCostPhp || 0));
        setCookTime(String(existing.totalTimeMins || existing.cookTimeMins || 25));
        setDifficulty(existing.skillLevel || 'Beginner');
        setImageUri(existing.imageUri ?? null);
        setCoverPreset((existing.coverPreset as CoverPresetKey) || 'adobo');

        if (existing.ingredients?.length) {
          setIngredients(
            existing.ingredients.map((ing) => ({
              id: ing.id || makeId('ing'),
              quantity: ing.amount || '',
              name: ing.name || '',
              substitute: (ing.substitutes ?? []).join(', '),
            }))
          );
        }

        if (existing.steps?.length) {
          setSteps(
            existing.steps.map((s) => ({
              id: makeId('step'),
              instruction: s.instruction || '',
              timerMins: s.timerSeconds > 0 ? String(Math.round(s.timerSeconds / 60)) : '',
            }))
          );
        }

        if (existing.troubleshooting?.length) {
          setFixes(
            existing.troubleshooting.map((t) => ({
              id: makeId('fix'),
              issue: t.issue || '',
              fix: t.fix || '',
            }))
          );
        }
      } finally {
        if (active) setLoadingExisting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [editId]);

  const activePreset = getCoverPreset(coverPreset);

  const showPermissionAlert = (kind: 'camera' | 'gallery') => {
    const titleText =
      kind === 'camera' ? 'Camera Access Needed' : 'Photo Library Access Needed';
    const msgText =
      kind === 'camera'
        ? 'Allow UlamMate to use your camera in Settings so you can take photos of your custom dishes.'
        : 'Allow UlamMate to access your photos in Settings so you can pick a cover image for your dish.';
    if (Platform.OS === 'web') return;
    Alert.alert(titleText, msgText);
  };

  const handlePickFromGallery = async () => {
    if (Platform.OS === 'web') {
      Alert.alert(
        'Not Available on Web',
        'Gallery photo uploads are available in the UlamMate Android/iOS app. You can pick one of the icon presets below instead.'
      );
      return;
    }
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        showPermissionAlert('gallery');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.75,
      });
      if (!result.canceled && result.assets?.[0]?.uri) {
        setImageUri(result.assets[0].uri);
      }
    } catch {
      Alert.alert('Photo Error', 'Could not open your photo library right now.');
    }
  };

  const handleTakePhoto = async () => {
    if (Platform.OS === 'web') {
      Alert.alert(
        'Not Available on Web',
        'Camera capture is available in the UlamMate Android/iOS app. You can pick one of the icon presets below instead.'
      );
      return;
    }
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        showPermissionAlert('camera');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.75,
      });
      if (!result.canceled && result.assets?.[0]?.uri) {
        setImageUri(result.assets[0].uri);
      }
    } catch {
      Alert.alert('Camera Error', 'Could not open the camera right now.');
    }
  };

  // Ingredient helpers
  const updateIngredient = (
    id: string,
    field: keyof Omit<IngredientDraft, 'id'>,
    value: string
  ) => {
    setIngredients((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
    if (errors.ingredients) {
      setErrors((prev) => ({ ...prev, ingredients: undefined }));
    }
  };

  const addIngredientRow = () => {
    setIngredients((prev) => [
      ...prev,
      { id: makeId('ing'), quantity: '', name: '', substitute: '' },
    ]);
  };

  const removeIngredientRow = (id: string) => {
    setIngredients((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.id !== id)));
  };

  // Step helpers
  const addStepRow = () => {
    setSteps((prev) => [...prev, { id: makeId('step'), instruction: '', timerMins: '' }]);
  };

  const updateStep = (
    id: string,
    field: keyof Omit<StepDraft, 'id'>,
    value: string
  ) => {
    setSteps((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const removeStepRow = (id: string) => {
    setSteps((prev) => prev.filter((r) => r.id !== id));
  };

  const moveStep = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= steps.length) return;
    setSteps((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  };

  // Fix My Dish helpers
  const addFixRow = (issue = '', fix = '') => {
    setFixes((prev) => [...prev, { id: makeId('fix'), issue, fix }]);
  };

  const updateFix = (
    id: string,
    field: keyof Omit<FixDraft, 'id'>,
    value: string
  ) => {
    setFixes((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const removeFixRow = (id: string) => {
    setFixes((prev) => prev.filter((r) => r.id !== id));
  };

  const handleToggleStarterChip = (chip: { issue: string; fix: string }) => {
    const exists = fixes.some(
      (f) => f.issue.trim().toLowerCase() === chip.issue.toLowerCase()
    );
    if (exists) return;
    if (Platform.OS !== 'web') {
      try {
        Haptics.selectionAsync();
      } catch {
        // ignore
      }
    }
    addFixRow(chip.issue, chip.fix);
  };

  const validateAndSave = useCallback(async () => {
    const nextErrors: typeof errors = {};
    const trimmedTitle = title.trim();
    const parsedServings = Number.parseInt(servings, 10);
    const parsedCost = Number.parseFloat(estimatedCost);
    const parsedTime = Number.parseInt(cookTime, 10);

    if (!trimmedTitle) {
      nextErrors.title = 'Please enter a dish name.';
    }
    if (!Number.isFinite(parsedServings) || parsedServings < 1) {
      nextErrors.servings = 'Enter at least 1 pax.';
    }
    if (!Number.isFinite(parsedCost) || parsedCost < 0) {
      nextErrors.cost = 'Enter a valid peso estimate.';
    }
    if (!Number.isFinite(parsedTime) || parsedTime < 1) {
      nextErrors.time = 'Enter cooking time in minutes.';
    }

    const validIngredients: RecipeIngredient[] = ingredients
      .filter((row) => row.name.trim().length > 0)
      .map((row) => ({
        id: row.id || makeId('ing'),
        name: row.name.trim(),
        amount: row.quantity.trim() || '1 portion',
        isPantryStaple: false,
        substitutes: row.substitute
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      }));

    if (validIngredients.length === 0) {
      nextErrors.ingredients = 'Add at least 1 ingredient with a name.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      if (Platform.OS !== 'web') {
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        } catch {
          // ignore
        }
      }
      return;
    }

    setSaving(true);
    try {
      let persistedUri: string | undefined;
      if (imageUri) {
        try {
          persistedUri = await persistDishImage(imageUri);
        } catch {
          persistedUri = imageUri;
        }
      }

      const validSteps: RecipeStep[] = steps
        .filter((s) => s.instruction.trim().length > 0)
        .map((s, idx) => {
          const mins = Number.parseFloat(s.timerMins);
          return {
            stepNumber: idx + 1,
            instruction: s.instruction.trim(),
            heatLevel: 'Medium',
            sensoryCue: '',
            timerSeconds:
              Number.isFinite(mins) && mins > 0 ? Math.round(mins * 60) : 0,
          };
        });

      const finalSteps: RecipeStep[] =
        validSteps.length > 0
          ? validSteps
          : [
              {
                stepNumber: 1,
                instruction: `Prepare your ingredients (${validIngredients
                  .map((i) => i.name)
                  .join(', ')}) and cook ${trimmedTitle} according to your preferred family method. Taste and adjust seasoning before serving.`,
                heatLevel: 'Medium',
                sensoryCue: 'Aromatic, tender, and seasoned to taste.',
                timerSeconds: 0,
              },
            ];

      const validTroubleshooting: RecipeTroubleshooting[] = fixes
        .filter((f) => f.issue.trim().length > 0 && f.fix.trim().length > 0)
        .map((f) => ({
          issue: f.issue.trim(),
          fix: f.fix.trim(),
        }));

      const roundedCost = Math.max(0, Math.round(parsedCost));
      const recipeId =
        editId && editId.startsWith('custom-')
          ? editId
          : `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

      const recipe: Recipe = {
        id: recipeId,
        title: trimmedTitle,
        subtitle: `Custom ${category} · ${parsedServings} pax`,
        category,
        budgetTier: deriveBudgetTier(roundedCost),
        estimatedCostPhp: roundedCost,
        prepTimeMins: Math.max(0, Math.round(parsedTime * 0.25)),
        cookTimeMins: Math.max(1, Math.round(parsedTime * 0.75)),
        totalTimeMins: parsedTime,
        timeBucket: deriveTimeBucket(parsedTime),
        skillLevel: difficulty,
        servings: parsedServings,
        accentColor: activePreset.accentColor,
        iconName: activePreset.icon,
        imageUri: persistedUri,
        coverPreset,
        isCustom: true,
        whyItFits: 'Saved by you in My Dishes — works offline anytime.',
        ingredients: validIngredients,
        steps: finalSteps,
        troubleshooting: validTroubleshooting,
      };

      await saveCustomRecipe(recipe);

      if (Platform.OS !== 'web') {
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch {
          // ignore
        }
      }

      router.back();
    } catch {
      Alert.alert('Save Failed', 'Could not save your dish. Please try again.');
    } finally {
      setSaving(false);
    }
  }, [
    activePreset,
    category,
    cookTime,
    coverPreset,
    difficulty,
    editId,
    estimatedCost,
    fixes,
    imageUri,
    ingredients,
    router,
    servings,
    steps,
    title,
  ]);

  if (loadingExisting) {
    return (
      <SafeAreaView style={styles.loadingScreen} edges={['top', 'bottom']}>
        <ActivityIndicator size="large" color="#22C55E" />
        <Text style={styles.loadingText}>Loading dish...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Top Bar */}
      <View
        style={[
          styles.topBar,
          { paddingHorizontal: horizontalPadding },
        ]}
      >
        <View style={[styles.topBarInner, containerMaxWidth ? { maxWidth: containerMaxWidth } : null]}>
          <ScreenBackButton onPress={() => router.back()} label="Back" />
          <Text style={[styles.topBarTitle, isSmallPhone && { fontSize: 15 }]} numberOfLines={1}>
            {isEditing ? 'Edit Dish' : 'Add Custom Dish'}
          </Text>
          <View style={{ width: isSmallPhone ? 52 : 72 }} />
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingHorizontal: horizontalPadding },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.formContainer,
              containerMaxWidth ? { maxWidth: containerMaxWidth } : null,
              isTabletLandscape && styles.twoColumnGrid,
            ]}
          >
          <View style={isTabletLandscape ? styles.leftCol : styles.stackCol}>
          {/* Section A: Basic Info */}
          <View style={[styles.sectionCard, isSmallPhone && { padding: 12 }]}>
            <Text style={styles.sectionTitle}>Basic Info *</Text>

            <Text style={styles.fieldLabel}>Dish Name *</Text>
            <TextInput
              style={[styles.input, errors.title && styles.inputError]}
              placeholder="e.g., Lola's Adobong Sitaw"
              placeholderTextColor={colors.textMuted}
              value={title}
              onChangeText={(val) => {
                setTitle(val);
                if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
              }}
            />
            {errors.title && <Text style={styles.errorText}>{errors.title}</Text>}

            <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Category</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
              keyboardShouldPersistTaps="handled"
            >
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => setCategory(cat)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={[styles.tripleRow, isSmallPhone && styles.tripleRowWrap]}>
              <View style={{ flex: 1, minWidth: isSmallPhone ? '45%' : 0 }}>
                <Text style={styles.fieldLabel}>Servings (pax) *</Text>
                <TextInput
                  style={[styles.input, errors.servings && styles.inputError]}
                  keyboardType="number-pad"
                  value={servings}
                  onChangeText={(val) => {
                    setServings(val.replace(/[^0-9]/g, ''));
                    if (errors.servings)
                      setErrors((prev) => ({ ...prev, servings: undefined }));
                  }}
                  placeholder="4"
                  placeholderTextColor={colors.textMuted}
                />
                {errors.servings && (
                  <Text style={styles.errorText}>{errors.servings}</Text>
                )}
              </View>

              <View style={{ flex: 1, minWidth: isSmallPhone ? '45%' : 0 }}>
                <Text style={styles.fieldLabel}>Est. Cost (₱) *</Text>
                <TextInput
                  style={[styles.input, errors.cost && styles.inputError]}
                  keyboardType="numeric"
                  value={estimatedCost}
                  onChangeText={(val) => {
                    setEstimatedCost(val.replace(/[^0-9.]/g, ''));
                    if (errors.cost) setErrors((prev) => ({ ...prev, cost: undefined }));
                  }}
                  placeholder="180"
                  placeholderTextColor={colors.textMuted}
                />
                {errors.cost && <Text style={styles.errorText}>{errors.cost}</Text>}
              </View>

              <View style={{ flex: 1, minWidth: isSmallPhone ? '45%' : 0 }}>
                <Text style={styles.fieldLabel}>Time (mins) *</Text>
                <TextInput
                  style={[styles.input, errors.time && styles.inputError]}
                  keyboardType="number-pad"
                  value={cookTime}
                  onChangeText={(val) => {
                    setCookTime(val.replace(/[^0-9]/g, ''));
                    if (errors.time) setErrors((prev) => ({ ...prev, time: undefined }));
                  }}
                  placeholder="25"
                  placeholderTextColor={colors.textMuted}
                />
                {errors.time && <Text style={styles.errorText}>{errors.time}</Text>}
              </View>
            </View>

            <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Difficulty</Text>
            <View style={styles.diffRow}>
              {DIFFICULTIES.map((level) => {
                const active = difficulty === level;
                return (
                  <TouchableOpacity
                    key={level}
                    onPress={() => setDifficulty(level)}
                    style={[styles.diffPill, active && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                      numberOfLines={1}
                    >
                      {level}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Section B: Dish Image (Optional) */}
          <View style={[styles.sectionCard, isSmallPhone && { padding: 12 }]}>
            <Text style={styles.sectionTitle}>Dish Image (Optional)</Text>
            <Text style={styles.sectionHint}>
              Add an offline photo or pick a fallback Filipino dish icon.
            </Text>

            {/* Live Preview */}
            <View style={styles.previewCard}>
              {imageUri ? (
                <Image
                  source={{ uri: imageUri }}
                  style={styles.previewImage}
                  contentFit="cover"
                />
              ) : (
                <View
                  style={[
                    styles.previewPlaceholder,
                    { backgroundColor: activePreset.accentColor + '22' },
                  ]}
                >
                  {renderPresetIcon(activePreset, 42, activePreset.accentColor)}
                  <Text style={styles.previewPresetLabel}>{activePreset.label}</Text>
                </View>
              )}
            </View>

            {/* Photo action buttons */}
            <View style={styles.photoBtnRow}>
              <TouchableOpacity
                onPress={handlePickFromGallery}
                style={styles.photoBtn}
                activeOpacity={0.85}
              >
                <Ionicons name="images-outline" size={17} color={colors.textPrimary} />
                <Text style={styles.photoBtnText}>Choose from Gallery</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleTakePhoto}
                style={styles.photoBtn}
                activeOpacity={0.85}
              >
                <Ionicons name="camera-outline" size={17} color={colors.textPrimary} />
                <Text style={styles.photoBtnText}>Take Photo</Text>
              </TouchableOpacity>
            </View>

            {imageUri && (
              <TouchableOpacity
                onPress={() => setImageUri(null)}
                style={styles.removePhotoBtn}
                activeOpacity={0.8}
              >
                <Ionicons name="trash-outline" size={15} color={colors.danger} />
                <Text style={styles.removePhotoText}>Remove Photo</Text>
              </TouchableOpacity>
            )}

            {/* 8 Fallback Presets */}
            <Text style={[styles.fieldLabel, { marginTop: 14 }]}>
              Fallback Icon Preset
            </Text>
            <View style={styles.presetGrid}>
              {COVER_PRESETS.map((preset) => {
                const active = coverPreset === preset.key;
                return (
                  <TouchableOpacity
                    key={preset.key}
                    onPress={() => setCoverPreset(preset.key)}
                    style={[
                      styles.presetTile,
                      { width: presetTileBasis },
                      active && {
                        borderColor: '#22C55E',
                        backgroundColor: isDark
                          ? 'rgba(34, 197, 94, 0.14)'
                          : 'rgba(34, 197, 94, 0.10)',
                      },
                    ]}
                    activeOpacity={0.8}
                  >
                    {renderPresetIcon(
                      preset,
                      20,
                      active ? '#22C55E' : preset.accentColor
                    )}
                    <Text
                      style={[
                        styles.presetLabel,
                        active && { color: '#22C55E', fontWeight: '700' },
                      ]}
                      numberOfLines={1}
                    >
                      {preset.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
          </View>

          <View style={isTabletLandscape ? styles.rightCol : styles.stackCol}>
          {/* Section C: Ingredients (Required, min 1) */}
          <View style={[styles.sectionCard, isSmallPhone && { padding: 12 }]}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Ingredients *</Text>
              <TouchableOpacity onPress={addIngredientRow} style={styles.inlineAddBtn}>
                <Ionicons name="add" size={16} color="#22C55E" />
                <Text style={styles.inlineAddText}>Add Row</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.sectionHint}>
              Use numbers in Qty (e.g. &quot;2 tbsp&quot;, &quot;500g&quot;) so the pax scaler adjusts automatically.
            </Text>
            {errors.ingredients && (
              <Text style={[styles.errorText, { marginBottom: 8 }]}>
                {errors.ingredients}
              </Text>
            )}

            {ingredients.map((row, index) => (
              <View key={row.id} style={styles.dynamicRowCard}>
                <View style={styles.dynamicRowTop}>
                  <Text style={styles.rowBadge}>#{index + 1}</Text>
                  {ingredients.length > 1 && (
                    <TouchableOpacity
                      onPress={() => removeIngredientRow(row.id)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons name="close-circle" size={20} color={colors.danger} />
                    </TouchableOpacity>
                  )}
                </View>

                <View style={[styles.ingInputRow, isSmallPhone && { flexDirection: 'column' }]}>
                  <TextInput
                    style={[styles.input, !isSmallPhone && { flex: 0.42 }]}
                    placeholder="Qty (e.g. 2 tbsp)"
                    placeholderTextColor={colors.textMuted}
                    value={row.quantity}
                    onChangeText={(val) => updateIngredient(row.id, 'quantity', val)}
                  />
                  <TextInput
                    style={[styles.input, !isSmallPhone && { flex: 0.58 }]}
                    placeholder="Ingredient name *"
                    placeholderTextColor={colors.textMuted}
                    value={row.name}
                    onChangeText={(val) => updateIngredient(row.id, 'name', val)}
                  />
                </View>

                <TextInput
                  style={[styles.input, { marginTop: 8 }]}
                  placeholder="Optional substitute (comma-separated)"
                  placeholderTextColor={colors.textMuted}
                  value={row.substitute}
                  onChangeText={(val) => updateIngredient(row.id, 'substitute', val)}
                />
              </View>
            ))}
          </View>

          {/* Section D: Step-by-Step Cooking Process (Optional) */}
          <View style={[styles.sectionCard, isSmallPhone && { padding: 12 }]}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Cooking Steps (Optional)</Text>
              <TouchableOpacity onPress={addStepRow} style={styles.inlineAddBtn}>
                <Ionicons name="add" size={16} color="#22C55E" />
                <Text style={styles.inlineAddText}>Add Step</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.sectionHint}>
              Add optional timer minutes for hands-free step countdowns.
            </Text>

            {steps.length === 0 ? (
              <Text style={styles.emptyOptionalText}>
                No custom steps added yet — a simple cooking guide will be created automatically.
              </Text>
            ) : (
              steps.map((step, index) => (
                <View key={step.id} style={styles.dynamicRowCard}>
                  <View style={styles.dynamicRowTop}>
                    <Text style={styles.rowBadge}>Step {index + 1}</Text>
                    <View style={styles.stepActionIcons}>
                      <TouchableOpacity
                        onPress={() => moveStep(index, -1)}
                        disabled={index === 0}
                        style={{ opacity: index === 0 ? 0.3 : 1 }}
                      >
                        <Ionicons
                          name="arrow-up-circle-outline"
                          size={21}
                          color={colors.textSecondary}
                        />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => moveStep(index, 1)}
                        disabled={index === steps.length - 1}
                        style={{ opacity: index === steps.length - 1 ? 0.3 : 1 }}
                      >
                        <Ionicons
                          name="arrow-down-circle-outline"
                          size={21}
                          color={colors.textSecondary}
                        />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => removeStepRow(step.id)}>
                        <Ionicons name="close-circle" size={20} color={colors.danger} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <TextInput
                    style={[styles.input, styles.multilineInput]}
                    placeholder="Describe this step..."
                    placeholderTextColor={colors.textMuted}
                    value={step.instruction}
                    onChangeText={(val) => updateStep(step.id, 'instruction', val)}
                    multiline
                    textAlignVertical="top"
                  />

                  <TextInput
                    style={[styles.input, { marginTop: 8, width: 150 }]}
                    placeholder="Timer (mins)"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="numeric"
                    value={step.timerMins}
                    onChangeText={(val) =>
                      updateStep(step.id, 'timerMins', val.replace(/[^0-9.]/g, ''))
                    }
                  />
                </View>
              ))
            )}
          </View>

          {/* Section E: Fix My Dish (Optional) */}
          <View style={[styles.sectionCard, isSmallPhone && { padding: 12 }]}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Fix My Dish (Optional)</Text>
              <TouchableOpacity onPress={() => addFixRow()} style={styles.inlineAddBtn}>
                <Ionicons name="add" size={16} color="#22C55E" />
                <Text style={styles.inlineAddText}>Add Tip</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.sectionHint}>
              Tap a quick-add Filipino starter chip or write your own rescue tip:
            </Text>

            <View style={styles.starterChipWrap}>
              {FIX_STARTER_CHIPS.map((chip) => {
                const added = fixes.some(
                  (f) => f.issue.trim().toLowerCase() === chip.issue.toLowerCase()
                );
                return (
                  <TouchableOpacity
                    key={chip.issue}
                    onPress={() => handleToggleStarterChip(chip)}
                    style={[styles.starterChip, added && styles.chipActive]}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={added ? 'checkmark' : 'add'}
                      size={13}
                      color={added ? '#0A0F0D' : colors.textSecondary}
                    />
                    <Text
                      style={[styles.starterChipText, added && styles.chipTextActive]}
                    >
                      {chip.issue}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {fixes.map((row, index) => (
              <View key={row.id} style={styles.dynamicRowCard}>
                <View style={styles.dynamicRowTop}>
                  <Text style={styles.rowBadge}>Rescue #{index + 1}</Text>
                  <TouchableOpacity onPress={() => removeFixRow(row.id)}>
                    <Ionicons name="close-circle" size={20} color={colors.danger} />
                  </TouchableOpacity>
                </View>
                <TextInput
                  style={styles.input}
                  placeholder="Problem (e.g., Too salty)"
                  placeholderTextColor={colors.textMuted}
                  value={row.issue}
                  onChangeText={(val) => updateFix(row.id, 'issue', val)}
                />
                <TextInput
                  style={[styles.input, styles.multilineInput, { marginTop: 8 }]}
                  placeholder="Quick fix..."
                  placeholderTextColor={colors.textMuted}
                  value={row.fix}
                  onChangeText={(val) => updateFix(row.id, 'fix', val)}
                  multiline
                  textAlignVertical="top"
                />
              </View>
            ))}
          </View>
          </View>
          </View>
        </ScrollView>

        {/* Sticky Bottom Save Button */}
        <View
          style={[
            styles.footerBar,
            { paddingHorizontal: horizontalPadding },
          ]}
        >
          <View
            style={[
              styles.footerInner,
              containerMaxWidth ? { maxWidth: containerMaxWidth } : null,
            ]}
          >
            <TouchableOpacity
              onPress={validateAndSave}
              disabled={saving}
              style={[styles.saveBtn, saving && { opacity: 0.7 }]}
              activeOpacity={0.88}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#0A0F0D" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={20} color="#0A0F0D" />
                  <Text style={styles.saveBtnText}>
                    {isEditing ? 'Save Changes' : 'Save Dish'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: isDark ? '#0A0F0D' : colors.background,
    },
    loadingScreen: {
      flex: 1,
      backgroundColor: isDark ? '#0A0F0D' : colors.background,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
    },
    loadingText: {
      color: colors.textSecondary,
      fontSize: 14,
    },
    topBar: {
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      alignItems: 'center',
    },
    topBarInner: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    topBarTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.textPrimary,
      flexShrink: 1,
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      paddingTop: 16,
      paddingBottom: 28,
      alignItems: 'center',
    },
    formContainer: {
      width: '100%',
      gap: 14,
    },
    stackCol: {
      width: '100%',
      gap: 14,
    },
    twoColumnGrid: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 18,
    },
    leftCol: {
      flex: 0.48,
      minWidth: 0,
      gap: 14,
    },
    rightCol: {
      flex: 0.52,
      minWidth: 0,
      gap: 14,
    },
    sectionCard: {
      backgroundColor: isDark ? '#111815' : colors.surface,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    sectionHint: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 4,
      marginBottom: 10,
      lineHeight: 17,
    },
    fieldLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
      marginBottom: 6,
    },
    input: {
      minWidth: 0,
      backgroundColor: isDark ? '#0A0F0D' : colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: Platform.OS === 'ios' ? 11 : 8,
      fontSize: 14,
      color: colors.textPrimary,
    },
    inputError: {
      borderColor: colors.danger,
    },
    multilineInput: {
      minHeight: 68,
      paddingTop: 10,
    },
    errorText: {
      fontSize: 11,
      color: colors.danger,
      marginTop: 4,
      fontWeight: '600',
    },
    chipRow: {
      gap: 8,
      paddingBottom: 4,
    },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 20,
      backgroundColor: isDark ? '#0A0F0D' : colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    chipActive: {
      backgroundColor: '#22C55E',
      borderColor: '#22C55E',
    },
    chipText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    chipTextActive: {
      color: '#0A0F0D',
      fontWeight: '700',
    },
    tripleRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 14,
    },
    tripleRowWrap: {
      flexWrap: 'wrap',
    },
    diffRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    diffPill: {
      flex: 1,
      minWidth: 88,
      alignItems: 'center',
      paddingVertical: 8,
      paddingHorizontal: 6,
      borderRadius: 10,
      backgroundColor: isDark ? '#0A0F0D' : colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    previewCard: {
      width: '100%',
      aspectRatio: 4 / 3,
      borderRadius: 14,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 12,
    },
    previewImage: {
      width: '100%',
      height: '100%',
    },
    previewPlaceholder: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    previewPresetLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    photoBtnRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },
    photoBtn: {
      flex: 1,
      minWidth: 135,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      paddingHorizontal: 8,
      borderRadius: 10,
      backgroundColor: isDark ? '#0A0F0D' : colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    photoBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    removePhotoBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      marginTop: 10,
      paddingVertical: 8,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.danger,
    },
    removePhotoText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.danger,
    },
    presetGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    presetTile: {
      width: '23%',
      minWidth: 70,
      flexGrow: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      paddingVertical: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: isDark ? '#0A0F0D' : colors.surfaceElevated,
    },
    presetLabel: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    inlineAddBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
      backgroundColor: 'rgba(34, 197, 94, 0.14)',
    },
    inlineAddText: {
      fontSize: 12,
      fontWeight: '700',
      color: '#22C55E',
    },
    dynamicRowCard: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      padding: 12,
      marginBottom: 10,
      backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : colors.surfaceCardMuted,
    },
    dynamicRowTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 8,
    },
    rowBadge: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    ingInputRow: {
      flexDirection: 'row',
      gap: 8,
    },
    stepActionIcons: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    emptyOptionalText: {
      fontSize: 12,
      color: colors.textMuted,
      fontStyle: 'italic',
    },
    starterChipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 12,
    },
    starterChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: isDark ? '#0A0F0D' : colors.surfaceElevated,
    },
    starterChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    footerBar: {
      paddingTop: 10,
      paddingBottom: Platform.OS === 'ios' ? 8 : 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: isDark ? '#0A0F0D' : colors.background,
      alignItems: 'center',
    },
    footerInner: {
      width: '100%',
    },
    saveBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: '#22C55E',
      borderRadius: 14,
      paddingVertical: 14,
    },
    saveBtnText: {
      fontSize: 15,
      fontWeight: '800',
      color: '#0A0F0D',
    },
  });
