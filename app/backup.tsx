import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { ThemeColors } from '../src/constants/theme';
import { useTheme } from '../src/context/ThemeContext';
import { useSideNav } from '../src/context/SideNavContext';
import { useResponsive } from '../src/hooks/useResponsive';
import { ScreenBackButton } from '../src/components/ScreenBackButton';
import { getCustomRecipes } from '../src/db';
import {
  BackupImportPreview,
  BackupMeta,
  ImportMode,
  getBackupMeta,
  parseAndValidateBackup,
  pickBackupFile,
  restoreBackupDishes,
  saveBackupToPhone,
  shareBackupCopy,
} from '../src/utils/recipeBackup';

function formatReadableDate(iso: string | null): string {
  if (!iso) return 'Not backed up yet';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Not backed up yet';
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Not backed up yet';
  }
}

export default function BackupScreen() {
  const router = useRouter();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { openDrawerImmediate } = useSideNav();
  const fromDecide = from === 'decide';
  const { colors, isDark } = useTheme();
  const { isTablet, horizontalPadding } = useResponsive();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const containerMaxWidth = isTablet ? 720 : undefined;

  const [dishCount, setDishCount] = useState(0);
  const [photoCount, setPhotoCount] = useState(0);
  const [meta, setMeta] = useState<BackupMeta>({
    lastBackupAt: null,
    lastBackupDishCount: 0,
  });
  const [includePhotos, setIncludePhotos] = useState(true);
  const [busyAction, setBusyAction] = useState<'save' | 'share' | 'pick' | 'restore' | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  // Import preview modal
  const [importPreview, setImportPreview] = useState<BackupImportPreview | null>(null);
  const [importFileName, setImportFileName] = useState<string>('');
  const [importMode, setImportMode] = useState<ImportMode>('add_new');

  const refreshStats = useCallback(async () => {
    const [custom, backupMeta] = await Promise.all([
      getCustomRecipes(),
      getBackupMeta(),
    ]);
    setDishCount(custom.length);
    setPhotoCount(custom.filter((d) => Boolean(d.imageUri)).length);
    setMeta(backupMeta);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshStats();
    }, [refreshStats])
  );

  const estimatedSizeLabel = useMemo(() => {
    if (dishCount === 0) return '0 KB';
    const baseKb = dishCount * 3;
    const photoKb = includePhotos ? photoCount * 220 : 0;
    const totalKb = baseKb + photoKb;
    if (totalKb >= 1024) return `~${(totalKb / 1024).toFixed(1)} MB`;
    return `~${totalKb} KB`;
  }, [dishCount, includePhotos, photoCount]);

  const hasUnsavedChanges =
    dishCount > 0 &&
    (!meta.lastBackupAt || dishCount > meta.lastBackupDishCount);

  const handleSaveToPhone = async () => {
    if (dishCount === 0 || busyAction) return;
    setBusyAction('save');
    setStatusBanner(null);
    try {
      const res = await saveBackupToPhone(includePhotos);
      if (res.cancelled) return;
      if (res.saved) {
        if (Platform.OS !== 'web') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
        setStatusBanner({
          kind: 'success',
          text: `Saved ${res.dishCount ?? dishCount} dish${
            (res.dishCount ?? dishCount) === 1 ? '' : 'es'
          } to ${res.filename ?? 'backup file'}.`,
        });
        await refreshStats();
      } else {
        setStatusBanner({
          kind: 'error',
          text: 'Could not save backup file. Please try Share / Send Copy instead.',
        });
      }
    } catch {
      setStatusBanner({
        kind: 'error',
        text: 'Could not save backup file. Please try again.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleShareCopy = async () => {
    if (dishCount === 0 || busyAction) return;
    setBusyAction('share');
    setStatusBanner(null);
    try {
      const res = await shareBackupCopy(includePhotos);
      if (res.shared) {
        setStatusBanner({
          kind: 'success',
          text: `Prepared backup (${res.filename ?? 'JSON'}) with ${
            res.dishCount ?? dishCount
          } dish${(res.dishCount ?? dishCount) === 1 ? '' : 'es'}.`,
        });
        await refreshStats();
      } else {
        setStatusBanner({
          kind: 'error',
          text: 'Sharing is not available on this device.',
        });
      }
    } catch {
      setStatusBanner({
        kind: 'error',
        text: 'Could not share backup copy. Please try again.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePickBackup = async () => {
    if (busyAction) return;
    setBusyAction('pick');
    setStatusBanner(null);
    try {
      const picked = await pickBackupFile();
      if (picked.cancelled) return;
      if ('error' in picked) {
        setStatusBanner({ kind: 'error', text: picked.error });
        return;
      }

      const existing = await getCustomRecipes();
      const existingIds = new Set(existing.map((r) => r.id));
      const validated = parseAndValidateBackup(picked.rawJson, existingIds);

      if (!validated.ok) {
        if (Platform.OS !== 'web') {
          Alert.alert('Invalid Backup File', validated.error);
        }
        setStatusBanner({ kind: 'error', text: validated.error });
        return;
      }

      setImportFileName(picked.fileName);
      setImportMode('add_new');
      setImportPreview(validated.preview);
    } catch {
      setStatusBanner({
        kind: 'error',
        text: 'Could not open backup file. Please try again.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmRestore = async () => {
    if (!importPreview || busyAction) return;
    setBusyAction('restore');
    try {
      const result = await restoreBackupDishes(importPreview, importMode);
      setImportPreview(null);
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      setStatusBanner({
        kind: 'success',
        text: `Restored ${result.restoredCount} dish${
          result.restoredCount === 1 ? '' : 'es'
        }${
          result.photosRestored > 0
            ? ` and ${result.photosRestored} photo${
                result.photosRestored === 1 ? '' : 's'
              }`
            : ''
        }${
          result.skippedCount > 0 ? ` (${result.skippedCount} skipped)` : ''
        }.`,
      });
      await refreshStats();
    } catch {
      setImportPreview(null);
      setStatusBanner({
        kind: 'error',
        text: 'Something went wrong while restoring dishes. Please try again.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Top Bar */}
      <View style={[styles.topBar, { paddingHorizontal: horizontalPadding }]}>
        <View style={[styles.topBarInner, containerMaxWidth ? { maxWidth: containerMaxWidth } : null]}>
          <ScreenBackButton
            onPress={() => {
              if (!fromDecide) {
                openDrawerImmediate();
              }
              router.back();
            }}
            label={fromDecide ? 'Back' : 'Back to Menu'}
          />
          <Text style={styles.topBarTitle}>Backup & Restore</Text>
          <View style={{ width: 64 }} />
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalPadding },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.contentInner,
            containerMaxWidth ? { maxWidth: containerMaxWidth } : null,
          ]}
        >
          {/* Status Feedback Banner */}
          {statusBanner && (
            <View
              style={[
                styles.feedbackBanner,
                statusBanner.kind === 'success'
                  ? styles.feedbackSuccess
                  : styles.feedbackError,
              ]}
            >
              <Ionicons
                name={
                  statusBanner.kind === 'success'
                    ? 'checkmark-circle'
                    : 'alert-circle'
                }
                size={18}
                color={
                  statusBanner.kind === 'success' ? '#22C55E' : colors.danger
                }
              />
              <Text
                style={[
                  styles.feedbackText,
                  {
                    color:
                      statusBanner.kind === 'success'
                        ? isDark
                          ? '#86EFAC'
                          : '#166534'
                        : colors.danger,
                  },
                ]}
              >
                {statusBanner.text}
              </Text>
            </View>
          )}

          {/* Backup Status Card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>My Dishes Backup Status</Text>
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{dishCount}</Text>
                <Text style={styles.statLabel}>Custom Dishes</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{photoCount}</Text>
                <Text style={styles.statLabel}>Saved Photos</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{estimatedSizeLabel}</Text>
                <Text style={styles.statLabel}>Est. Size</Text>
              </View>
            </View>

            <View style={styles.lastBackupRow}>
              <Ionicons
                name="time-outline"
                size={15}
                color={colors.textSecondary}
              />
              <Text style={styles.lastBackupText}>
                Last saved: {formatReadableDate(meta.lastBackupAt)}
              </Text>
            </View>

            {hasUnsavedChanges && (
              <View style={styles.amberNotice}>
                <Ionicons name="warning-outline" size={16} color="#F59E0B" />
                <Text style={styles.amberNoticeText}>
                  You have custom dishes not yet included in a saved backup.
                </Text>
              </View>
            )}
          </View>

          {/* Save Backup Section */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Save Backup</Text>
            <Text style={styles.cardDesc}>
              Export your custom dishes to an offline JSON file you can keep on
              your phone or send to Google Drive.
            </Text>

            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.toggleLabel}>Include dish photos</Text>
                <Text style={styles.toggleSub}>
                  Embeds photos inside the backup file for full offline restore.
                </Text>
              </View>
              <Switch
                value={includePhotos}
                onValueChange={setIncludePhotos}
                trackColor={{
                  false: colors.pillInactiveBorder,
                  true: 'rgba(34, 197, 94, 0.45)',
                }}
                thumbColor={includePhotos ? '#22C55E' : colors.textMuted}
              />
            </View>

            <TouchableOpacity
              onPress={handleSaveToPhone}
              disabled={dishCount === 0 || busyAction !== null}
              style={[
                styles.primaryBtn,
                (dishCount === 0 || busyAction !== null) && styles.btnDisabled,
              ]}
              activeOpacity={0.88}
            >
              {busyAction === 'save' ? (
                <ActivityIndicator size="small" color="#0A0F0D" />
              ) : (
                <>
                  <Ionicons name="download-outline" size={19} color="#0A0F0D" />
                  <Text style={styles.primaryBtnText}>Save to Phone</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleShareCopy}
              disabled={dishCount === 0 || busyAction !== null}
              style={[
                styles.secondaryBtn,
                (dishCount === 0 || busyAction !== null) && styles.btnDisabled,
              ]}
              activeOpacity={0.85}
            >
              {busyAction === 'share' ? (
                <ActivityIndicator size="small" color={colors.textPrimary} />
              ) : (
                <>
                  <Ionicons
                    name="share-social-outline"
                    size={18}
                    color={colors.textPrimary}
                  />
                  <Text style={styles.secondaryBtnText}>Share / Send Copy</Text>
                </>
              )}
            </TouchableOpacity>

            {dishCount === 0 && (
              <Text style={styles.emptyHint}>
                Add at least 1 custom dish in Decide → My Dishes before creating a backup.
              </Text>
            )}
          </View>

          {/* Restore Backup Section */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Restore Backup</Text>
            <Text style={styles.cardDesc}>
              Import a previously saved UlamMate JSON backup. Built-in recipes,
              favorites, pantry items, and Plano lists are never overwritten.
            </Text>

            <TouchableOpacity
              onPress={handlePickBackup}
              disabled={busyAction !== null}
              style={[
                styles.secondaryBtn,
                { borderColor: '#22C55E' },
                busyAction !== null && styles.btnDisabled,
              ]}
              activeOpacity={0.85}
            >
              {busyAction === 'pick' ? (
                <ActivityIndicator size="small" color="#22C55E" />
              ) : (
                <>
                  <Ionicons
                    name="folder-open-outline"
                    size={18}
                    color="#22C55E"
                  />
                  <Text style={[styles.secondaryBtnText, { color: '#22C55E' }]}>
                    Choose Backup File
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Import Preview & Conflict Modal */}
      <Modal
        visible={importPreview !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setImportPreview(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Restore Preview</Text>
            <Text style={styles.modalFileName} numberOfLines={1}>
              {importFileName}
            </Text>

            {importPreview && (
              <View style={styles.previewStatsGrid}>
                <Text style={styles.previewStatLine}>
                  • Dishes found: <Text style={styles.bold}>{importPreview.totalFound}</Text>
                </Text>
                <Text style={styles.previewStatLine}>
                  • Embedded photos: <Text style={styles.bold}>{importPreview.withPhotosCount}</Text>
                </Text>
                <Text style={styles.previewStatLine}>
                  • Brand new dishes: <Text style={styles.bold}>{importPreview.newCount}</Text>
                </Text>
                <Text style={styles.previewStatLine}>
                  • Already on device: <Text style={styles.bold}>{importPreview.existingCount}</Text>
                </Text>
              </View>
            )}

            <Text style={styles.modeHeading}>Import Mode</Text>
            <TouchableOpacity
              onPress={() => setImportMode('add_new')}
              style={[
                styles.modeOption,
                importMode === 'add_new' && styles.modeOptionActive,
              ]}
            >
              <Ionicons
                name={
                  importMode === 'add_new'
                    ? 'radio-button-on'
                    : 'radio-button-off'
                }
                size={18}
                color={importMode === 'add_new' ? '#22C55E' : colors.textMuted}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.modeTitle}>Add New Only (Safest)</Text>
                <Text style={styles.modeSub}>
                  Skips dishes whose ID already exists on your device.
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setImportMode('overwrite')}
              style={[
                styles.modeOption,
                importMode === 'overwrite' && styles.modeOptionActive,
              ]}
            >
              <Ionicons
                name={
                  importMode === 'overwrite'
                    ? 'radio-button-on'
                    : 'radio-button-off'
                }
                size={18}
                color={importMode === 'overwrite' ? '#22C55E' : colors.textMuted}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.modeTitle}>Overwrite Matching</Text>
                <Text style={styles.modeSub}>
                  Updates existing custom dishes with matching IDs.
                </Text>
              </View>
            </TouchableOpacity>

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setImportPreview(null)}
                style={styles.modalCancelBtn}
                disabled={busyAction === 'restore'}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleConfirmRestore}
                style={styles.modalConfirmBtn}
                disabled={busyAction === 'restore'}
              >
                {busyAction === 'restore' ? (
                  <ActivityIndicator size="small" color="#0A0F0D" />
                ) : (
                  <Text style={styles.modalConfirmText}>Restore Now</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: isDark ? '#0A0F0D' : colors.background,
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
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      paddingTop: 16,
      paddingBottom: 32,
      alignItems: 'center',
    },
    contentInner: {
      width: '100%',
      gap: 14,
    },
    feedbackBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
    },
    feedbackSuccess: {
      backgroundColor: 'rgba(34, 197, 94, 0.12)',
      borderColor: 'rgba(34, 197, 94, 0.4)',
    },
    feedbackError: {
      backgroundColor: colors.mistakeBg,
      borderColor: colors.mistakeBorder,
    },
    feedbackText: {
      flex: 1,
      fontSize: 13,
      fontWeight: '600',
    },
    card: {
      backgroundColor: isDark ? '#111815' : colors.surface,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 12,
    },
    cardTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    cardDesc: {
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 19,
    },
    statsRow: {
      flexDirection: 'row',
      gap: 10,
    },
    statBox: {
      flex: 1,
      backgroundColor: isDark ? '#0A0F0D' : colors.surfaceElevated,
      borderRadius: 12,
      paddingVertical: 12,
      paddingHorizontal: 8,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },
    statValue: {
      fontSize: 18,
      fontWeight: '800',
      color: '#22C55E',
    },
    statLabel: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
      textAlign: 'center',
    },
    lastBackupRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    lastBackupText: {
      fontSize: 12,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    amberNotice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: 'rgba(245, 158, 11, 0.12)',
      borderWidth: 1,
      borderColor: 'rgba(245, 158, 11, 0.35)',
      borderRadius: 10,
      padding: 10,
    },
    amberNoticeText: {
      flex: 1,
      fontSize: 12,
      fontWeight: '600',
      color: isDark ? '#FCD34D' : '#92400E',
    },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 4,
    },
    toggleLabel: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    toggleSub: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    primaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: '#22C55E',
      borderRadius: 12,
      paddingVertical: 13,
    },
    primaryBtnText: {
      fontSize: 14,
      fontWeight: '800',
      color: '#0A0F0D',
    },
    secondaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: isDark ? '#0A0F0D' : colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingVertical: 12,
    },
    secondaryBtnText: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    btnDisabled: {
      opacity: 0.45,
    },
    emptyHint: {
      fontSize: 12,
      color: colors.textMuted,
      textAlign: 'center',
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.6)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20,
    },
    modalCard: {
      width: '100%',
      maxWidth: 420,
      backgroundColor: isDark ? '#111815' : colors.surface,
      borderRadius: 18,
      padding: 20,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 12,
    },
    modalTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    modalFileName: {
      fontSize: 12,
      color: colors.textMuted,
      marginTop: -6,
    },
    previewStatsGrid: {
      backgroundColor: isDark ? '#0A0F0D' : colors.surfaceElevated,
      borderRadius: 12,
      padding: 12,
      gap: 4,
      borderWidth: 1,
      borderColor: colors.border,
    },
    previewStatLine: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    bold: {
      fontWeight: '800',
      color: colors.textPrimary,
    },
    modeHeading: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textPrimary,
      marginTop: 2,
    },
    modeOption: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: isDark ? '#0A0F0D' : colors.surfaceElevated,
    },
    modeOptionActive: {
      borderColor: '#22C55E',
      backgroundColor: 'rgba(34, 197, 94, 0.08)',
    },
    modeTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    modeSub: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    modalActions: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 4,
    },
    modalCancelBtn: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    modalCancelText: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    modalConfirmBtn: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 12,
      borderRadius: 12,
      backgroundColor: '#22C55E',
    },
    modalConfirmText: {
      fontSize: 14,
      fontWeight: '800',
      color: '#0A0F0D',
    },
  });
