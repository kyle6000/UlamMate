import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Animated,
  Modal,
  InteractionManager,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Recipe, CookingLogEntry } from '../../src/types';
import {
  getAllRecipes,
  getCookingHistory,
  clearCookingHistory,
  useBookmarks,
} from '../../src/db';
import { ThemeColors } from '../../src/constants/theme';
import { useTheme } from '../../src/context/ThemeContext';
import { HamburgerMenuButton } from '../../src/context/SideNavContext';
import { useResponsive } from '../../src/hooks/useResponsive';

interface SavedCardItemProps {
  recipe: Recipe;
  index: number;
  onPress: () => void;
  onToggleBookmark: () => void;
  styles: ReturnType<typeof createStyles>;
}

const SavedCardItem: React.FC<SavedCardItemProps> = React.memo(({
  recipe,
  index,
  onPress,
  onToggleBookmark,
  styles,
}) => {
  const { colors, shadows } = useTheme();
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
        style={[styles.savedCard, shadows.card]}
      >
        {/* Left Icon Box */}
        <View style={styles.iconBox}>
          <Ionicons
            name={(recipe.iconName as any) || 'restaurant-outline'}
            size={22}
            color={colors.primary}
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
          <Ionicons name="bookmark" size={20} color={colors.primary} />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
});

SavedCardItem.displayName = 'SavedCardItem';

export default function SavedScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, shadows } = useTheme();
  const { numColumns } = useResponsive();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const { bookmarks: bookmarkedIds, toggleBookmark: toggleBm } = useBookmarks();
  const [history, setHistory] = useState<CookingLogEntry[]>([]);
  const [confirmClearVisible, setConfirmClearVisible] = useState(false);

  const loadData = useCallback(async () => {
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

  const handleConfirmClearHistory = async () => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch (e) {
        // ignore
      }
    }
    await clearCookingHistory();
    setHistory([]);
    setConfirmClearVisible(false);
  };

  const bookmarkedRecipes = recipes.filter((r) =>
    bookmarkedIds.includes(r.id)
  );

  const renderSavedItem = useCallback(
    ({ item, index }: { item: Recipe; index: number }) => (
      <View style={[styles.listSection, numColumns > 1 && { flex: 1 / numColumns }]}>
        <SavedCardItem
          recipe={item}
          index={index}
          onPress={() => router.push(`/recipe/${item.id}`)}
          onToggleBookmark={() => handleToggleBookmark(item.id)}
          styles={styles}
        />
      </View>
    ),
    [router, styles, numColumns]
  );

  return (
    <View style={[styles.safeArea, { paddingTop: insets.top }]}>
      <FlatList
        key={`cols-${numColumns}`}
        numColumns={numColumns}
        style={styles.container}
        contentContainerStyle={[styles.contentContainer, { paddingBottom: insets.bottom + 88 }]}
        data={bookmarkedRecipes}
        keyExtractor={(item) => item.id}
        renderItem={renderSavedItem}
        initialNumToRender={Platform.OS === 'web' ? 50 : 8}
        maxToRenderPerBatch={10}
        windowSize={11}
        removeClippedSubviews={Platform.OS !== 'web'}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={[styles.header, { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle}>Favorites</Text>
              <Text style={styles.headerSubtitle}>
                Your go-to comfort dishes, stored 100% offline on your device.
              </Text>
            </View>
            <HamburgerMenuButton />
          </View>
        }
        ListEmptyComponent={
          <View style={styles.listSection}>
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="bookmark-outline" size={32} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>No Favorite Ulam Yet</Text>
              <Text style={styles.emptySubtitle}>
                Tap the bookmark icon on any recipe to save it here for fast 1-tap cooking!
              </Text>
              <TouchableOpacity
                onPress={() => router.push('/(tabs)/decide')}
                style={styles.exploreBtn}
              >
                <Text style={styles.exploreBtnText}>Explore Ulam Ideas</Text>
              </TouchableOpacity>
            </View>
          </View>
        }
        ListFooterComponent={
          history.length > 0 ? (
            <View style={styles.historySection}>
              <View style={styles.historyHeaderRow}>
                <Text style={styles.historyHeading}>
                  Recent Cooking History ({history.length})
                </Text>
                <TouchableOpacity
                  onPress={() => setConfirmClearVisible(true)}
                  style={styles.clearHistoryBtn}
                >
                  <Ionicons name="trash-outline" size={14} color={colors.danger} />
                  <Text style={styles.clearHistoryBtnText}>Clear</Text>
                </TouchableOpacity>
              </View>
              {history.map((log) => (
                <View key={log.id} style={styles.historyItem}>
                  <Ionicons name="checkmark-circle" size={16} color={colors.success} />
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
          ) : null
        }
      />

      {/* Clear History Confirmation Modal */}
      <Modal
        visible={confirmClearVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmClearVisible(false)}
      >
        <View style={styles.confirmOverlay}>
          <View style={[styles.confirmCard, shadows.popover]}>
            <View style={styles.confirmIconCircle}>
              <Ionicons name="trash-outline" size={26} color={colors.danger} />
            </View>
            <Text style={styles.confirmTitle}>Clear Cooking History?</Text>
            <Text style={styles.confirmBody}>
              This will permanently remove all {history.length} entries from your recent cooking history. This action cannot be undone.
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity
                onPress={() => setConfirmClearVisible(false)}
                style={styles.confirmCancelBtn}
              >
                <Text style={styles.confirmCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleConfirmClearHistory}
                style={styles.confirmDeleteBtn}
              >
                <Text style={styles.confirmDeleteText}>Clear History</Text>
              </TouchableOpacity>
            </View>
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
    color: colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  listSection: {
    paddingHorizontal: 18,
    gap: 10,
  },
  savedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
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
    color: colors.textPrimary,
  },
  metaLine: {
    fontSize: 12,
    color: colors.textMuted,
  },
  bookmarkBtn: {
    padding: 4,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
    marginTop: 10,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  emptySubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 17,
  },
  exploreBtn: {
    marginTop: 10,
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
  },
  exploreBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.white,
  },
  historySection: {
    marginTop: 24,
    paddingHorizontal: 20,
    gap: 8,
  },
  historyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  historyHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  clearHistoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: colors.mistakeBg,
    borderWidth: 1,
    borderColor: colors.mistakeBorder,
  },
  clearHistoryBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.danger,
  },
  confirmOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: colors.surface,
    borderRadius: 22,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  confirmIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.mistakeBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  confirmTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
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
  confirmCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  confirmCancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  confirmDeleteBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.danger,
    alignItems: 'center',
  },
  confirmDeleteText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  historyItemTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  historyItemDate: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 1,
  },
  cookAgainPill: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  cookAgainText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
});
