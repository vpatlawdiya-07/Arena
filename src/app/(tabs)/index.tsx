import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useGym } from '../../store/GymContext';
import { colors, radius, spacing } from '../../theme';
import {
  deriveMemberStatus,
  formatCurrency,
  formatDaysLeftLabel,
  formatTime,
} from '../../lib/format';
import { Avatar, Card, SectionHeader, StatCard, StatusBadge } from '../../components/UI';
import { RevenueChart } from '../../components/RevenueChart';

export default function DashboardScreen() {
  const { settings, stats, members, payments, attendance, session, isSyncing, refreshFromCloud } =
    useGym();

  const urgentMembers = useMemo(() => {
    return members
      .filter((m) => {
        const s = deriveMemberStatus(m, settings.reminderDaysBefore);
        return s === 'expiring' || s === 'expired' || m.balanceDue > 0;
      })
      .slice(0, 4);
  }, [members, settings.reminderDaysBefore]);

  const recentPayments = useMemo(() => payments.slice(0, 4), [payments]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>
              {session?.mode === 'demo' ? 'DEMO CONSOLE' : 'LIVE CLOUD'}
            </Text>
            <Text style={styles.gymName} numberOfLines={1}>
              {settings.gymName}
            </Text>
          </View>
          <View style={styles.headerActions}>
            {session?.mode === 'supabase' && (
              <Pressable
                onPress={() => void refreshFromCloud()}
                style={styles.iconBtn}
              >
                <Ionicons
                  name={isSyncing ? 'sync' : 'cloud-done-outline'}
                  size={20}
                  color={colors.accent}
                />
              </Pressable>
            )}
            <Pressable
              onPress={() => router.push('/reminders')}
              style={styles.iconBtn}
            >
              <Ionicons name="notifications-outline" size={20} color={colors.text} />
              {stats.expiringSoonCount + stats.expiredCount > 0 && (
                <View style={styles.notifDot} />
              )}
            </Pressable>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickRow}>
          <QuickAction
            label="New Admission"
            icon="person-add"
            primary
            onPress={() => router.push('/admission')}
          />
          <QuickAction
            label="Scan QR"
            icon="qr-code"
            onPress={() => router.push('/(tabs)/attendance')}
          />
          <QuickAction
            label="Collect Fee"
            icon="card"
            onPress={() => router.push('/(tabs)/payments')}
          />
          <QuickAction
            label="Reminders"
            icon="alarm"
            onPress={() => router.push('/reminders')}
          />
        </View>

        {/* KPI Grid */}
        <View style={styles.kpiGrid}>
          <StatCard
            label="Active Members"
            value={stats.activeMembers}
            sub={`${stats.totalMembers} total registered`}
            icon="people"
            color={colors.accent}
            onPress={() => router.push('/(tabs)/members')}
          />
          <StatCard
            label="Today Check-Ins"
            value={stats.todayCheckIns}
            sub={`${stats.currentlyInside} inside now`}
            icon="checkmark-circle"
            color={colors.info}
            onPress={() => router.push('/(tabs)/attendance')}
          />
          <StatCard
            label="Month Revenue"
            value={formatCurrency(stats.monthRevenue, settings.currencySymbol)}
            sub={`All-time ${formatCurrency(stats.totalRevenue, settings.currencySymbol)}`}
            icon="trending-up"
            color={colors.success}
            onPress={() => router.push('/(tabs)/payments')}
          />
          <StatCard
            label="Pending Dues"
            value={formatCurrency(stats.pendingDuesTotal, settings.currencySymbol)}
            sub={`${stats.membersWithDuesCount} members due`}
            icon="alert-circle"
            color={colors.warning}
            onPress={() => router.push('/(tabs)/payments')}
          />
        </View>

        {/* Attention Banner */}
        {(stats.expiringSoonCount > 0 || stats.expiredCount > 0) && (
          <Card style={styles.alertCard} onPress={() => router.push('/reminders')}>
            <View style={styles.alertIcon}>
              <Ionicons name="time" size={20} color={colors.warning} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.alertTitle}>Renewals need attention</Text>
              <Text style={styles.alertSub}>
                {stats.expiringSoonCount} expiring within {settings.reminderDaysBefore} days •{' '}
                {stats.expiredCount} expired
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </Card>
        )}

        {/* Revenue Chart */}
        <View style={{ marginBottom: spacing.xl }}>
          <SectionHeader
            title="Revenue Overview"
            actionLabel="All Payments"
            onAction={() => router.push('/(tabs)/payments')}
          />
          <RevenueChart payments={payments} currencySymbol={settings.currencySymbol} />
        </View>

        {/* Expiring & Dues */}
        <View style={{ marginBottom: spacing.xl }}>
          <SectionHeader
            title="Action Needed"
            actionLabel="View Reminders"
            onAction={() => router.push('/reminders')}
          />
          <View style={{ gap: 10 }}>
            {urgentMembers.map((member) => {
              const derived = deriveMemberStatus(member, settings.reminderDaysBefore);
              return (
                <Card
                  key={member.id}
                  onPress={() => router.push(`/member/${member.id}`)}
                  style={styles.listRow}
                >
                  <Avatar name={member.fullName} uri={member.photoUrl} size={42} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{member.fullName}</Text>
                    <Text style={styles.rowSub}>
                      {member.planName} • {formatDaysLeftLabel(member.planEndDate)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <StatusBadge status={derived} />
                    {member.balanceDue > 0 && (
                      <Text style={styles.dueText}>
                        Due {formatCurrency(member.balanceDue, settings.currencySymbol)}
                      </Text>
                    )}
                  </View>
                </Card>
              );
            })}
          </View>
        </View>

        {/* Recent Payments */}
        <View style={{ marginBottom: spacing.xl }}>
          <SectionHeader
            title="Recent Payments"
            actionLabel="See All"
            onAction={() => router.push('/(tabs)/payments')}
          />
          <Card style={{ paddingVertical: 6 }}>
            {recentPayments.map((pay, idx) => {
              const member = members.find((m) => m.id === pay.memberId);
              return (
                <Pressable
                  key={pay.id}
                  onPress={() => member && router.push(`/member/${member.id}`)}
                  style={[
                    styles.payRow,
                    idx < recentPayments.length - 1 && styles.rowDivider,
                  ]}
                >
                  <View style={styles.payIcon}>
                    <Ionicons name="receipt-outline" size={18} color={colors.success} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{member?.fullName || 'Member'}</Text>
                    <Text style={styles.rowSub}>
                      {pay.paymentMethod} • {pay.paymentType.replace('_', ' ')} • {formatTime(pay.paidAt)}
                    </Text>
                  </View>
                  <Text style={styles.payAmount}>
                    +{formatCurrency(pay.amount, settings.currencySymbol)}
                  </Text>
                </Pressable>
              );
            })}
          </Card>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function QuickAction({
  label,
  icon,
  primary,
  onPress,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  primary?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.quickBtn,
        primary && styles.quickBtnPrimary,
        pressed && { opacity: 0.85 },
      ]}
    >
      <View style={[styles.quickIcon, primary && styles.quickIconPrimary]}>
        <Ionicons
          name={icon}
          size={20}
          color={primary ? colors.textInverse : colors.accent}
        />
      </View>
      <Text style={[styles.quickLabel, primary && { color: colors.accent }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  greeting: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  gymName: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.4,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 10,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.warning,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: spacing.lg,
  },
  quickBtn: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
    paddingHorizontal: 4,
    gap: 6,
  },
  quickBtnPrimary: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSoft,
  },
  quickIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickIconPrimary: {
    backgroundColor: colors.accent,
  },
  quickLabel: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: spacing.lg,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderColor: 'rgba(245,158,11,0.38)',
    backgroundColor: 'rgba(245,158,11,0.08)',
    marginBottom: spacing.xl,
  },
  alertIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.warningSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  alertSub: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: spacing.md,
  },
  rowTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  rowSub: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  dueText: {
    color: colors.warning,
    fontSize: 11,
    fontWeight: '700',
  },
  payRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  payIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payAmount: {
    color: colors.success,
    fontSize: 14,
    fontWeight: '800',
  },
});
