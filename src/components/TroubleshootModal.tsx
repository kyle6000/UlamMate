import React from 'react';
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
import { Colors, Shadows } from '../constants/theme';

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
            Shadows.popover,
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
                <Ionicons name="medkit" size={20} color={Colors.white} />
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
              <Ionicons name="close-circle" size={26} color={Colors.textMuted} />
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
                  <Ionicons name="alert-circle" size={18} color="#DC2626" />
                  <Text style={styles.issueTitle}>{item.issue}</Text>
                </View>

                <View style={styles.fixBox}>
                  <Ionicons
                    name="shield-checkmark"
                    size={16}
                    color={Colors.accentGreenDark}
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
              <Ionicons name="bulb-outline" size={16} color={Colors.primary} />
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

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(25, 20, 15, 0.6)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingTop: 20,
    paddingBottom: 28,
    borderTopWidth: 1,
    borderTopColor: Colors.borderWarm,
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
    borderBottomColor: Colors.borderWarm,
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
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textCharcoal,
  },
  subtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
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
    backgroundColor: Colors.surfaceSoft,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FECACA',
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
    color: Colors.textCharcoal,
    flex: 1,
    flexShrink: 1,
    lineHeight: 20,
  },
  fixBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: Colors.accentGreenLight,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#C3E0C9',
  },
  fixText: {
    flex: 1,
    flexShrink: 1,
    fontSize: 13,
    color: Colors.accentGreenDark,
    lineHeight: 19,
  },
  goldenRuleBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: Colors.primaryLight,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.primarySoftBorder,
    marginTop: 4,
  },
  goldenRuleText: {
    flex: 1,
    flexShrink: 1,
    fontSize: 12,
    color: Colors.textCharcoal,
    lineHeight: 18,
  },
  closeSheetBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  closeSheetBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.white,
  },
});
