import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { GymProvider, useGym } from '../store/GymContext';
import { colors, spacing } from '../theme';

function NavigationGate() {
  const { isReady, session, syncError, clearSyncError, refreshFromCloud } = useGym();

  if (!isReady) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  const isAuthenticated = Boolean(session);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {isAuthenticated && syncError ? (
        <SafeAreaView edges={['top']} style={styles.bannerSafe}>
          <View style={styles.banner}>
            <Ionicons name="cloud-offline-outline" size={16} color={colors.danger} />
            <Text style={styles.bannerText} numberOfLines={2}>
              {syncError}
            </Text>
            <Pressable onPress={() => void refreshFromCloud()} hitSlop={8}>
              <Text style={styles.bannerAction}>Retry</Text>
            </Pressable>
            <Pressable onPress={clearSyncError} hitSlop={8}>
              <Ionicons name="close" size={16} color={colors.textSecondary} />
            </Pressable>
          </View>
        </SafeAreaView>
      ) : null}

      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '700' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Protected guard={!isAuthenticated}>
          <Stack.Screen name="login" options={{ headerShown: false }} />
        </Stack.Protected>

        <Stack.Protected guard={isAuthenticated}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="admission"
            options={{
              title: 'New Member Admission',
              presentation: 'modal',
            }}
          />
          <Stack.Screen
            name="member/[id]"
            options={{
              title: 'Member Profile',
            }}
          />
          <Stack.Screen name="plans" options={{ title: 'Membership Plans' }} />
          <Stack.Screen name="trainers" options={{ title: 'Trainers, Workouts & Diets' }} />
          <Stack.Screen name="reminders" options={{ title: 'Expiry & Due Reminders' }} />
          <Stack.Screen name="settings" options={{ title: 'Organization Settings' }} />
        </Stack.Protected>
      </Stack>
    </View>
  );
}

const styles = StyleSheet.create({
  bannerSafe: {
    backgroundColor: colors.dangerSoft,
    borderBottomWidth: 1,
    borderBottomColor: colors.danger,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  bannerText: {
    flex: 1,
    color: colors.danger,
    fontSize: 12,
    fontWeight: '600',
  },
  bannerAction: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '800',
  },
});

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <GymProvider>
        <StatusBar style="light" />
        <NavigationGate />
      </GymProvider>
    </SafeAreaProvider>
  );
}
