import React, { useMemo } from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RecipeTroubleshooting } from '../types';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';

interface TroubleshootModalProps {
  visible: boolean;
  troubleshooting: RecipeTroubleshooting[];
  recipeTitle: string;
  onClose: () => void;
}

export const TroubleshootModal: React.FC<TroubleshootModalProps> = ({
  visible,
  troubleshooting,
  recipeTitle,
  onClose,
}) => {
  const { width, height } = useWindowDimensions();
  const { colors, shadows } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const isCompact = width < 360;
  const sheetMaxHeight = Math.round(height * 0.85);
  const scrollMaxHeight = Math.max(220, Math.round(height * 0.52));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.bottomSheet,
            shadows.popover,
            {
              maxHeight: sheetMaxHeight,
              paddingHorizontal: isCompact ? 14 : 20,
            },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.iconCircle}>
                <Ionicons name="medkit" size={20} color={colors.white} />
              </View>
              <View style={styles.headerTextCol}>
                <Text style={[styles.title, isCompact && { fontSize: 16 }]}>
                  Uh-Oh, Fix My Dish!
                </Text>
                <Text style={styles.subtitle}>
                  Instant emergency rescues for {recipeTitle}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close-circle" size={26} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Fixes List */}
          <ScrollView
            style={[styles.scrollView, { maxHeight: scrollMaxHeight }]}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {troubleshooting.map((item, idx) => (
              <View key={idx} style={styles.issueCard}>
                <View style={styles.issueHeader}>
                  <Ionicons name="alert-circle" size={18} color={colors.danger} />
                  <Text style={styles.issueTitle}>{item.issue}</Text>
                </View>

                <View style={styles.fixBox}>
                  <Ionicons
                    name="shield-checkmark"
                    size={16}
                    color={colors.success}
                    style={{ marginTop: 2 }}
                  />
                  <Text style={styles.fixText}>
                    <Text style={{ fontWeight: '800' }}>How to save it: </Text>
                    {item.fix}
                  </Text>
                </View>
              </View>
            ))}

            {/* General Pinoy Cooking golden rule */}
            <View style={styles.goldenRuleBox}>
              <Ionicons name="bulb-outline" size={16} color={colors.primary} />
              <Text style={styles.goldenRuleText}>
                Remember: In Filipino cooking, ulam is meant to be eaten over hot steamed rice. If a sauce is slightly strong on its own, it will taste balanced with rice!
              </Text>
            </View>
          </ScrollView>

          {/* Close button */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onClose}
            style={styles.closeSheetBtn}
          >
            <Text style={styles.closeSheetBtnText}>Back to Cooking</Text>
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
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingTop: 20,
    paddingBottom: 28,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    minWidth: 0,
  },
  headerTextCol: {
    flex: 1,
    minWidth: 0,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 16,
    flexShrink: 1,
  },
  closeBtn: {
    padding: 4,
    flexShrink: 0,
  },
  scrollView: {
    flexGrow: 0,
  },
  scrollContent: {
    gap: 12,
    paddingBottom: 12,
  },
  issueCard: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.mistakeBorder,
    gap: 8,
  },
  issueHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  issueTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    flex: 1,
    flexShrink: 1,
    lineHeight: 20,
  },
  fixBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.successSoft,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  fixText: {
    flex: 1,
    flexShrink: 1,
    fontSize: 13,
    color: colors.success,
    lineHeight: 19,
  },
  goldenRuleBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.primarySoft,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
    marginTop: 4,
  },
  goldenRuleText: {
    flex: 1,
    flexShrink: 1,
    fontSize: 12,
    color: colors.textPrimary,
    lineHeight: 18,
  },
  closeSheetBtn: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  closeSheetBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.white,
  },
});
