import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/theme';

interface SideNavContextValue {
  openDrawer: () => void;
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
  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={openDrawer}
      style={[styles.hamburgerBtn, style]}
      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      accessibilityLabel="Open menu"
    >
      <Ionicons name="menu-outline" size={24} color={Colors.textCharcoal} />
    </TouchableOpacity>
  );
};

export const SideNavProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [drawerVisible, setDrawerVisible] = useState(false);
  const drawerSlide = useRef(new Animated.Value(280)).current;
  const drawerBackdrop = useRef(new Animated.Value(0)).current;

  const openDrawer = useCallback(() => {
    setDrawerVisible(true);
    drawerSlide.setValue(280);
    drawerBackdrop.setValue(0);
    Animated.parallel([
      Animated.timing(drawerSlide, {
        toValue: 0,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(drawerBackdrop, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start();
  }, [drawerBackdrop, drawerSlide]);

  const closeDrawer = useCallback(
    (onDone?: () => void) => {
      Animated.parallel([
        Animated.timing(drawerSlide, {
          toValue: 280,
          duration: 200,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(drawerBackdrop, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setDrawerVisible(false);
        if (onDone) onDone();
      });
    },
    [drawerBackdrop, drawerSlide]
  );

  return (
    <SideNavContext.Provider value={{ openDrawer, closeDrawer }}>
      {children}
      <Modal
        visible={drawerVisible}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={() => closeDrawer()}
      >
        <View style={styles.drawerOverlay}>
          <Animated.View style={[styles.drawerBackdrop, { opacity: drawerBackdrop }]}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => closeDrawer()} />
          </Animated.View>

          <Animated.View
            style={[
              styles.drawerPanel,
              {
                paddingTop: insets.top + 18,
                paddingBottom: insets.bottom + 24,
                transform: [{ translateX: drawerSlide }],
              },
            ]}
          >
            <View style={styles.drawerHeader}>
              <View>
                <Text style={styles.drawerBrand}>UlamMate</Text>
                <Text style={styles.drawerTagline}>Kusina Menu</Text>
              </View>
              <TouchableOpacity
                onPress={() => closeDrawer()}
                style={styles.drawerCloseBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={22} color={Colors.textCharcoal} />
              </TouchableOpacity>
            </View>

            <View style={styles.drawerLinks}>
              <TouchableOpacity
                activeOpacity={0.8}
                style={styles.drawerItem}
                onPress={() => closeDrawer(() => router.push('/(tabs)/basics'))}
              >
                <View style={[styles.drawerItemIcon, { backgroundColor: '#FEF3C7' }]}>
                  <Ionicons name="book-outline" size={20} color="#D97706" />
                </View>
                <View style={styles.drawerItemTextCol}>
                  <Text style={styles.drawerItemTitle}>Kitchen Skills</Text>
                  <Text style={styles.drawerItemSub}>Rice, gisa & heat control</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                style={styles.drawerItem}
                onPress={() => closeDrawer(() => router.push('/about'))}
              >
                <View style={[styles.drawerItemIcon, { backgroundColor: Colors.primaryLight }]}>
                  <Ionicons name="information-circle-outline" size={20} color={Colors.primary} />
                </View>
                <View style={styles.drawerItemTextCol}>
                  <Text style={styles.drawerItemTitle}>About UlamMate</Text>
                  <Text style={styles.drawerItemSub}>Reminders & app info</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.drawerFooter}>
              <Text style={styles.drawerVersion}>UlamMate v1.1.0</Text>
            </View>
          </Animated.View>
        </View>
      </Modal>
    </SideNavContext.Provider>
  );
};

const styles = StyleSheet.create({
  hamburgerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerOverlay: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  drawerBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(26, 31, 29, 0.45)',
  },
  drawerPanel: {
    width: '78%',
    maxWidth: 300,
    height: '100%',
    backgroundColor: Colors.background,
    paddingHorizontal: 18,
    borderLeftWidth: 1,
    borderLeftColor: Colors.borderWarm,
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
    borderBottomColor: Colors.borderWarm,
  },
  drawerBrand: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.primary,
  },
  drawerTagline: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  drawerCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surfaceSoft,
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
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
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
    color: Colors.textCharcoal,
  },
  drawerItemSub: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  drawerFooter: {
    marginTop: 'auto',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.borderWarm,
    alignItems: 'center',
  },
  drawerVersion: {
    fontSize: 12,
    color: Colors.textMuted,
    fontWeight: '600',
  },
});
