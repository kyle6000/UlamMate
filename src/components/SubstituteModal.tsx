import React, { useMemo } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RecipeIngredient } from '../types';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';

interface SubstituteModalProps {
  visible: boolean;
  ingredient: RecipeIngredient | null;
  activeSubstitute?: string | null;
  onSelectSubstitute?: (substituteName: string) => void;
  onRestoreOriginal?: () => void;
  onClose: () => void;
}

export const SubstituteModal: React.FC<SubstituteModalProps> = ({
  visible,
  ingredient,
  activeSubstitute,
  onSelectSubstitute,
  onRestoreOriginal,
  onClose,
}) => {
  const { width, height } = useWindowDimensions();
  const { colors, shadows } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const isCompact = width < 360;

  if (!ingredient) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, isCompact && { padding: 12 }]}>
        <View
          style={[
            styles.modalCard,
            shadows.popover,
            {
              maxHeight: Math.round(height * 0.85),
              padding: isCompact ? 16 : 20,
            },
          ]}
        >
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.iconCircle}>
              <Ionicons name="swap-horizontal" size={20} color={colors.primary} />
            </View>
            <View style={styles.headerInfo}>
              <Text style={styles.headerTag}>HOUSEHOLD SUBSTITUTES</Text>
              <Text style={[styles.ingredientName, isCompact && { fontSize: 15 }]}>
                {ingredient.name}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Amount in recipe */}
          <View style={styles.amountPill}>
            <Text style={styles.amountLabel}>Recipe Calls For: </Text>
            <Text style={styles.amountValue}>{ingredient.amount}</Text>
          </View>

          {activeSubstitute && (
            <View style={styles.activeSwapBanner}>
              <View style={styles.activeSwapInfo}>
                <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                <Text style={styles.activeSwapText}>
                  Currently using: <Text style={{ fontWeight: '800' }}>{activeSubstitute}</Text>
                </Text>
              </View>
              {onRestoreOriginal && (
                <TouchableOpacity onPress={onRestoreOriginal} style={styles.restoreBtn}>
                  <Ionicons name="refresh" size={13} color={colors.primary} />
                  <Text style={styles.restoreBtnText}>Restore Original</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Substitutes List */}
          <Text style={styles.substitutesHeading}>
            {ingredient.substitutes.length > 0
              ? 'Easy Kitchen Alternatives (Tap to Use):'
              : 'Pantry Note:'}
          </Text>

          {ingredient.substitutes.length > 0 ? (
            <ScrollView
              style={[styles.listScroll, { maxHeight: Math.round(height * 0.38) }]}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.substitutesList}>
                {ingredient.substitutes.map((sub, idx) => {
                  const isSelected = activeSubstitute === sub;
                  return (
                    <TouchableOpacity
                      key={idx}
                      activeOpacity={0.8}
                      onPress={() => onSelectSubstitute?.(sub)}
                      style={[
                        styles.substituteRow,
                        isSelected && styles.substituteRowSelected,
                      ]}
                    >
                      <View style={styles.subNumber}>
                        <Text style={styles.subNumberText}>{idx + 1}</Text>
                      </View>
                      <View style={styles.subContent}>
                        <Text style={styles.subName}>{sub}</Text>
                        <Text style={styles.subHint}>
                          Swap in the same amount (1:1) — works anytime without internet.
                        </Text>
                      </View>
                      <Ionicons
                        name={isSelected ? 'checkmark-circle' : 'chevron-forward'}
                        size={18}
                        color={isSelected ? colors.success : colors.textMuted}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          ) : (
            <View style={styles.noSubBox}>
              <Text style={styles.noSubText}>
                This is a fundamental base ingredient for this recipe. If out of stock, you can omit or adjust salt/water balance.
              </Text>
            </View>
          )}

          {/* Close button */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onClose}
            style={styles.doneBtn}
          >
            <Text style={styles.doneBtnText}>Done</Text>
          </TouchableOpacity>
        </View>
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
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerInfo: {
    flex: 1,
    minWidth: 0,
  },
  headerTag: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.6,
  },
  ingredientName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    flexShrink: 1,
  },
  closeBtn: {
    padding: 4,
    flexShrink: 0,
  },
  amountPill: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  amountLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  amountValue: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
    flexShrink: 1,
  },
  activeSwapBanner: {
    backgroundColor: colors.successSoft,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.success,
    gap: 8,
  },
  activeSwapInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  activeSwapText: {
    flex: 1,
    flexShrink: 1,
    fontSize: 12,
    color: colors.success,
  },
  restoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: colors.surface,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
  restoreBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  substitutesHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 10,
  },
  listScroll: {
    marginBottom: 14,
  },
  substitutesList: {
    gap: 10,
  },
  substituteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.successSoft,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  substituteRowSelected: {
    borderWidth: 2,
    borderColor: colors.success,
  },
  subNumber: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.accentGreenDark,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  subNumberText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.white,
  },
  subContent: {
    flex: 1,
    minWidth: 0,
  },
  subName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.success,
    flexShrink: 1,
  },
  subHint: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 16,
    flexShrink: 1,
  },
  noSubBox: {
    backgroundColor: colors.surfaceElevated,
    padding: 12,
    borderRadius: 10,
    marginBottom: 18,
  },
  noSubText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  doneBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  doneBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
  },
});
