import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useGym } from '../../store/GymContext';
import { colors, radius, spacing } from '../../theme';
import { deriveMemberStatus, formatCurrency, formatDaysLeftLabel } from '../../lib/format';
import { Avatar, Card, Chip, EmptyState, StatusBadge } from '../../components/UI';

type FilterKey = 'all' | 'active' | 'expiring' | 'expired' | 'dues' | 'frozen';

const ItemSeparator = () => <View style={{ height: 10 }} />;

export default function MembersScreen() {
  const { members, settings, trainers } = useGym();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');

  const trainerById = useMemo(
    () => new Map(trainers.map((t) => [t.id, t])),
    [trainers]
  );

  const counts = useMemo(() => {
    const c = { all: members.length, active: 0, expiring: 0, expired: 0, dues: 0, frozen: 0 };
    for (const m of members) {
      const s = deriveMemberStatus(m, settings.reminderDaysBefore);
      if (s === 'active') c.active++;
      if (s === 'expiring') {
        c.active++;
        c.expiring++;
      }
      if (s === 'expired') c.expired++;
      if (s === 'frozen') c.frozen++;
      if (m.balanceDue > 0) c.dues++;
    }
    return c;
  }, [members, settings.reminderDaysBefore]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((m) => {
      const s = deriveMemberStatus(m, settings.reminderDaysBefore);
      if (filter === 'active' && s !== 'active' && s !== 'expiring') return false;
      if (filter === 'expiring' && s !== 'expiring') return false;
      if (filter === 'expired' && s !== 'expired') return false;
      if (filter === 'frozen' && s !== 'frozen') return false;
      if (filter === 'dues' && m.balanceDue <= 0) return false;
      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.memberCode.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.planName.toLowerCase().includes(q)
      );
    });
  }, [members, query, filter, settings.reminderDaysBefore]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Members</Text>
          <Text style={styles.subtitle}>{members.length} registered gym members</Text>
        </View>
        <Pressable
          onPress={() => router.push('/admission')}
          style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="person-add" size={18} color={colors.textInverse} />
          <Text style={styles.addBtnText}>Admit</Text>
        </Pressable>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search name, ID (AR-0101), phone..."
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.chipRowWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Chip label="All" count={counts.all} active={filter === 'all'} onPress={() => setFilter('all')} />
          <Chip label="Active" count={counts.active} active={filter === 'active'} onPress={() => setFilter('active')} />
          <Chip label="Expiring" count={counts.expiring} active={filter === 'expiring'} onPress={() => setFilter('expiring')} />
          <Chip label="Expired" count={counts.expired} active={filter === 'expired'} onPress={() => setFilter('expired')} />
          <Chip label="Dues" count={counts.dues} active={filter === 'dues'} onPress={() => setFilter('dues')} />
          <Chip label="Frozen" count={counts.frozen} active={filter === 'frozen'} onPress={() => setFilter('frozen')} />
        </ScrollView>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={ItemSeparator}
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={7}
        removeClippedSubviews={Platform.OS !== 'web'}
        ListEmptyComponent={
          <EmptyState
            icon="people-outline"
            title="No members match"
            message="Try adjusting your search or filter, or admit a new gym member."
            actionLabel="New Admission"
            onAction={() => router.push('/admission')}
          />
        }
        renderItem={({ item }) => {
          const derived = deriveMemberStatus(item, settings.reminderDaysBefore);
          const trainer = item.trainerId ? trainerById.get(item.trainerId) : undefined;
          return (
            <Card onPress={() => router.push(`/member/${item.id}`)} style={styles.card}>
              <View style={styles.cardTop}>
                <Avatar name={item.fullName} uri={item.photoUrl} size={48} />
                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name} numberOfLines={1}>
                      {item.fullName}
                    </Text>
                    <StatusBadge status={derived} />
                  </View>
                  <Text style={styles.meta}>
                    {item.memberCode} • {item.phone}
                  </Text>
                  <Text style={styles.metaSub}>
                    {item.planName} • {formatDaysLeftLabel(item.planEndDate)}
                  </Text>
                </View>
              </View>
              <View style={styles.cardFooter}>
                <View style={styles.footerItem}>
                  <Ionicons name="barbell-outline" size={13} color={colors.textMuted} />
                  <Text style={styles.footerText}>{trainer ? trainer.fullName : 'No trainer'}</Text>
                </View>
                {item.balanceDue > 0 ? (
                  <Text style={styles.dueBadge}>
                    Due {formatCurrency(item.balanceDue, settings.currencySymbol)}
                  </Text>
                ) : (
                  <Text style={styles.paidBadge}>Paid in full</Text>
                )}
              </View>
            </Card>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  title: { color: colors.text, fontSize: 26, fontWeight: '900', letterSpacing: -0.4 },
  subtitle: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accent,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.md,
  },
  addBtnText: { color: colors.textInverse, fontWeight: '800', fontSize: 14 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    height: 46,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 15 },
  chipRowWrap: { marginVertical: spacing.md },
  chipRow: { paddingHorizontal: spacing.lg, gap: 8 },
  list: { paddingHorizontal: spacing.lg, paddingBottom: 100 },
  card: { padding: spacing.md + 2 },
  cardTop: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  name: { color: colors.text, fontSize: 15, fontWeight: '800', flex: 1 },
  meta: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  metaSub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  footerText: { color: colors.textSecondary, fontSize: 12 },
  dueBadge: { color: colors.warning, fontSize: 12, fontWeight: '700' },
  paidBadge: { color: colors.success, fontSize: 12, fontWeight: '700' },
});
