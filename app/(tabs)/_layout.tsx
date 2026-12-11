import React, { useCallback } from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBookmarks } from '../../src/db';
import { useTheme } from '../../src/context/ThemeContext';
import { useSideNav } from '../../src/context/SideNavContext';
import { useSpotlightTargets } from '../../src/context/SpotlightContext';
import { SpotlightTargetKey } from '../../src/components/onboarding/SpotlightTour';

interface SpotlightTabButtonProps {
  targetRef?: React.RefObject<any>;
  onPress?: any;
  onLongPress?: any;
  accessibilityRole?: any;
  accessibilityState?: any;
  accessibilityLabel?: any;
  testID?: string;
  style?: any;
  children?: React.ReactNode;
}

const SpotlightTabButton = React.memo<SpotlightTabButtonProps>(
  ({
    targetRef,
    onPress,
    onLongPress,
    accessibilityRole,
    accessibilityState,
    accessibilityLabel,
    testID,
    style,
    children,
  }) => (
    <View ref={targetRef} collapsable={false} style={{ flex: 1 }}>
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        accessibilityRole={accessibilityRole}
        accessibilityState={accessibilityState}
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        style={style}
      >
        {children}
      </Pressable>
    </View>
  )
);

SpotlightTabButton.displayName = 'SpotlightTabButton';

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isSmallPhone = windowWidth < 360;
  const { bookmarks } = useBookmarks();
  const { colors } = useTheme();
  const { closeDrawer } = useSideNav();
  const spotlightTargets = useSpotlightTargets();
  const bookmarkCount = bookmarks.length > 0 ? bookmarks.length : undefined;

  const makeSpotlightTabButton = useCallback(
    (targetKey: SpotlightTargetKey) => {
      function TabBarButton(props: any) {
        return (
          <SpotlightTabButton targetRef={spotlightTargets?.[targetKey]} {...props} />
        );
      }
      return TabBarButton;
    },
    [spotlightTargets]
  );

  // Ensure bottom navigation respects device system navigation bar / gestures with ample height
  const bottomInset = Math.max(
    insets.bottom,
    Platform.OS === 'ios' ? 28 : Platform.OS === 'android' ? 16 : 14
  );
  const tabHeight = (isSmallPhone ? 62 : 68) + bottomInset;
  const iconSize = isSmallPhone ? 20 : 22;
  const homeIconSize = isSmallPhone ? 22 : 24;

  return (
    <Tabs
      screenListeners={{
        tabPress: () => closeDrawer(),
      }}
      screenOptions={{
        headerShown: false,
        animation: 'none',
        lazy: false,
        freezeOnBlur: true,
        sceneStyle: { backgroundColor: colors.background },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.tabBarBg,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: tabHeight,
          paddingBottom: bottomInset,
          paddingTop: 8,
          elevation: 8,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.05,
          shadowRadius: 4,
        },
        tabBarItemStyle: {
          justifyContent: 'center',
          alignItems: 'center',
          paddingVertical: 2,
        },
        tabBarLabelStyle: {
          fontSize: isSmallPhone ? 10 : 11,
          fontWeight: '700',
          lineHeight: isSmallPhone ? 12 : 14,
          marginTop: 2,
          paddingBottom: 2,
        },
      }}
    >
      <Tabs.Screen
        name="decide"
        options={{
          title: 'Decide',
          tabBarButton: makeSpotlightTabButton('decide'),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'sparkles' : 'sparkles-outline'}
              size={iconSize}
              color={color as string}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="pantry"
        options={{
          title: 'Pantry',
          tabBarButton: makeSpotlightTabButton('pantry'),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'basket' : 'basket-outline'}
              size={iconSize}
              color={color as string}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
          title: 'Kusina',
          tabBarButton: makeSpotlightTabButton('kusina'),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'home' : 'home-outline'}
              size={homeIconSize}
              color={color as string}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="plano"
        options={{
          title: 'Plano',
          tabBarButton: makeSpotlightTabButton('plano'),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'calendar' : 'calendar-outline'}
              size={iconSize}
              color={color as string}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="basics"
        options={{
          href: null,
          title: 'Skills',
        }}
      />
      <Tabs.Screen
        name="saved"
        options={{
          title: 'Favorites',
          tabBarButton: makeSpotlightTabButton('favorites'),
          tabBarBadge: bookmarkCount,
          tabBarBadgeStyle: {
            backgroundColor: colors.success,
            fontSize: 10,
            fontWeight: '800',
            color: colors.successOnFill,
          },
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'bookmark' : 'bookmark-outline'}
              size={iconSize}
              color={color as string}
            />
          ),
        }}
      />
    </Tabs>
  );
}
