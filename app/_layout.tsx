import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, Platform, InteractionManager } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import * as Updates from 'expo-updates';
import { initDatabase, getUserName, saveUserName } from '../src/db';
import { Colors } from '../src/constants/theme';
import {
  OnboardingFlow,
  OnboardingPreferences,
} from '../src/components/onboarding/OnboardingFlow';
import {
  SpotlightTour,
  SpotlightTargetKey,
} from '../src/components/onboarding/SpotlightTour';
import {
  SpotlightProvider,
  useSpotlightTargets,
} from '../src/context/SpotlightContext';
import { SideNavProvider } from '../src/context/SideNavContext';
import {
  configureNotificationHandler,
  ensureAndroidNotificationChannel,
} from '../src/utils/notifications';

const ONBOARDING_PREFS_KEY = 'ulammate_onboarding_prefs_v1';
const ROOT_BG = '#FFFDF9';

function RootLayoutContent() {
  const router = useRouter();
  const spotlightTargets = useSpotlightTargets();
  const [checkingName, setCheckingName] = useState(true);
  const [userName, setUserName] = useState<string | null>(null);
  const [tourVisible, setTourVisible] = useState(false);

  useEffect(() => {
    // Configure foreground notification handler as early as possible
    if (Platform.OS !== 'web') {
      configureNotificationHandler();
      ensureAndroidNotificationChannel().catch(() => {});
    }

    async function bootstrap() {
      // OTA update check in production builds
      if (!__DEV__ && Platform.OS !== 'web') {
        try {
          const update = await Updates.checkForUpdateAsync();
          if (update.isAvailable) {
            await Updates.fetchUpdateAsync();
            await Updates.reloadAsync();
            return; // reloadAsync() restarts the JS bundle; nothing below runs
          }
        } catch {
          // Offline or error – fall through to cached bundle
        }
      }

      try {
        await initDatabase();
        const saved = await getUserName();
        if (saved && saved.trim().length > 0) {
          setUserName(saved.trim());
        }
      } catch (err) {
        console.warn('Failed to initialize app:', err);
      } finally {
        setCheckingName(false);
      }
    }
    bootstrap();
  }, []);

  const handleOnboardingComplete = async (preferences: OnboardingPreferences) => {
    const cleaned = preferences.userName.trim() || 'Chef';
    if (Platform.OS !== 'web') {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // ignore
      }
    }
    setUserName(cleaned);
    setTourVisible(true);
    InteractionManager.runAfterInteractions(() => {
      saveUserName(cleaned).catch(() => {});
      AsyncStorage.setItem(ONBOARDING_PREFS_KEY, JSON.stringify(preferences)).catch(() => {});
    });
  };

  const handleOnboardingSkip = async () => {
    await saveUserName('Chef');
    setUserName('Chef');
  };

  const handleTourStepFocus = useCallback(
    (targetKey: SpotlightTargetKey) => {
      const routeMap: Record<SpotlightTargetKey, string> = {
        kusina: '/(tabs)',
        decide: '/(tabs)/decide',
        pantry: '/(tabs)/pantry',
        plano: '/(tabs)/plano',
        favorites: '/(tabs)/saved',
      };
      router.navigate(routeMap[targetKey] as any);
    },
    [router]
  );

  const handleTourFinish = useCallback(() => {
    setTourVisible(false);
    router.navigate('/(tabs)' as any);
  }, [router]);

  return (
    <View style={styles.outerContainer}>
      <View style={styles.appContainer}>
        {checkingName ? (
          <View style={styles.loadingScreen} />
        ) : !userName ? (
          <OnboardingFlow
            onComplete={handleOnboardingComplete}
            onSkip={handleOnboardingSkip}
          />
        ) : (
          <>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: Colors.background },
                freezeOnBlur: true,
                animation: 'slide_from_right',
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen
                name="about"
                options={{
                  headerShown: false,
                  presentation: 'card',
                  freezeOnBlur: true,
                  animation: 'slide_from_right',
                }}
              />
              <Stack.Screen
                name="recipe/[id]"
                options={{
                  headerShown: false,
                  presentation: 'card',
                  freezeOnBlur: true,
                  animation: 'slide_from_right',
                }}
              />
            </Stack>

            <SpotlightTour
              visible={tourVisible}
              targets={spotlightTargets ?? {}}
              onStepFocus={handleTourStepFocus}
              onComplete={handleTourFinish}
              onSkip={handleTourFinish}
            />
          </>
        )}
      </View>
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SpotlightProvider>
        <SideNavProvider>
          <RootLayoutContent />
        </SideNavProvider>
      </SpotlightProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: '#F0ECE4',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  appContainer: {
    flex: 1,
    width: '100%',
    maxWidth: 600,
    backgroundColor: ROOT_BG,
    ...(Platform.OS === 'web'
      ? {
          boxShadow: '0 4px 24px rgba(40, 30, 20, 0.08)',
        }
      : {}),
  },
  loadingScreen: {
    flex: 1,
    backgroundColor: ROOT_BG,
  },
});
