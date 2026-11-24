import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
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
import { Recipe, CookingLogEntry } from '../../src/types';
import {
  getAllRecipes,
  getCookingHistory,
  useBookmarks,
} from '../../src/db';
import { Colors, Shadows } from '../../src/constants/theme';

interface SavedCardItemProps {
  recipe: Recipe;
  index: number;
  onPress: () => void;
  onToggleBookmark: () => void;
}

const SavedCardItem: React.FC<SavedCardItemProps> = ({
  recipe,
  index,
  onPress,
  onToggleBookmark,
}) => {
  const [fadeAnim] = useState(() => new Animated.Value(0));
  const [slideAnim] = useState(() => new Animated.Value(12));
  const [scaleAnim] = useState(() => new Animated.Value(1));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        delay: Math.min(index * 40, 240),
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        friction: 8,
        tension: 60,
        delay: Math.min(index * 40, 240),
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  }, []);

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

  return (
    <Animated.View
      style={{
        opacity: fadeAnim,
        transform: [{ translateY: slideAnim }, { scale: scaleAnim }],
      }}
    >
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[styles.savedCard, Shadows.card]}
      >
        {/* Left Icon Box */}
        <View style={styles.iconBox}>
          <Ionicons
            name={(recipe.iconName as any) || 'restaurant-outline'}
            size={22}
            color={Colors.primary}
          />
        </View>

        {/* Details */}
        <View style={styles.detailsCol}>
          <Text style={styles.title} numberOfLines={1}>
            {recipe.title}
          </Text>
          <Text style={styles.metaLine}>
            ~₱{recipe.estimatedCostPhp} · {recipe.totalTimeMins} mins · {recipe.skillLevel}
          </Text>
        </View>

        {/* Bookmark Ribbon */}
        <TouchableOpacity
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          onPress={onToggleBookmark}
          style={styles.bookmarkBtn}
        >
          <Ionicons name="bookmark" size={20} color={Colors.primary} />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
};

export default function SavedScreen() {
  const router = useRouter();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const { bookmarks: bookmarkedIds, toggleBookmark: toggleBm } = useBookmarks();
  const [history, setHistory] = useState<CookingLogEntry[]>([]);

  const loadData = async () => {
    try {
      const [allRecipes, cookHistory] = await Promise.all([
        getAllRecipes(),
        getCookingHistory(),
      ]);
      setRecipes(allRecipes);
      setHistory(cookHistory);
    } catch (e) {
      console.warn('Error loading favorites screen data:', e);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleToggleBookmark = async (id: string) => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch (e) {
        // ignore
      }
    }
    await toggleBm(id);
  };

  const bookmarkedRecipes = recipes.filter((r) =>
    bookmarkedIds.includes(r.id)
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Favorites</Text>
          <Text style={styles.headerSubtitle}>
            Your go-to comfort dishes, stored 100% offline on your device.
          </Text>
        </View>

        {/* Favorites List */}
        <View style={styles.listSection}>
          {bookmarkedRecipes.length > 0 ? (
            bookmarkedRecipes.map((recipe, idx) => (
              <SavedCardItem
                key={recipe.id}
                recipe={recipe}
                index={idx}
                onPress={() => router.push(`/recipe/${recipe.id}`)}
                onToggleBookmark={() => handleToggleBookmark(recipe.id)}
              />
            ))
          ) : (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="bookmark-outline" size={32} color={Colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>No Favorite Ulam Yet</Text>
              <Text style={styles.emptySubtitle}>
                Tap the bookmark icon on any recipe to save it here for fast 1-tap cooking!
              </Text>
              <TouchableOpacity
                onPress={() => router.push('/(tabs)')}
                style={styles.exploreBtn}
              >
                <Text style={styles.exploreBtnText}>Explore Ulam Ideas</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Cooking History Section */}
        {history.length > 0 && (
          <View style={styles.historySection}>
            <Text style={styles.historyHeading}>
              Recent Cooking History ({history.length})
            </Text>
            {history.map((log) => (
              <View key={log.id} style={styles.historyItem}>
                <Ionicons name="checkmark-circle" size={16} color={Colors.accentGreenDark} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.historyItemTitle}>{log.recipeTitle}</Text>
                  <Text style={styles.historyItemDate}>
                    {new Date(log.cookedAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => router.push(`/recipe/${log.recipeId}`)}
                  style={styles.cookAgainPill}
                >
                  <Text style={styles.cookAgainText}>Cook Again</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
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
    paddingBottom: 14,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.textCharcoal,
  },
  headerSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  listSection: {
    paddingHorizontal: 18,
    gap: 10,
  },
  savedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
    gap: 12,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailsCol: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textCharcoal,
  },
  metaLine: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  bookmarkBtn: {
    padding: 4,
  },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.borderWarm,
    gap: 8,
    marginTop: 10,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textCharcoal,
  },
  emptySubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 17,
  },
  exploreBtn: {
    marginTop: 10,
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
  },
  exploreBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.white,
  },
  historySection: {
    marginTop: 24,
    paddingHorizontal: 20,
    gap: 8,
  },
  historyHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textCharcoal,
    marginBottom: 4,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
    gap: 10,
  },
  historyItemTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textCharcoal,
  },
  historyItemDate: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 1,
  },
  cookAgainPill: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  cookAgainText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
});
