import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform, Animated } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Recipe } from '../types';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { getRecipeImage } from '../constants/recipeImages';

interface RecipeCardProps {
  recipe: Recipe;
  isBookmarked?: boolean;
  onPress: () => void;
  onToggleBookmark?: () => void;
  missingCount?: number;
  matchPercentage?: number;
  missingIngredients?: string[];
  index?: number;
}

const RecipeCardComponent: React.FC<RecipeCardProps> = ({
  recipe,
  isBookmarked = false,
  onPress,
  onToggleBookmark,
  missingCount,
  matchPercentage,
  missingIngredients,
  index = 0,
}) => {
  const { colors, shadows } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [scaleAnim] = useState(() => new Animated.Value(1));
  const [bookmarkScale] = useState(() => new Animated.Value(1));
  const [fadeAnim] = useState(() => new Animated.Value(0));
  const [translateYAnim] = useState(() => new Animated.Value(8));

  useEffect(() => {
    const delay = Math.min(index * 15, 90);
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 160,
        delay,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(translateYAnim, {
        toValue: 0,
        duration: 160,
        delay,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  }, [fadeAnim, index, translateYAnim]);

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.97,
      friction: 6,
      tension: 100,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 5,
      tension: 100,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  };

  const handleBookmark = () => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch (e) {
        // ignore
      }
    }
    // Playful pop animation
    Animated.sequence([
      Animated.timing(bookmarkScale, {
        toValue: 1.4,
        duration: 120,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.spring(bookmarkScale, {
        toValue: 1,
        friction: 4,
        tension: 80,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
    onToggleBookmark?.();
  };

  // If matchPercentage is passed (like in Pantry Match), display the pantry card variant from Screenshot 3
  if (matchPercentage !== undefined) {
    return (
      <Animated.View
        style={{
          opacity: fadeAnim,
          transform: [{ translateY: translateYAnim }, { scale: scaleAnim }],
        }}
      >
        <TouchableOpacity
          activeOpacity={0.92}
          onPress={onPress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          style={[styles.pantryCard, shadows.card]}
        >
          <View style={styles.pantryCardHeader}>
            {getRecipeImage(recipe.id, recipe.imageUri) && (
              <Image
                source={getRecipeImage(recipe.id, recipe.imageUri)!}
                style={styles.pantryThumb}
                contentFit="cover"
                cachePolicy="memory-disk"
                transition={150}
              />
            )}
            <Text style={styles.pantryCardTitle}>{recipe.title}</Text>
            {recipe.isCustom && (
              <View style={styles.customBadge}>
                <Text style={styles.customBadgeText}>Custom</Text>
              </View>
            )}
            <View style={styles.matchBadge}>
              <Text style={styles.matchBadgeText}>{matchPercentage}% match</Text>
            </View>
          </View>

          {missingIngredients && missingIngredients.length > 0 ? (
            <Text style={styles.missingText}>
              <Text style={styles.missingLabel}>Missing: </Text>
              {missingIngredients.join(', ')}
            </Text>
          ) : (
            <Text style={styles.readyText}>✓ All ingredients ready in kitchen</Text>
          )}

          <View style={styles.substituteNoteRow}>
            <Ionicons name="information-circle-outline" size={14} color={colors.success} />
            <Text style={styles.substituteNoteText}>
              Offline pantry substitutes available inside
            </Text>
          </View>
        </TouchableOpacity>
      </Animated.View>
    );
  }

  // Standard Everyday Ulam Card (matching Screenshot 1 & 5)
  return (
    <Animated.View
      style={{
        opacity: fadeAnim,
        transform: [{ translateY: translateYAnim }, { scale: scaleAnim }],
      }}
    >
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[styles.card, shadows.card]}
      >
        <View style={styles.mainRow}>
          {/* Left Icon / Dish Image */}
          <View style={styles.iconBox}>
            {getRecipeImage(recipe.id, recipe.imageUri) ? (
              <Image
                source={getRecipeImage(recipe.id, recipe.imageUri)!}
                style={styles.dishImage}
                contentFit="cover"
                cachePolicy="memory-disk"
                transition={150}
              />
            ) : (
              <Ionicons
                name={(recipe.iconName as any) || 'restaurant-outline'}
                size={22}
                color={colors.primary}
              />
            )}
          </View>

          {/* Center Details */}
          <View style={styles.detailsCol}>
            <View style={styles.titleRow}>
              <Text style={styles.title} numberOfLines={1}>
                {recipe.title}
              </Text>
              {recipe.isCustom && (
                <View style={styles.customBadge}>
                  <Text style={styles.customBadgeText}>Custom</Text>
                </View>
              )}
            </View>
            <Text style={styles.subtitle} numberOfLines={1}>
              {recipe.subtitle}
            </Text>

            {/* Badges row */}
            <View style={styles.badgesRow}>
              <View style={styles.pricePill}>
                <Text style={styles.priceText}>
                  ~₱{recipe.estimatedCostPhp}
                </Text>
              </View>

              <View style={styles.timePill}>
                <Ionicons name="time-outline" size={12} color={colors.textSecondary} />
                <Text style={styles.timeText}>{recipe.totalTimeMins}m</Text>
              </View>

              <View style={styles.skillPill}>
                <Text style={styles.skillText}>{recipe.skillLevel}</Text>
              </View>
            </View>
          </View>

          {/* Right Bookmark Ribbon */}
          {onToggleBookmark && (
            <TouchableOpacity
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              onPress={handleBookmark}
              style={styles.bookmarkBtn}
            >
              <Animated.View style={{ transform: [{ scale: bookmarkScale }] }}>
                <Ionicons
                  name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                  size={20}
                  color={isBookmarked ? colors.primary : colors.textMuted}
                />
              </Animated.View>
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

export const RecipeCard = React.memo(RecipeCardComponent);

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 14,
    marginHorizontal: 18,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  dishImage: {
    width: '100%',
    height: '100%',
  },
  detailsCol: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    flexShrink: 1,
  },
  customBadge: {
    backgroundColor: 'rgba(34, 197, 94, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.45)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  customBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#22C55E',
  },
  subtitle: {
    fontSize: 12,
    color: colors.textMuted,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
    flexWrap: 'wrap',
  },
  pricePill: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  priceText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  timePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.surfaceElevated,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  timeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  skillPill: {
    backgroundColor: colors.successSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  skillText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.success,
  },
  bookmarkBtn: {
    padding: 4,
  },

  // Pantry Card styling (Screenshot 3)
  pantryCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  pantryCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  pantryThumb: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.surfaceElevated,
  },
  pantryCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    flex: 1,
  },
  matchBadge: {
    backgroundColor: colors.pillSkill,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  matchBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.white,
  },
  missingText: {
    fontSize: 12,
    color: colors.danger,
    lineHeight: 16,
  },
  missingLabel: {
    fontWeight: '700',
    color: colors.danger,
  },
  readyText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.success,
  },
  substituteNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  substituteNoteText: {
    fontSize: 11,
    color: colors.success,
    fontWeight: '500',
  },
});
