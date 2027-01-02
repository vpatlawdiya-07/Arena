import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useGym } from '../../store/GymContext';
import { colors, radius, spacing } from '../../theme';
import { ActionButton, Card } from '../../components/UI';
import { confirmAction } from '../../lib/alerts';

export default function MoreScreen() {
  const { session, settings, plans, trainers, stats, isSupabaseReady, signOut } = useGym();

  const items: Array<{
    title: string;
    subtitle: string;
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    route: string;
    badge?: string;
  }> = [
    {
      title: 'New Member Admission',
      subtitle: 'Register member, ID proof, photo & QR pass',
      icon: 'person-add',
      color: colors.accent,
      route: '/admission',
    },
    {
      title: 'Expiry & Due Reminders',
      subtitle: 'WhatsApp, SMS & call follow-ups',
      icon: 'notifications',
      color: colors.warning,
      route: '/reminders',
      badge:
        stats.expiringSoonCount + stats.expiredCount > 0
          ? `${stats.expiringSoonCount + stats.expiredCount}`
          : undefined,
    },
    {
      title: 'Trainers, Workouts & Diets',
      subtitle: `${trainers.length} coaches & training templates`,
      icon: 'fitness',
      color: colors.info,
      route: '/trainers',
    },
    {
      title: 'Membership Plans',
      subtitle: `${plans.filter((p) => p.isActive).length} active packages & pricing`,
      icon: 'layers',
      color: colors.purple,
      route: '/plans',
    },
    {
      title: 'Organization Settings & Cloud Sync',
      subtitle:
        session?.mode === 'supabase'
          ? 'Arena Cloud connected'
          : isSupabaseReady
          ? 'Supabase ready • Demo active'
          : 'Local Demo Mode active',
      icon: 'settings',
      color: colors.success,
      route: '/settings',
    },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Management</Text>
        <Text style={styles.subtitle}>Tools, plans, staff & configuration</Text>

        <Card style={styles.profileCard}>
          <View style={styles.profileAvatar}>
            <Ionicons name="shield-checkmark" size={24} color={colors.textInverse} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.profileName}>{session?.fullName || 'Gym Admin'}</Text>
            <Text style={styles.profileSub}>{settings.gymName} • {session?.role || 'Staff'}</Text>
            <Text style={styles.profileMode}>
              {session?.mode === 'supabase' ? 'Synced with Supabase PostgreSQL' : 'Running locally in Demo Mode'}
            </Text>
          </View>
        </Card>

        <View style={{ gap: 10, marginTop: spacing.lg }}>
          {items.map((item) => (
            <Pressable
              key={item.route}
              onPress={() => router.push(item.route as any)}
              style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.surfaceAlt }]}
            >
              <View style={[styles.menuIcon, { backgroundColor: `${item.color}1E` }]}>
                <Ionicons name={item.icon} size={22} color={item.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuTitle}>{item.title}</Text>
                <Text style={styles.menuSub}>{item.subtitle}</Text>
              </View>
              {item.badge && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{item.badge}</Text>
                </View>
              )}
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          ))}
        </View>

        <ActionButton
          label="Sign Out"
          icon="log-out-outline"
          variant="danger"
          onPress={() =>
            confirmAction({
              title: 'Sign Out',
              message: 'Sign out of this Arena staff session?',
              confirmLabel: 'Sign Out',
              destructive: true,
              onConfirm: () => signOut(),
            })
          }
          style={{ marginTop: spacing.xxl }}
        />
        <Text style={styles.version}>Arena v1.0.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 100 },
  title: { color: colors.text, fontSize: 26, fontWeight: '900', letterSpacing: -0.4 },
  subtitle: { color: colors.textSecondary, fontSize: 12, marginTop: 2, marginBottom: spacing.lg },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  profileAvatar: {
    width: 52,
    height: 52,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileName: { color: colors.text, fontSize: 17, fontWeight: '800' },
  profileSub: { color: colors.textSecondary, fontSize: 13, marginTop: 2 },
  profileMode: { color: colors.accent, fontSize: 11, fontWeight: '700', marginTop: 4 },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md + 2,
  },
  menuIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  menuSub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  badge: {
    backgroundColor: colors.warning,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  badgeText: { color: colors.textInverse, fontSize: 11, fontWeight: '800' },
  version: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: spacing.lg,
  },
});
