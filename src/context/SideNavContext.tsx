import React, { createContext, useCallback, useContext, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import { useTheme, ThemeMode } from './ThemeContext';

interface SideNavContextValue {
  openDrawer: () => void;
  openDrawerImmediate: () => void;
  closeDrawer: (onDone?: () => void) => void;
}

const SideNavContext = createContext<SideNavContextValue | null>(null);

export function useSideNav(): SideNavContextValue {
  const ctx = useContext(SideNavContext);
  if (!ctx) {
    throw new Error('useSideNav must be used within a SideNavProvider');
  }
  return ctx;
}

export const HamburgerMenuButton: React.FC<{ style?: object }> = ({ style }) => {
  const { openDrawer } = useSideNav();
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={openDrawer}
      style={[styles.hamburgerBtn, { backgroundColor: colors.surfaceSoft }, style]}
      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      accessibilityLabel="Open menu"
    >
      <Ionicons name="menu-outline" size={24} color={colors.textPrimary} />
    </TouchableOpacity>
  );
};

const THEME_OPTIONS: { mode: ThemeMode; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { mode: 'system', label: 'System', icon: 'phone-portrait-outline' },
  { mode: 'light', label: 'Light', icon: 'sunny-outline' },
  { mode: 'dark', label: 'Dark', icon: 'moon-outline' },
];

export const SideNavProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, themeMode, setThemeMode } = useTheme();
  const { width } = useWindowDimensions();
  const drawerWidth = Math.min(width * 0.75, 400);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const drawerSlide = useSharedValue(drawerWidth);
  const drawerBackdrop = useSharedValue(0);

  const openDrawer = useCallback(() => {
    setDrawerVisible(true);
    drawerSlide.value = drawerWidth;
    drawerBackdrop.value = 0;
    drawerSlide.value = withTiming(0, {
      duration: 240,
      easing: Easing.out(Easing.cubic),
    });
    drawerBackdrop.value = withTiming(1, {
      duration: 240,
    });
  }, [drawerBackdrop, drawerSlide, drawerWidth]);

  const openDrawerImmediate = useCallback(() => {
    drawerSlide.value = 0;
    drawerBackdrop.value = 1;
    setDrawerVisible(true);
  }, [drawerBackdrop, drawerSlide]);

  const closeDrawer = useCallback(
    (onDone?: () => void) => {
      if (!drawerVisible) {
        if (onDone) onDone();
        return;
      }
      drawerSlide.value = withTiming(
        drawerWidth,
        {
          duration: 200,
          easing: Easing.in(Easing.cubic),
        },
        (finished) => {
          if (finished) {
            runOnJS(setDrawerVisible)(false);
            if (onDone) {
              runOnJS(onDone)();
            }
          }
        }
      );
      drawerBackdrop.value = withTiming(0, { duration: 200 });
    },
    [drawerBackdrop, drawerSlide, drawerVisible, drawerWidth]
  );

  const backdropAnimatedStyle = useAnimatedStyle(() => ({
    opacity: drawerBackdrop.value,
  }));

  const panelAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: drawerSlide.value }],
  }));

  const handleSelectTheme = (mode: ThemeMode) => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    setThemeMode(mode);
  };

  return (
    <SideNavContext.Provider value={{ openDrawer, openDrawerImmediate, closeDrawer }}>
      {children}
      {drawerVisible && (
        <View style={styles.drawerOverlay} pointerEvents="auto">
          <Animated.View
            style={[
              styles.drawerBackdrop,
              { backgroundColor: colors.overlay },
              backdropAnimatedStyle,
            ]}
          >
            <Pressable style={StyleSheet.absoluteFill} onPress={() => closeDrawer()} />
          </Animated.View>

          <Animated.View
            style={[
              styles.drawerPanel,
              {
                width: drawerWidth,
                backgroundColor: colors.background,
                borderLeftColor: colors.border,
                paddingTop: insets.top + 18,
                paddingBottom: insets.bottom + 24,
              },
              panelAnimatedStyle,
            ]}
          >
            <View style={[styles.drawerHeader, { borderBottomColor: colors.border }]}>
              <View>
                <Text style={[styles.drawerBrand, { color: colors.primary }]}>UlamMate</Text>
                <Text style={[styles.drawerTagline, { color: colors.textSecondary }]}>
                  Kusina Menu
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => closeDrawer()}
                style={[styles.drawerCloseBtn, { backgroundColor: colors.surfaceSoft }]}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={22} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={styles.drawerLinks}>
              <TouchableOpacity
                activeOpacity={0.8}
                style={[
                  styles.drawerItem,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
                onPress={() => closeDrawer(() => router.push('/basics'))}
              >
                <View style={[styles.drawerItemIcon, { backgroundColor: colors.warningSoft }]}>
                  <Ionicons name="book-outline" size={20} color={colors.warning} />
                </View>
                <View style={styles.drawerItemTextCol}>
                  <Text style={[styles.drawerItemTitle, { color: colors.textPrimary }]}>
                    Kitchen Skills
                  </Text>
                  <Text style={[styles.drawerItemSub, { color: colors.textSecondary }]}>
                    Rice, gisa & heat control
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                style={[
                  styles.drawerItem,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
                onPress={() => closeDrawer(() => router.push('/backup' as any))}
              >
                <View
                  style={[
                    styles.drawerItemIcon,
                    { backgroundColor: 'rgba(34, 197, 94, 0.14)' },
                  ]}
                >
                  <Ionicons name="cloud-upload-outline" size={20} color="#22C55E" />
                </View>
                <View style={styles.drawerItemTextCol}>
                  <Text style={[styles.drawerItemTitle, { color: colors.textPrimary }]}>
                    Backup & Restore
                  </Text>
                  <Text style={[styles.drawerItemSub, { color: colors.textSecondary }]}>
                    Export or import My Dishes
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                style={[
                  styles.drawerItem,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
                onPress={() => closeDrawer(() => router.push('/about'))}
              >
                <View style={[styles.drawerItemIcon, { backgroundColor: colors.primarySoft }]}>
                  <Ionicons name="information-circle-outline" size={20} color={colors.primary} />
                </View>
                <View style={styles.drawerItemTextCol}>
                  <Text style={[styles.drawerItemTitle, { color: colors.textPrimary }]}>
                    About UlamMate
                  </Text>
                  <Text style={[styles.drawerItemSub, { color: colors.textSecondary }]}>
                    Reminders & app info
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </TouchableOpacity>

              {/* Appearance Selector */}
              <View
                style={[
                  styles.appearanceCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.appearanceHeader}>
                  <View style={[styles.drawerItemIcon, { backgroundColor: colors.primarySoft }]}>
                    <Ionicons name="color-palette-outline" size={20} color={colors.primary} />
                  </View>
                  <View style={styles.drawerItemTextCol}>
                    <Text style={[styles.drawerItemTitle, { color: colors.textPrimary }]}>
                      Appearance
                    </Text>
                    <Text style={[styles.drawerItemSub, { color: colors.textSecondary }]}>
                      Kusina light & dark theme
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.segmentedTrack,
                    { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                  ]}
                >
                  {THEME_OPTIONS.map((opt) => {
                    const active = themeMode === opt.mode;
                    return (
                      <TouchableOpacity
                        key={opt.mode}
                        activeOpacity={0.8}
                        onPress={() => handleSelectTheme(opt.mode)}
                        style={[
                          styles.segmentedOption,
                          active && {
                            backgroundColor: colors.primary,
                          },
                        ]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={`Theme ${opt.label}`}
                      >
                        <Ionicons
                          name={opt.icon}
                          size={14}
                          color={active ? colors.white : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.segmentedText,
                            { color: active ? colors.white : colors.textSecondary },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>

            <View style={[styles.drawerFooter, { borderTopColor: colors.border }]}>
              <Text style={[styles.drawerVersion, { color: colors.textMuted }]}>
                UlamMate v{Constants.expoConfig?.version ?? '1.2.0'}
              </Text>
            </View>
          </Animated.View>
        </View>
      )}
    </SideNavContext.Provider>
  );
};

const styles = StyleSheet.create({
  hamburgerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    elevation: 9999,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  drawerBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  drawerPanel: {
    height: '100%',
    paddingHorizontal: 18,
    borderLeftWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: -4, height: 0 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 12,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  drawerBrand: {
    fontSize: 20,
    fontWeight: '800',
  },
  drawerTagline: {
    fontSize: 12,
    marginTop: 2,
  },
  drawerCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerLinks: {
    marginTop: 18,
    gap: 10,
  },
  drawerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
  },
  drawerItemIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerItemTextCol: {
    flex: 1,
    gap: 2,
  },
  drawerItemTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  drawerItemSub: {
    fontSize: 12,
  },
  appearanceCard: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    gap: 12,
  },
  appearanceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  segmentedTrack: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
    borderWidth: 1,
    gap: 4,
  },
  segmentedOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: 9,
  },
  segmentedText: {
    fontSize: 12,
    fontWeight: '700',
  },
  drawerFooter: {
    marginTop: 'auto',
    paddingTop: 16,
    borderTopWidth: 1,
    alignItems: 'center',
  },
  drawerVersion: {
    fontSize: 12,
    fontWeight: '600',
  },
});
