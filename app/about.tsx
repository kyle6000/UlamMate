import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  View,
  Text,
  ScrollView,
  Switch,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ThemeColors } from '../src/constants/theme';
import { useTheme } from '../src/context/ThemeContext';
import { useSideNav } from '../src/context/SideNavContext';
import { ScreenBackButton } from '../src/components/ScreenBackButton';
import {
  disableMealNotifications,
  enableMealNotifications,
  getSavedNotificationsEnabled,
  sendImmediateNotification,
} from '../src/utils/notifications';

export default function AboutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { openDrawerImmediate } = useSideNav();
  const { colors, shadows, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [notifsEnabled, setNotifsEnabled] = useState(false);
  const [notifBusy, setNotifBusy] = useState(false);
  const [creditsExpanded, setCreditsExpanded] = useState(false);

  useEffect(() => {
    getSavedNotificationsEnabled().then(setNotifsEnabled);
  }, []);

  const handleToggleNotifications = async (nextValue: boolean) => {
    if (notifBusy) return;
    setNotifBusy(true);
    try {
      if (nextValue) {
        const res = await enableMealNotifications();
        if (res.granted) {
          setNotifsEnabled(true);
        } else {
          setNotifsEnabled(false);
          if (Platform.OS !== 'web') {
            Alert.alert(
              'Permission Needed',
              'Please allow notifications for UlamMate in your device Settings to receive meal reminders.'
            );
          }
        }
      } else {
        await disableMealNotifications();
        setNotifsEnabled(false);
      }
    } finally {
      setNotifBusy(false);
    }
  };

  const handleTestNotification = async () => {
    if (Platform.OS === 'web') return;
    if (!notifsEnabled) {
      const res = await enableMealNotifications();
      if (!res.granted) {
        Alert.alert(
          'Permission Needed',
          'Enable notifications first in your device Settings to test meal alerts.'
        );
        return;
      }
      setNotifsEnabled(true);
      return;
    }
    await sendImmediateNotification(
      'UlamMate Test Reminder 🍲',
      'Your daily 6:00 AM (Almusal), 12:00 PM (Tanghalian), and 6:00 PM (Hapunan) dish picks are working!'
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.contentContainer,
          { paddingBottom: insets.bottom + 88 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header with Back to Menu Button */}
        <View style={styles.header}>
          <ScreenBackButton
            onPress={() => {
              openDrawerImmediate();
              router.back();
            }}
            label="Back to Menu"
            style={styles.backBtnMargin}
          />
          <Text style={styles.headerTitle}>About UlamMate</Text>
          <Text style={styles.headerSubtitle}>
            Your everyday Filipino cooking companion and recipe guide.
          </Text>
        </View>

        {/* What UlamMate Does */}
        <View style={[styles.infoSection, shadows.card]}>
          <Text style={styles.sectionHeading}>What makes UlamMate special?</Text>

          {/* Feature 1 */}
          <View style={styles.featureRow}>
            <View style={[styles.featureIconBox, { backgroundColor: colors.warningSoft }]}>
              <Ionicons name="restaurant" size={20} color={colors.warning} />
            </View>
            <View style={styles.featureTextCol}>
              <Text style={styles.featureTitle}>35 Everyday Filipino Recipes</Text>
              <Text style={styles.featureDesc}>
                From quick 15-minute budget classics (under ₱150) to hearty weekend stews, each recipe is tested with sensory cooking cues and zero jargon.
              </Text>
            </View>
          </View>

          {/* Feature 2 */}
          <View style={styles.featureRow}>
            <View style={[styles.featureIconBox, { backgroundColor: colors.successSoft }]}>
              <Ionicons name="basket" size={20} color={colors.success} />
            </View>
            <View style={styles.featureTextCol}>
              <Text style={styles.featureTitle}>Pantry Ingredient Matcher</Text>
              <Text style={styles.featureDesc}>
                Tap the items in your fridge or kitchen pantry and UlamMate instantly shows you what dishes you can cook right now.
              </Text>
            </View>
          </View>

          {/* Feature 3 */}
          <View style={styles.featureRow}>
            <View style={[styles.featureIconBox, { backgroundColor: colors.mistakeBg }]}>
              <Ionicons name="sparkles" size={20} color={colors.danger} />
            </View>
            <View style={styles.featureTextCol}>
              <Text style={styles.featureTitle}>Zero-Stress Decision Maker</Text>
              <Text style={styles.featureDesc}>
                Can't decide? Let UlamMate randomly select an approachable dish tailored to your available time and budget with one tap.
              </Text>
            </View>
          </View>

          {/* Feature 4 */}
          <View style={styles.featureRow}>
            <View
              style={[
                styles.featureIconBox,
                { backgroundColor: isDark ? '#252B48' : '#E0E7FF' },
              ]}
            >
              <Ionicons name="cloud-offline" size={20} color={isDark ? '#818CF8' : '#4338CA'} />
            </View>
            <View style={styles.featureTextCol}>
              <Text style={styles.featureTitle}>100% Offline & Private</Text>
              <Text style={styles.featureDesc}>
                All recipes, bookmarks, and timers live directly on your phone. No internet connection, login, or tracking required.
              </Text>
            </View>
          </View>
        </View>

        {/* Meal Notifications Settings */}
        <View style={[styles.infoSection, shadows.card]}>
          <Text style={styles.sectionHeading}>Meal Reminders</Text>
          <View style={styles.notifSettingRow}>
            <View style={styles.featureTextCol}>
              <Text style={styles.featureTitle}>Daily Meal Notifications</Text>
              <Text style={styles.featureDesc}>
                Dish-specific meal picks at 6:00 AM (Almusal), 12:00 PM (Tanghalian), and 6:00 PM (Hapunan).
              </Text>
            </View>
            <Switch
              value={notifsEnabled}
              onValueChange={handleToggleNotifications}
              disabled={notifBusy}
              trackColor={{ false: colors.pillInactiveBorder, true: colors.primarySoftBorder }}
              thumbColor={notifsEnabled ? colors.primary : colors.textMuted}
            />
          </View>
          {Platform.OS !== 'web' && (
            <TouchableOpacity
              onPress={handleTestNotification}
              style={styles.testNotifBtn}
              activeOpacity={0.85}
            >
              <Ionicons name="notifications-outline" size={16} color={colors.primary} />
              <Text style={styles.testNotifBtnText}>Send Test Notification</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Photo Credits (Collapsible) */}
        <View style={[styles.infoSection, shadows.card]}>
          <TouchableOpacity
            onPress={() => setCreditsExpanded((prev) => !prev)}
            style={styles.creditsHeaderRow}
            activeOpacity={0.8}
          >
            <View style={styles.featureTextCol}>
              <Text style={styles.sectionHeading}>Photo Credits</Text>
              <Text style={styles.featureDesc}>
                Wikimedia Commons attributions (all images resized for mobile).
              </Text>
            </View>
            <Ionicons
              name={creditsExpanded ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={colors.textSecondary}
            />
          </TouchableOpacity>

          {creditsExpanded && (
            <View style={styles.creditsList}>
              {[
                'Adobong Itlog (stand-in) — Chloe Lim · CC BY 2.0',
                'Tortang Corned Beef — Obsidian Soul · CC0',
                'Ginisang Upo — RamaGaspar · CC BY-SA 4.0',
                'Laswa Ilonggo — Kguirnela · CC BY-SA 4.0',
                'Kansi Bacolod — Nuwordlife0rder · CC BY-SA 4.0',
                'Pan-Seared Chicken Inasal — Elmer B. Domingo / Aerous · CC BY-SA 3.0',
                'Ilocano Igado — Joost Nusselder · CC BY 2.0',
                'Chicken Piaparan — Lokalpedia · CC BY-SA 4.0',
                'Pork Estofado — Valenzuela400 · CC BY-SA 4.0',
                'Garlic Beef Salpicao — Chammy17 · CC BY-SA 4.0',
                'Escabecheng Isda — Obsidian Soul · CC BY-SA 4.0',
                'Beef Pares — Obsidian Soul · CC0',
                'Ginisang Ampalaya with Egg — FBenjr123 · CC BY-SA 4.0',
                'Paksiw na Bangus — Ramon FVelasquez · CC0',
                'Ginataang Kalabasa at Sitaw — Judgefloro · CC BY-SA 4.0',
              ].map((line) => (
                <Text key={line} style={styles.creditItem}>
                  • {line} · resized for mobile
                </Text>
              ))}
            </View>
          )}
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Made with ❤️ for every Filipino home cook.
          </Text>
          <Text style={styles.copyrightText}>
            © 2026 UlamMate · Developed by Kyle Benjamin
          </Text>
          <Text style={styles.footerVersionText}>
            Version 1.1.0
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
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
    paddingHorizontal: 18,
    gap: 16,
  },
  header: {
    paddingTop: 8,
    paddingBottom: 6,
    paddingHorizontal: 4,
  },
  backBtnMargin: {
    marginBottom: 8,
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
    lineHeight: 18,
  },
  infoSection: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 16,
  },
  notifSettingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  testNotifBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
  testNotifBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  sectionHeading: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  creditsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  creditsList: {
    gap: 6,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  creditItem: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.textSecondary,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  featureIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  featureTextCol: {
    flex: 1,
    gap: 3,
  },
  featureTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  featureDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 14,
    gap: 4,
  },
  footerText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  copyrightText: {
    fontSize: 11,
    color: colors.textMuted,
  },
  footerVersionText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    marginTop: 2,
  },
});
