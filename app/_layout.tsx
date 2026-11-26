import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { initDatabase, getUserName, saveUserName } from '../src/db';
import { Colors, Shadows } from '../src/constants/theme';

export default function RootLayout() {
  const [checkingName, setCheckingName] = useState(true);
  const [userName, setUserName] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState('');

  useEffect(() => {
    async function bootstrap() {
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

  const handleSaveName = async () => {
    const cleaned = nameInput.trim();
    if (!cleaned) return;
    if (Platform.OS !== 'web') {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // ignore
      }
    }
    await saveUserName(cleaned);
    setUserName(cleaned);
  };

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={styles.outerContainer}>
        <View style={styles.appContainer}>
          {checkingName ? (
            <View style={styles.loadingScreen} />
          ) : !userName ? (
            <SafeAreaView style={styles.onboardingSafe} edges={['top', 'bottom']}>
              <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={styles.onboardingContainer}
              >
                <View style={[styles.nameCard, Shadows.popover]}>
                  <Image
                    source={require('../assets/images/logo.png')}
                    style={styles.modalLogo}
                    resizeMode="contain"
                  />
                  <Text style={styles.modalTitle}>Welcome to UlamMate!</Text>
                  <Text style={styles.modalSubtitle}>
                    Before we step into the kitchen, what should we call you?
                  </Text>

                  <TextInput
                    style={styles.nameInput}
                    placeholder="Enter your first name or nickname..."
                    placeholderTextColor={Colors.textMuted}
                    value={nameInput}
                    onChangeText={setNameInput}
                    autoFocus
                    returnKeyType="done"
                    onSubmitEditing={handleSaveName}
                    maxLength={30}
                  />

                  <TouchableOpacity
                    activeOpacity={0.88}
                    onPress={handleSaveName}
                    disabled={!nameInput.trim()}
                    style={[
                      styles.continueBtn,
                      !nameInput.trim() && styles.continueBtnDisabled,
                    ]}
                  >
                    <Text style={styles.continueBtnText}>Enter My Kusina</Text>
                    <Ionicons name="arrow-forward" size={18} color={Colors.white} />
                  </TouchableOpacity>
                </View>
              </KeyboardAvoidingView>
            </SafeAreaView>
          ) : (
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: Colors.background },
                animation: 'slide_from_right',
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen
                name="about"
                options={{
                  headerShown: false,
                  presentation: 'card',
                }}
              />
              <Stack.Screen
                name="recipe/[id]"
                options={{
                  headerShown: false,
                  presentation: 'card',
                }}
              />
            </Stack>
          )}
        </View>
      </View>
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
    backgroundColor: Colors.background,
    ...(Platform.OS === 'web'
      ? {
          boxShadow: '0 4px 24px rgba(40, 30, 20, 0.08)',
        }
      : {}),
  },
  loadingScreen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  onboardingSafe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  onboardingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  nameCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: Colors.surface,
    borderRadius: 24,
    padding: 26,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.borderWarm,
    gap: 10,
  },
  modalLogo: {
    width: 76,
    height: 76,
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.textCharcoal,
    textAlign: 'center',
  },
  modalSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 4,
  },
  nameInput: {
    width: '100%',
    backgroundColor: Colors.surfaceSoft,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: Colors.textCharcoal,
    marginTop: 4,
  },
  continueBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 6,
  },
  continueBtnDisabled: {
    opacity: 0.45,
  },
  continueBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.white,
  },
});
