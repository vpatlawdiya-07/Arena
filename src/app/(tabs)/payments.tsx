import React, { useMemo, useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useGym } from '../../store/GymContext';
import { colors, radius, spacing } from '../../theme';
import { Member, Payment } from '../../types';
import {
  deriveMemberStatus,
  formatCurrency,
  formatDaysLeftLabel,
  formatShortDate,
} from '../../lib/format';
import { ActionButton, Avatar, Card, EmptyState, Pill } from '../../components/UI';
import { CollectPaymentModal, ReceiptModal, RenewModal } from '../../components/Modals';

type TabKey = 'history' | 'dues' | 'renewals';

const ItemSeparator = () => <View style={{ height: 10 }} />;

export default function PaymentsScreen() {
  const {
    payments,
    members,
    plans,
    settings,
    stats,
    collectPayment,
    renewMembership,
  } = useGym();

  const [tab, setTab] = useState<TabKey>('history');
  const [selectedMemberForCollect, setSelectedMemberForCollect] = useState<Member | null>(null);
  const [selectedMemberForRenew, setSelectedMemberForRenew] = useState<Member | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<Payment | null>(null);

  const memberById = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const dueMembers = useMemo(
    () => members.filter((m) => m.balanceDue > 0).sort((a, b) => b.balanceDue - a.balanceDue),
    [members]
  );

  const renewalMembers = useMemo(
    () =>
      members.filter((m) => {
        const s = deriveMemberStatus(m, settings.reminderDaysBefore);
        return s === 'expiring' || s === 'expired';
      }),
    [members, settings.reminderDaysBefore]
  );

  const receiptMember = useMemo(
    () => (activeReceipt ? memberById.get(activeReceipt.memberId) || null : null),
    [activeReceipt, memberById]
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Payments</Text>
        <Text style={styles.subtitle}>Collections, pending dues & receipts</Text>
      </View>

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.sumLabel}>This Month</Text>
          <Text style={[styles.sumValue, { color: colors.accent }]}>
            {formatCurrency(stats.monthRevenue, settings.currencySymbol)}
          </Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.sumLabel}>Pending Dues</Text>
          <Text style={[styles.sumValue, { color: colors.warning }]}>
            {formatCurrency(stats.pendingDuesTotal, settings.currencySymbol)}
          </Text>
        </View>
      </View>

      <View style={styles.segment}>
        <Pressable onPress={() => setTab('history')} style={[styles.segBtn, tab === 'history' && styles.segActive]}>
          <Text style={[styles.segText, tab === 'history' && { color: colors.textInverse }]}>
            History ({payments.length})
          </Text>
        </Pressable>
        <Pressable onPress={() => setTab('dues')} style={[styles.segBtn, tab === 'dues' && styles.segActive]}>
          <Text style={[styles.segText, tab === 'dues' && { color: colors.textInverse }]}>
            Dues ({dueMembers.length})
          </Text>
        </Pressable>
        <Pressable onPress={() => setTab('renewals')} style={[styles.segBtn, tab === 'renewals' && styles.segActive]}>
          <Text style={[styles.segText, tab === 'renewals' && { color: colors.textInverse }]}>
            Renew ({renewalMembers.length})
          </Text>
        </Pressable>
      </View>

      {tab === 'history' && (
        <FlatList
          data={payments}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={ItemSeparator}
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={7}
          removeClippedSubviews={Platform.OS !== 'web'}
          ListEmptyComponent={
            <EmptyState
              icon="receipt-outline"
              title="No payments yet"
              message="Payments from admissions, renewals, and due collections will appear here."
            />
          }
          renderItem={({ item }) => {
            const member = memberById.get(item.memberId);
            return (
              <Card onPress={() => setActiveReceipt(item)} style={styles.rowCard}>
                <View style={styles.payIcon}>
                  <Ionicons name="receipt-outline" size={20} color={colors.success} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{member?.fullName || 'Member'}</Text>
                  <Text style={styles.rowSub}>
                    {item.receiptNo} • {item.paymentMethod}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 6, marginTop: 4, alignItems: 'center' }}>
                    <Pill label={item.paymentType.replace('_', ' ')} color={colors.info} />
                    <Text style={styles.dateText}>{formatShortDate(item.paidAt)}</Text>
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.amount}>
                    +{formatCurrency(item.amount, settings.currencySymbol)}
                  </Text>
                  <Text style={styles.tapReceipt}>Receipt →</Text>
                </View>
              </Card>
            );
          }}
        />
      )}

      {tab === 'dues' && (
        <FlatList
          data={dueMembers}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={ItemSeparator}
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={7}
          removeClippedSubviews={Platform.OS !== 'web'}
          ListEmptyComponent={
            <EmptyState
              icon="checkmark-circle-outline"
              title="Zero pending dues"
              message="All members have cleared their membership fees."
            />
          }
          renderItem={({ item }) => (
            <Card onPress={() => router.push(`/member/${item.id}`)} style={styles.rowCard}>
              <Avatar name={item.fullName} uri={item.photoUrl} size={44} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{item.fullName}</Text>
                <Text style={styles.rowSub}>{item.planName} • {item.memberCode}</Text>
                <Text style={styles.dueSub}>
                  Pending: {formatCurrency(item.balanceDue, settings.currencySymbol)}
                  {item.dueDate ? ` (due ${formatShortDate(item.dueDate)})` : ''}
                </Text>
              </View>
              <ActionButton
                label="Collect"
                compact
                onPress={() => setSelectedMemberForCollect(item)}
              />
            </Card>
          )}
        />
      )}

      {tab === 'renewals' && (
        <FlatList
          data={renewalMembers}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={ItemSeparator}
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={7}
          removeClippedSubviews={Platform.OS !== 'web'}
          ListEmptyComponent={
            <EmptyState
              icon="refresh-circle-outline"
              title="All plans are up to date"
              message="No memberships are expiring soon or expired."
            />
          }
          renderItem={({ item }) => (
            <Card onPress={() => router.push(`/member/${item.id}`)} style={styles.rowCard}>
              <Avatar name={item.fullName} uri={item.photoUrl} size={44} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{item.fullName}</Text>
                <Text style={styles.rowSub}>{item.planName}</Text>
                <Text style={styles.dueSub}>{formatDaysLeftLabel(item.planEndDate)}</Text>
              </View>
              <ActionButton
                label="Renew"
                compact
                onPress={() => setSelectedMemberForRenew(item)}
              />
            </Card>
          )}
        />
      )}

      <CollectPaymentModal
        visible={Boolean(selectedMemberForCollect)}
        member={selectedMemberForCollect}
        currencySymbol={settings.currencySymbol}
        onClose={() => setSelectedMemberForCollect(null)}
        onSubmit={async (args) => {
          if (!selectedMemberForCollect) return;
          const pay = await collectPayment({
            memberId: selectedMemberForCollect.id,
            amount: args.amount,
            paymentMethod: args.paymentMethod,
            paymentType: 'balance',
            notes: args.notes,
          });
          setSelectedMemberForCollect(null);
          setActiveReceipt(pay);
        }}
      />

      <RenewModal
        visible={Boolean(selectedMemberForRenew)}
        member={selectedMemberForRenew}
        plans={plans}
        currencySymbol={settings.currencySymbol}
        onClose={() => setSelectedMemberForRenew(null)}
        onSubmit={async (args) => {
          if (!selectedMemberForRenew) return;
          const pay = await renewMembership({ memberId: selectedMemberForRenew.id, ...args });
          setSelectedMemberForRenew(null);
          if (pay) setActiveReceipt(pay);
        }}
      />

      <ReceiptModal
        visible={Boolean(activeReceipt)}
        payment={activeReceipt}
        member={receiptMember}
        settings={settings}
        onClose={() => setActiveReceipt(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  title: { color: colors.text, fontSize: 26, fontWeight: '900', letterSpacing: -0.4 },
  subtitle: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  summaryRow: { flexDirection: 'row', gap: 10, paddingHorizontal: spacing.lg, marginBottom: spacing.md },
  summaryCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  sumLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  sumValue: { fontSize: 22, fontWeight: '900', marginTop: 4 },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 4,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segBtn: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.sm + 2 },
  segActive: { backgroundColor: colors.accent },
  segText: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
  list: { paddingHorizontal: spacing.lg, paddingBottom: 100 },
  rowCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: spacing.md },
  payIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { color: colors.text, fontSize: 14, fontWeight: '800' },
  rowSub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  dueSub: { color: colors.warning, fontSize: 12, fontWeight: '700', marginTop: 3 },
  dateText: { color: colors.textMuted, fontSize: 11 },
  amount: { color: colors.success, fontSize: 15, fontWeight: '800' },
  tapReceipt: { color: colors.accent, fontSize: 11, fontWeight: '700', marginTop: 4 },
});
