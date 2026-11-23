import React from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RecipeIngredient } from '../types';
import { Colors, Shadows } from '../constants/theme';

interface SubstituteModalProps {
  visible: boolean;
  ingredient: RecipeIngredient | null;
  onClose: () => void;
}

export const SubstituteModal: React.FC<SubstituteModalProps> = ({
  visible,
  ingredient,
  onClose,
}) => {
  if (!ingredient) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={[styles.modalCard, Shadows.popover]}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.iconCircle}>
              <Ionicons name="swap-horizontal" size={20} color={Colors.primary} />
            </View>
            <View style={styles.headerInfo}>
              <Text style={styles.headerTag}>HOUSEHOLD SUBSTITUTES</Text>
              <Text style={styles.ingredientName}>{ingredient.name}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={Colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Amount in recipe */}
          <View style={styles.amountPill}>
            <Text style={styles.amountLabel}>Recipe Calls For: </Text>
            <Text style={styles.amountValue}>{ingredient.amount}</Text>
          </View>

          {/* Substitutes List */}
          <Text style={styles.substitutesHeading}>
            {ingredient.substitutes.length > 0
              ? 'Everyday Offline Kitchen Swaps:'
              : 'Pantry Note:'}
          </Text>

          {ingredient.substitutes.length > 0 ? (
            <View style={styles.substitutesList}>
              {ingredient.substitutes.map((sub, idx) => (
                <View key={idx} style={styles.substituteRow}>
                  <View style={styles.subNumber}>
                    <Text style={styles.subNumberText}>{idx + 1}</Text>
                  </View>
                  <View style={styles.subContent}>
                    <Text style={styles.subName}>{sub}</Text>
                    <Text style={styles.subHint}>
                      Use in 1:1 proportion as a direct offline replacement.
                    </Text>
                  </View>
                </View>
              ))}
            </View>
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
            <Text style={styles.doneBtnText}>Got It, Thanks!</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(25, 20, 15, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: Colors.surface,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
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
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerInfo: {
    flex: 1,
  },
  headerTag: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.primaryDark,
    letterSpacing: 0.6,
  },
  ingredientName: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textCharcoal,
  },
  closeBtn: {
    padding: 4,
  },
  amountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceSoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
  },
  amountLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  amountValue: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textCharcoal,
  },
  substitutesHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textCharcoal,
    marginBottom: 10,
  },
  substitutesList: {
    gap: 10,
    marginBottom: 18,
  },
  substituteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: Colors.accentGreenLight,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C3E0C9',
  },
  subNumber: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.accentGreenDark,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  subNumberText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.white,
  },
  subContent: {
    flex: 1,
  },
  subName: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.accentGreenDark,
  },
  subHint: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: 16,
  },
  noSubBox: {
    backgroundColor: Colors.surfaceSoft,
    padding: 12,
    borderRadius: 10,
    marginBottom: 18,
  },
  noSubText: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  doneBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  doneBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
  },
});
