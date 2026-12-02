import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { CookingLogEntry } from '../types';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';

interface CookingActivityChartProps {
  history: CookingLogEntry[];
  onLogPress?: () => void;
}

type ChartMode = 'weeks' | 'months';

interface BarBucket {
  key: string;
  label: string;
  count: number;
  isCurrent: boolean;
  items: CookingLogEntry[];
}

function formatCookedDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MAX_BAR_HEIGHT = 86;

export const CookingActivityChart: React.FC<CookingActivityChartProps> = ({
  history,
  onLogPress,
}) => {
  const router = useRouter();
  const { colors, shadows } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [mode, setMode] = useState<ChartMode>('weeks');
  const [selectedPeriodKey, setSelectedPeriodKey] = useState<string | null>(null);

  const {
    thisMonthCount,
    lastMonthCount,
    thisMonthItems,
    lastMonthItems,
    buckets,
    latestDish,
  } = useMemo(() => {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();

    const prevDate = new Date(curYear, curMonth - 1, 1);
    const prevYear = prevDate.getFullYear();
    const prevMonth = prevDate.getMonth();

    const thisMItems: CookingLogEntry[] = [];
    const lastMItems: CookingLogEntry[] = [];

    const validEntries = history
      .map((entry) => ({
        entry,
        date: new Date(entry.cookedAt),
      }))
      .filter((x) => !Number.isNaN(x.date.getTime()));

    for (const { entry, date } of validEntries) {
      if (date.getFullYear() === curYear && date.getMonth() === curMonth) {
        thisMItems.push(entry);
      } else if (date.getFullYear() === prevYear && date.getMonth() === prevMonth) {
        lastMItems.push(entry);
      }
    }

    let computedBuckets: BarBucket[] = [];

    if (mode === 'weeks') {
      const weekBuckets: CookingLogEntry[][] = [[], [], [], []];
      const currentWeekIdx = Math.min(3, Math.floor((now.getDate() - 1) / 7));

      for (const { entry, date } of validEntries) {
        if (date.getFullYear() === curYear && date.getMonth() === curMonth) {
          const wk = Math.min(3, Math.floor((date.getDate() - 1) / 7));
          weekBuckets[wk].push(entry);
        }
      }

      computedBuckets = [
        {
          key: 'week-1',
          label: 'Week 1',
          count: weekBuckets[0].length,
          isCurrent: currentWeekIdx === 0,
          items: weekBuckets[0],
        },
        {
          key: 'week-2',
          label: 'Week 2',
          count: weekBuckets[1].length,
          isCurrent: currentWeekIdx === 1,
          items: weekBuckets[1],
        },
        {
          key: 'week-3',
          label: 'Week 3',
          count: weekBuckets[2].length,
          isCurrent: currentWeekIdx === 2,
          items: weekBuckets[2],
        },
        {
          key: 'week-4',
          label: 'Week 4+',
          count: weekBuckets[3].length,
          isCurrent: currentWeekIdx === 3,
          items: weekBuckets[3],
        },
      ];
    } else {
      computedBuckets = [];
      for (let offset = 5; offset >= 0; offset--) {
        const target = new Date(curYear, curMonth - offset, 1);
        const y = target.getFullYear();
        const m = target.getMonth();
        const matched = validEntries
          .filter(({ date }) => date.getFullYear() === y && date.getMonth() === m)
          .map((x) => x.entry);
        computedBuckets.push({
          key: `month-${y}-${m}`,
          label: MONTH_NAMES[m],
          count: matched.length,
          isCurrent: offset === 0,
          items: matched,
        });
      }
    }

    return {
      thisMonthCount: thisMItems.length,
      lastMonthCount: lastMItems.length,
      thisMonthItems: thisMItems,
      lastMonthItems: lastMItems,
      buckets: computedBuckets,
      latestDish: history[0] ?? null,
    };
  }, [history, mode]);

  const selectedPeriod = useMemo(() => {
    if (!selectedPeriodKey) return null;
    if (selectedPeriodKey === 'stat-this-month') {
      return { label: 'This Month', items: thisMonthItems };
    }
    if (selectedPeriodKey === 'stat-last-month') {
      return { label: 'Last Month', items: lastMonthItems };
    }
    const found = buckets.find((b) => b.key === selectedPeriodKey);
    return found ? { label: found.label, items: found.items } : null;
  }, [selectedPeriodKey, thisMonthItems, lastMonthItems, buckets]);

  const togglePeriod = (key: string) => {
    setSelectedPeriodKey((prev) => (prev === key ? null : key));
  };

  const maxCount = Math.max(1, ...buckets.map((b) => b.count));

  // Pre-allocate 6 animated values (4 used in weeks mode, 6 in months mode)
  const barAnims = useRef(
    Array.from({ length: 6 }, () => new Animated.Value(0))
  ).current;

  useEffect(() => {
    barAnims.forEach((anim) => anim.setValue(0));

    const animations = buckets.map((bucket, idx) => {
      const ratio = bucket.count / maxCount;
      const targetHeight = bucket.count === 0 ? 6 : Math.max(14, Math.round(ratio * MAX_BAR_HEIGHT));
      return Animated.timing(barAnims[idx], {
        toValue: targetHeight,
        duration: 420,
        delay: idx * 55,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      });
    });

    Animated.parallel(animations).start();
  }, [buckets, maxCount, barAnims]);

  const delta = thisMonthCount - lastMonthCount;
  const deltaText =
    delta > 0
      ? `+${delta} vs last month`
      : delta < 0
      ? `${delta} vs last month`
      : thisMonthCount > 0
      ? 'Same as last month'
      : 'Start cooking!';

  if (history.length === 0) {
    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onLogPress ?? (() => router.push('/(tabs)/decide'))}
        style={[
          styles.card,
          shadows.card,
          {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingVertical: 12,
            paddingHorizontal: 14,
          },
        ]}
      >
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 10,
            backgroundColor: colors.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="stats-chart" size={18} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.cardTitle, { fontSize: 14 }]}>Kusina Activity</Text>
          <Text style={[styles.cardSubtitle, { marginTop: 1 }]}>
            Log your first cooked dish to unlock your Kusina activity graph
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </TouchableOpacity>
    );
  }

  return (
    <View style={[styles.card, shadows.card]}>
      {/* Header Row */}
      <View style={styles.headerRow}>
        <View style={styles.titleCol}>
          <View style={styles.titleBadgeRow}>
            <Ionicons name="stats-chart" size={16} color={colors.primary} />
            <Text style={styles.cardTitle}>Kusina Activity</Text>
          </View>
          <Text style={styles.cardSubtitle}>
            Dishes you finished cooking
          </Text>
        </View>

        <View style={styles.modeToggle}>
          <TouchableOpacity
            onPress={() => {
              setMode('weeks');
              setSelectedPeriodKey(null);
            }}
            style={[styles.modeBtn, mode === 'weeks' && styles.modeBtnActive]}
          >
            <Text style={[styles.modeBtnText, mode === 'weeks' && styles.modeBtnTextActive]}>
              This Month
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              setMode('months');
              setSelectedPeriodKey(null);
            }}
            style={[styles.modeBtn, mode === 'months' && styles.modeBtnActive]}
          >
            <Text style={[styles.modeBtnText, mode === 'months' && styles.modeBtnTextActive]}>
              6 Months
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Summary Stats (tappable to inspect dishes) */}
      <View style={styles.statsRow}>
        <TouchableOpacity
          onPress={() => togglePeriod('stat-this-month')}
          activeOpacity={0.75}
          style={[
            styles.statBox,
            selectedPeriodKey === 'stat-this-month' && styles.statBoxActive,
          ]}
        >
          <Text style={styles.statValue}>{thisMonthCount}</Text>
          <Text style={styles.statLabel}>This Month</Text>
        </TouchableOpacity>
        <View style={styles.statDivider} />
        <TouchableOpacity
          onPress={() => togglePeriod('stat-last-month')}
          activeOpacity={0.75}
          style={[
            styles.statBox,
            selectedPeriodKey === 'stat-last-month' && styles.statBoxActive,
          ]}
        >
          <Text style={styles.statValue}>{lastMonthCount}</Text>
          <Text style={styles.statLabel}>Last Month</Text>
        </TouchableOpacity>
        <View style={styles.deltaPill}>
          <Text style={styles.deltaPillText}>{deltaText}</Text>
        </View>
      </View>

      {/* Animated Bar Graph (tap any bar to view cooked dishes) */}
      <View style={styles.chartArea}>
        {buckets.map((bucket, idx) => {
          const isSelected = selectedPeriodKey === bucket.key;
          return (
            <TouchableOpacity
              key={`${mode}-${bucket.key}`}
              onPress={() => togglePeriod(bucket.key)}
              activeOpacity={0.75}
              style={[styles.barCol, isSelected && styles.barColSelected]}
            >
              <Text style={[styles.barCount, bucket.count === 0 && styles.barCountZero]}>
                {bucket.count}
              </Text>
              <View style={styles.barTrack}>
                <Animated.View
                  style={[
                    styles.barFill,
                    {
                      height: barAnims[idx],
                      backgroundColor:
                        bucket.count === 0
                          ? colors.border
                          : isSelected || bucket.isCurrent
                          ? colors.primary
                          : colors.accentGreen,
                    },
                  ]}
                />
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.barLabel,
                  (bucket.isCurrent || isSelected) && styles.barLabelCurrent,
                ]}
              >
                {bucket.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={styles.tapHintText}>
        Tap any {mode === 'weeks' ? 'week' : 'month'} or stat above to see finished dishes
      </Text>

      {/* Cooked Dishes Breakdown for Selected Period */}
      {selectedPeriod && (
        <View style={styles.periodListBox}>
          <View style={styles.periodListHeader}>
            <Text style={styles.periodListTitle}>
              Finished in {selectedPeriod.label} ({selectedPeriod.items.length})
            </Text>
            <TouchableOpacity
              onPress={() => setSelectedPeriodKey(null)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
          {selectedPeriod.items.length === 0 ? (
            <Text style={styles.periodEmptyText}>
              No dishes finished cooking in {selectedPeriod.label}.
            </Text>
          ) : (
            <View style={styles.periodItemsWrap}>
              {selectedPeriod.items.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => router.push(`/recipe/${item.recipeId}`)}
                  activeOpacity={0.75}
                  style={styles.periodItemRow}
                >
                  <Ionicons name="checkmark-circle" size={15} color={colors.accentGreen} />
                  <Text style={styles.periodItemTitle} numberOfLines={1}>
                    {item.recipeTitle}
                  </Text>
                  <Text style={styles.periodItemDate}>{formatCookedDate(item.cookedAt)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      )}

      {/* Latest dish footer or CTA */}
      {latestDish ? (
        <View style={styles.latestRow}>
          <Ionicons name="checkmark-circle" size={15} color={colors.accentGreen} />
          <Text style={styles.latestText} numberOfLines={1}>
            Latest cooked: <Text style={styles.latestBold}>{latestDish.recipeTitle}</Text>
          </Text>
        </View>
      ) : (
        <TouchableOpacity
          onPress={onLogPress}
          activeOpacity={0.85}
          style={styles.emptyCtaRow}
        >
          <Ionicons name="add-circle-outline" size={16} color={colors.primary} />
          <Text style={styles.emptyCtaText}>
            Log your first cooked dish to watch your Kusina graph grow
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  card: {
    marginHorizontal: 18,
    marginBottom: 18,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  titleCol: {
    gap: 2,
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  cardSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceElevated,
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  modeBtnActive: {
    backgroundColor: colors.primary,
  },
  modeBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  modeBtnTextActive: {
    color: colors.white,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 12,
  },
  statBox: {
    alignItems: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statBoxActive: {
    backgroundColor: colors.primarySoft,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  statLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  statDivider: {
    width: 1,
    height: 26,
    backgroundColor: colors.border,
  },
  deltaPill: {
    marginLeft: 'auto',
    backgroundColor: colors.successSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  deltaPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.success,
  },
  chartArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: MAX_BAR_HEIGHT + 44,
    paddingTop: 8,
    paddingHorizontal: 4,
    gap: 6,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
    paddingVertical: 4,
    borderRadius: 10,
  },
  barColSelected: {
    backgroundColor: colors.primarySoft,
  },
  barCount: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  barCountZero: {
    color: colors.textMuted,
    fontWeight: '600',
  },
  barTrack: {
    width: '68%',
    maxWidth: 34,
    height: MAX_BAR_HEIGHT,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barFill: {
    width: '100%',
    borderRadius: 8,
  },
  barLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  barLabelCurrent: {
    color: colors.primary,
    fontWeight: '800',
  },
  tapHintText: {
    fontSize: 11,
    color: colors.textMuted,
    textAlign: 'center',
  },
  periodListBox: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  periodListHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  periodListTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  periodEmptyText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  periodItemsWrap: {
    gap: 6,
  },
  periodItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  periodItemTitle: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  periodItemDate: {
    fontSize: 11,
    color: colors.textMuted,
  },
  latestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  latestText: {
    flex: 1,
    fontSize: 12,
    color: colors.textSecondary,
  },
  latestBold: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  emptyCtaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  emptyCtaText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
});
