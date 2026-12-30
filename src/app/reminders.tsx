import React, { useMemo, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useGym } from '../store/GymContext';
import { colors, radius, spacing } from '../theme';
import { showNotice } from '../lib/alerts';
import { Member } from '../types';
import {
  buildReminderMessage,
  deriveMemberStatus,
  formatCurrency,
  formatDaysLeftLabel,
  formatShortDate,
  sanitizePhoneForWhatsApp,
} from '../lib/format';
import { Avatar, Card, Chip, EmptyState, StatusBadge } from '../components/UI';

type Filter = 'all' | 'expiring' | 'expired' | 'dues';

export default function RemindersScreen() {
  const { members, settings, reminders, logReminder } = useGym();
  const [filter, setFilter] = useState<Filter>('all');

  const queue = useMemo(() => {
    return members.filter((m) => {
      const s = deriveMemberStatus(m, settings.reminderDaysBefore);
      if (filter === 'expiring') return s === 'expiring';
      if (filter === 'expired') return s === 'expired';
      if (filter === 'dues') return m.balanceDue > 0;
      return s === 'expiring' || s === 'expired' || m.balanceDue > 0;
    });
  }, [members, filter, settings.reminderDaysBefore]);

  const sendVia = async (member: Member, channel: 'whatsapp' | 'sms' | 'call') => {
    const derived = deriveMemberStatus(member, settings.reminderDaysBefore);
    const reason = member.balanceDue > 0 ? 'due' : derived === 'expired' ? 'expired' : 'expiry';
    const message = buildReminderMessage(member, settings.gymName, settings.currencySymbol, reason);
    await logReminder({ memberId: member.id, channel, reason, message });

    if (channel === 'call') {
      await Linking.openURL(`tel:${member.phone}`).catch(() =>
        showNotice('Dialer Unavailable', `Please dial ${member.phone}`)
      );
      return;
    }
    if (channel === 'sms') {
      await Linking.openURL(`sms:${member.phone}?body=${encodeURIComponent(message)}`).catch(() =>
        showNotice('SMS Unavailable', 'Could not open SMS app.')
      );
      return;
    }
    const waPhone = sanitizePhoneForWhatsApp(member.phone);
    await Linking.openURL(`https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`).catch(() =>
      showNotice('WhatsApp Unavailable', 'Could not open WhatsApp on this device.')
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        <Chip label="All Alerts" active={filter === 'all'} onPress={() => setFilter('all')} />
        <Chip label="Expiring Soon" active={filter === 'expiring'} onPress={() => setFilter('expiring')} />
        <Chip label="Expired" active={filter === 'expired'} onPress={() => setFilter('expired')} />
        <Chip label="Fee Dues" active={filter === 'dues'} onPress={() => setFilter('dues')} />
      </ScrollView>

      {queue.length === 0 ? (
        <EmptyState
          icon="checkmark-done-circle-outline"
          title="All caught up!"
          message="No members match this reminder filter right now."
        />
      ) : (
        <View style={{ gap: 12, marginTop: spacing.md }}>
          {queue.map((m) => {
            const derived = deriveMemberStatus(m, settings.reminderDaysBefore);
            return (
              <Card key={m.id} style={{ gap: 12 }}>
                <Pressable
                  onPress={() => router.push(`/member/${m.id}`)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
                >
                  <Avatar name={m.fullName} uri={m.photoUrl} size={46} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{m.fullName}</Text>
                    <Text style={styles.sub}>
                      {m.planName} • {formatDaysLeftLabel(m.planEndDate)}
                    </Text>
                    {m.balanceDue > 0 && (
                      <Text style={styles.dueText}>
                        Pending fee: {formatCurrency(m.balanceDue, settings.currencySymbol)}
                      </Text>
                    )}
                    {m.lastRemindedAt && (
                      <Text style={styles.remindedText}>
                        Last reminded: {formatShortDate(m.lastRemindedAt)}
                      </Text>
                    )}
                  </View>
                  <StatusBadge status={derived} />
                </Pressable>

                <View style={styles.btnRow}>
                  <ChannelBtn
                    label="WhatsApp"
                    icon="logo-whatsapp"
                    color="#22C55E"
                    onPress={() => void sendVia(m, 'whatsapp')}
                  />
                  <ChannelBtn
                    label="SMS"
                    icon="chatbubble-outline"
                    color={colors.info}
                    onPress={() => void sendVia(m, 'sms')}
                  />
                  <ChannelBtn
                    label="Call"
                    icon="call-outline"
                    color={colors.accent}
                    onPress={() => void sendVia(m, 'call')}
                  />
                </View>
              </Card>
            );
          })}
        </View>
      )}

      {reminders.length > 0 && (
        <View style={{ marginTop: spacing.xxl }}>
          <Text style={styles.logHeading}>Recent Reminder Log</Text>
          <Card style={{ gap: 10 }}>
            {reminders.slice(0, 6).map((r) => {
              const member = members.find((m) => m.id === r.memberId);
              return (
                <View key={r.id} style={styles.logRow}>
                  <Ionicons name="paper-plane-outline" size={16} color={colors.accent} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.logName}>
                      {member?.fullName || 'Member'} • {r.channel.toUpperCase()} ({r.reason})
                    </Text>
                    <Text style={styles.logDate}>{formatShortDate(r.sentAt)}</Text>
                  </View>
                </View>
              );
            })}
          </Card>
        </View>
      )}
    </ScrollView>
  );
}

function ChannelBtn({
  label,
  icon,
  color,
  onPress,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.chBtn, { borderColor: `${color}44`, backgroundColor: `${color}14` }]}>
      <Ionicons name={icon} size={16} color={color} />
      <Text style={[styles.chText, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 40 },
  chipRow: { gap: 8, paddingBottom: 4 },
  name: { color: colors.text, fontSize: 15, fontWeight: '800' },
  sub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  dueText: { color: colors.warning, fontSize: 12, fontWeight: '700', marginTop: 2 },
  remindedText: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  btnRow: { flexDirection: 'row', gap: 8 },
  chBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  chText: { fontSize: 12, fontWeight: '700' },
  logHeading: { color: colors.text, fontSize: 16, fontWeight: '800', marginBottom: spacing.sm },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logName: { color: colors.text, fontSize: 13, fontWeight: '600' },
  logDate: { color: colors.textMuted, fontSize: 11 },
});
