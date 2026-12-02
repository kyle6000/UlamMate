import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Animated,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Recipe } from '../types';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { getRecipeImage } from '../constants/recipeImages';

interface DecideModalProps {
  visible: boolean;
  recipe: Recipe | null;
  onClose: () => void;
  onStartCooking: (recipe: Recipe) => void;
  onReroll: () => void;
}

export const DecideModal: React.FC<DecideModalProps> = ({
  visible,
  recipe,
  onClose,
  onStartCooking,
  onReroll,
}) => {
  const { colors, shadows } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [cardScale] = useState(() => new Animated.Value(0.85));
  const [cardOpacity] = useState(() => new Animated.Value(0));
  const [spinAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (visible && recipe) {
      cardScale.setValue(0.85);
      cardOpacity.setValue(0);
      Animated.parallel([
        Animated.spring(cardScale, {
          toValue: 1,
          friction: 6,
          tension: 80,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(cardOpacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();
    }
  }, [visible, recipe?.id]);

  if (!recipe) return null;

  const handleStart = () => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch (e) {
        // ignore
      }
    }
    onStartCooking(recipe);
  };

  const handleReroll = () => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch (e) {
        // ignore
      }
    }

    spinAnim.setValue(0);
    Animated.timing(spinAnim, {
      toValue: 1,
      duration: 400,
      useNativeDriver: Platform.OS !== 'web',
    }).start();

    // Subtle playful bounce on reroll
    Animated.sequence([
      Animated.timing(cardScale, {
        toValue: 0.94,
        duration: 100,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.spring(cardScale, {
        toValue: 1,
        friction: 5,
        tension: 100,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();

    onReroll();
  };

  const spinInterpolate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.modalCard,
            shadows.popover,
            {
              opacity: cardOpacity,
              transform: [{ scale: cardScale }],
            },
          ]}
        >
          {/* Header pill */}
          <View style={styles.headerPill}>
            <Ionicons name="sparkles" size={14} color={colors.primary} />
            <Text style={styles.headerPillText}>TODAY'S ULAM PICK</Text>
          </View>

          {/* Close button */}
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Ionicons name="close-circle" size={26} color={colors.textMuted} />
          </TouchableOpacity>

          {/* Recipe Icon & Header */}
          <View style={styles.contentContainer}>
            <View
              style={[
                styles.iconContainer,
                { backgroundColor: recipe.accentColor + '20' },
              ]}
            >
              {getRecipeImage(recipe.id, recipe.imageUri) ? (
                <Image
                  source={getRecipeImage(recipe.id, recipe.imageUri)!}
                  style={styles.dishImage}
                  resizeMode="cover"
                />
              ) : (
                <Ionicons
                  name={(recipe.iconName as any) || 'restaurant'}
                  size={38}
                  color={recipe.accentColor || colors.primary}
                />
              )}
            </View>

            <Text style={styles.title}>{recipe.title}</Text>
            <Text style={styles.subtitle}>{recipe.subtitle}</Text>

            {/* Badges */}
            <View style={styles.badgeRow}>
              <View style={styles.badge}>
                <Ionicons name="pricetag-outline" size={13} color={colors.primary} />
                <Text style={styles.badgeText}>
                  ~₱{recipe.estimatedCostPhp}
                </Text>
              </View>

              <View style={styles.badge}>
                <Ionicons name="time-outline" size={13} color={colors.tagTime} />
                <Text style={styles.badgeText}>{recipe.totalTimeMins} mins</Text>
              </View>

              <View style={styles.badge}>
                <Ionicons name="trophy-outline" size={13} color={colors.success} />
                <Text style={styles.badgeText}>{recipe.skillLevel}</Text>
              </View>
            </View>

            {/* Why it fits callout */}
            <View style={styles.whyBox}>
              <View style={styles.whyHeader}>
                <Ionicons name="heart" size={14} color={colors.primary} />
                <Text style={styles.whyTitle}>Why this is great for you today:</Text>
              </View>
              <Text style={styles.whyText}>{recipe.whyItFits}</Text>
            </View>
          </View>

          {/* Actions */}
          <View style={styles.actionRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleReroll}
              style={styles.secondaryBtn}
            >
              <Animated.View style={{ transform: [{ rotate: spinInterpolate }] }}>
                <Ionicons name="shuffle-outline" size={18} color={colors.textPrimary} />
              </Animated.View>
              <Text style={styles.secondaryBtnText}>Pick Another</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.88}
              onPress={handleStart}
              style={styles.primaryBtn}
            >
              <Ionicons name="play" size={18} color={colors.white} />
              <Text style={styles.primaryBtnText}>Start Cooking</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
    position: 'relative',
    borderWidth: 1,
    borderColor: colors.border,
  },
  closeBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    zIndex: 10,
  },
  headerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginBottom: 16,
  },
  headerPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.6,
  },
  contentContainer: {
    alignItems: 'center',
    width: '100%',
  },
  iconContainer: {
    width: 84,
    height: 84,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    overflow: 'hidden',
  },
  dishImage: {
    width: '100%',
    height: '100%',
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 16,
    paddingHorizontal: 10,
    lineHeight: 18,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginBottom: 16,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceElevated,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  whyBox: {
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
    padding: 14,
    width: '100%',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
  whyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  whyTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  whyText: {
    fontSize: 13,
    color: colors.textPrimary,
    lineHeight: 18,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  primaryBtn: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: colors.primary,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
  },
});
