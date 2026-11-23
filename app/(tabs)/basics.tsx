import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { BasicsGuide } from '../../src/types';
import { getBasicsGuides } from '../../src/db';
import { Colors, Shadows } from '../../src/constants/theme';

export default function BasicsScreen() {
  const guides = getBasicsGuides();
  // Keep first card expanded by default, exactly like Screenshot 4!
  const [expandedIds, setExpandedIds] = useState<string[]>(['perfect-rice']);

  const toggleExpand = (id: string) => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.selectionAsync();
      } catch (e) {
        // ignore
      }
    }
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Header matching Screenshot 4 */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Cooking Basics Hub</Text>
          <Text style={styles.headerSubtitle}>
            30-second visual guides for absolute beginners. No jargon.
          </Text>
        </View>

        {/* Accordion Cards List */}
        <View style={styles.accordionList}>
          {guides.map((guide, index) => {
            const isExpanded = expandedIds.includes(guide.id);
            const categoryTag =
              guide.category.toUpperCase() === 'FUNDAMENTALS'
                ? `ESSENTIAL #${index + 1} · ${guide.readTime}`
                : `${guide.category.toUpperCase()} · ${guide.readTime}`;

            return (
              <View key={guide.id} style={[styles.accordionCard, Shadows.card]}>
                {/* Header row (tap to toggle accordion) */}
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => toggleExpand(guide.id)}
                  style={styles.cardHeader}
                >
                  <View style={styles.cardHeaderLeft}>
                    <Text style={styles.tagLabel}>{categoryTag}</Text>
                    <Text style={styles.cardTitle}>{guide.title}</Text>
                  </View>

                  <View style={styles.chevronBox}>
                    <Ionicons
                      name={isExpanded ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color={Colors.textMuted}
                    />
                  </View>
                </TouchableOpacity>

                {/* Expanded Content (matching Screenshot 4) */}
                {isExpanded && (
                  <View style={styles.expandedContent}>
                    {/* Numbered Steps */}
                    <View style={styles.stepsList}>
                      {guide.steps.map((st) => (
                        <View key={st.stepNumber} style={styles.stepRow}>
                          {/* Step Number Circle */}
                          <View style={styles.stepNumCircle}>
                            <Text style={styles.stepNumText}>
                              {st.stepNumber}
                            </Text>
                          </View>

                          {/* Step text */}
                          <Text style={styles.stepInstructionText}>
                            {st.instruction}
                          </Text>
                        </View>
                      ))}
                    </View>

                    {/* Mistake to Avoid Callout Box (Screenshot 4) */}
                    {guide.commonMistakes.length > 0 && (
                      <View style={styles.mistakeCallout}>
                        <Ionicons
                          name="warning-outline"
                          size={15}
                          color="#B91C1C"
                          style={{ marginTop: 1 }}
                        />
                        <Text style={styles.mistakeCalloutText}>
                          <Text style={{ fontWeight: '800' }}>
                            Mistake to Avoid:{' '}
                          </Text>
                          {guide.commonMistakes[0].solution ||
                            guide.commonMistakes[0].mistake}
                        </Text>
                      </View>
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </View>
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
    paddingBottom: 28,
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
  accordionList: {
    paddingHorizontal: 18,
    gap: 12,
  },
  accordionCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  cardHeaderLeft: {
    flex: 1,
    gap: 4,
    paddingRight: 10,
  },
  tagLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: 0.5,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textCharcoal,
    lineHeight: 20,
  },
  chevronBox: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandedContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSoft,
    gap: 14,
  },
  stepsList: {
    gap: 10,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  stepNumCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.white,
  },
  stepInstructionText: {
    flex: 1,
    fontSize: 12,
    color: Colors.textCharcoal,
    lineHeight: 18,
  },
  mistakeCallout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FEF2F2',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  mistakeCalloutText: {
    flex: 1,
    fontSize: 12,
    color: '#991B1B',
    lineHeight: 17,
  },
});
