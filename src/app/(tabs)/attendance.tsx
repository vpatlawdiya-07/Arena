import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useGym } from '../../store/GymContext';
import { colors, radius, spacing } from '../../theme';
import {
  deriveMemberStatus,
  formatTime,
  todayISO,
} from '../../lib/format';
import { ActionButton, Avatar, Card, EmptyState, Pill, StatusBadge } from '../../components/UI';

const ItemSeparator = () => <View style={{ height: 10 }} />;

export default function AttendanceScreen() {
  const {
    members,
    attendance,
    settings,
    stats,
    checkInMember,
    checkInByCode,
    checkOutAttendance,
  } = useGym();

  const [permission, requestPermission] = useCameraPermissions();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanLocked, setScanLocked] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [tab, setTab] = useState<'today' | 'manual'>('today');

  const today = todayISO();
  const memberById = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );
  const todayRecords = useMemo(
    () =>
      attendance
        .filter((a) => a.attendanceDate === today)
        .sort((a, b) => (a.checkInAt < b.checkInAt ? 1 : -1)),
    [attendance, today]
  );
  const checkedInMemberIds = useMemo(
    () => new Set(todayRecords.filter((a) => !a.checkOutAt).map((a) => a.memberId)),
    [todayRecords]
  );

  const matchingMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((m) =>
      !q
        ? true
        : m.fullName.toLowerCase().includes(q) ||
        m.memberCode.toLowerCase().includes(q) ||
        m.phone.includes(q)
    );
  }, [members, searchQuery]);

  const handleCheckInCode = async (raw: string) => {
    if (!raw.trim()) return;
    const res = await checkInByCode(raw);
    setFeedback({ ok: res.ok, text: res.message });
    setCodeInput('');
  };

  const handleBarcodeScanned = async ({ data }: { data: string }) => {
    if (scanLocked) return;
    setScanLocked(true);
    const res = await checkInByCode(data);
    setFeedback({ ok: res.ok, text: res.message });
    setScannerOpen(false);
    setTimeout(() => setScanLocked(false), 1200);
  };

  const toggleScanner = async () => {
    if (scannerOpen) {
      setScannerOpen(false);
      return;
    }
    if (Platform.OS === 'web') {
      setFeedback({
        ok: true,
        text: 'Use the Member ID box below on web, or open on Expo Go for live camera QR scanning.',
      });
      return;
    }
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        setFeedback({ ok: false, text: 'Camera permission is needed to scan QR passes.' });
        return;
      }
    }
    setScanLocked(false);
    setScannerOpen(true);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Check-In</Text>
          <Text style={styles.subtitle}>
            {stats.todayCheckIns} visits today • {stats.currentlyInside} inside now
          </Text>
        </View>
        <ActionButton
          label={scannerOpen ? 'Close Cam' : 'Scan QR'}
          icon={scannerOpen ? 'close' : 'qr-code'}
          compact
          onPress={() => void toggleScanner()}
        />
      </View>

      {feedback && (
        <Pressable
          onPress={() => setFeedback(null)}
          style={[
            styles.feedback,
            { backgroundColor: feedback.ok ? colors.successSoft : colors.dangerSoft },
          ]}
        >
          <Ionicons
            name={feedback.ok ? 'checkmark-circle' : 'alert-circle'}
            size={18}
            color={feedback.ok ? colors.success : colors.danger}
          />
          <Text style={[styles.feedbackText, { color: feedback.ok ? colors.success : colors.danger }]}>
            {feedback.text}
          </Text>
        </Pressable>
      )}

      {scannerOpen && (
        <View style={styles.cameraWrap}>
          <CameraView
            style={styles.camera}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={handleBarcodeScanned}
          />
          <View style={styles.scanFrame} />
          <Text style={styles.scanHint}>Align member QR pass inside the frame</Text>
        </View>
      )}

      {/* Quick QR Code Input */}
      <View style={styles.codeRow}>
        <TextInput
          value={codeInput}
          onChangeText={setCodeInput}
          placeholder="Enter member code (e.g. AR-0101)"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="characters"
          style={styles.codeInput}
          onSubmitEditing={() => void handleCheckInCode(codeInput)}
        />
        <Pressable
          onPress={() => void handleCheckInCode(codeInput)}
          style={styles.goBtn}
        >
          <Ionicons name="enter-outline" size={20} color={colors.textInverse} />
        </Pressable>
      </View>

      {/* Segmented Switch */}
      <View style={styles.segment}>
        <Pressable
          onPress={() => setTab('today')}
          style={[styles.segBtn, tab === 'today' && styles.segBtnActive]}
        >
          <Text style={[styles.segText, tab === 'today' && { color: colors.textInverse }]}>
            Today Log ({todayRecords.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setTab('manual')}
          style={[styles.segBtn, tab === 'manual' && styles.segBtnActive]}
        >
          <Text style={[styles.segText, tab === 'manual' && { color: colors.textInverse }]}>
            Manual Check-In
          </Text>
        </Pressable>
      </View>

      {tab === 'today' ? (
        <FlatList
          data={todayRecords}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={ItemSeparator}
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={7}
          removeClippedSubviews={Platform.OS !== 'web'}
          ListEmptyComponent={
            <EmptyState
              icon="calendar-outline"
              title="No check-ins yet today"
              message="Scan a member's QR pass or switch to Manual Check-In to log attendance."
            />
          }
          renderItem={({ item }) => {
            const member = memberById.get(item.memberId);
            if (!member) return null;
            return (
              <Card
                onPress={() => router.push(`/member/${member.id}`)}
                style={styles.recordCard}
              >
                <Avatar name={member.fullName} uri={member.photoUrl} size={42} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowName}>{member.fullName}</Text>
                  <Text style={styles.rowSub}>
                    In: {formatTime(item.checkInAt)}
                    {item.checkOutAt ? ` • Out: ${formatTime(item.checkOutAt)}` : ' • Inside'}
                  </Text>
                  <View style={{ marginTop: 4 }}>
                    <Pill
                      label={item.method === 'qr' ? 'QR Scan' : 'Manual'}
                      color={item.method === 'qr' ? colors.accent : colors.info}
                    />
                  </View>
                </View>
                {!item.checkOutAt ? (
                  <Pressable
                    onPress={() => void checkOutAttendance(item.id)}
                    style={styles.outBtn}
                  >
                    <Text style={styles.outBtnText}>Check Out</Text>
                  </Pressable>
                ) : (
                  <Ionicons name="checkmark-done" size={18} color={colors.success} />
                )}
              </Card>
            );
          }}
        />
      ) : (
        <View style={{ flex: 1 }}>
          <View style={styles.manualSearch}>
            <Ionicons name="search" size={16} color={colors.textMuted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search member to check in..."
              placeholderTextColor={colors.textMuted}
              style={{ flex: 1, color: colors.text, fontSize: 14 }}
            />
          </View>
          <FlatList
            data={matchingMembers}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            ItemSeparatorComponent={ItemSeparator}
            initialNumToRender={12}
            maxToRenderPerBatch={12}
            windowSize={7}
            removeClippedSubviews={Platform.OS !== 'web'}
            renderItem={({ item }) => {
              const derived = deriveMemberStatus(item, settings.reminderDaysBefore);
              const checkedToday = checkedInMemberIds.has(item.id);
              return (
                <Card style={styles.recordCard}>
                  <Avatar name={item.fullName} uri={item.photoUrl} size={42} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowName}>{item.fullName}</Text>
                    <Text style={styles.rowSub}>
                      {item.memberCode} • {item.planName}
                    </Text>
                    <View style={{ marginTop: 4 }}>
                      <StatusBadge status={derived} />
                    </View>
                  </View>
                  <ActionButton
                    label={checkedToday ? 'Inside' : 'Check In'}
                    compact
                    variant={checkedToday ? 'secondary' : 'primary'}
                    disabled={checkedToday}
                    onPress={async () => {
                      const res = await checkInMember(item.id, 'manual');
                      setFeedback({ ok: res.ok, text: res.message });
                    }}
                  />
                </Card>
              );
            }}
          />
        </View>
      )}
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
  feedback: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  feedbackText: { fontSize: 13, fontWeight: '700', flex: 1 },
  cameraWrap: {
    height: 220,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    borderRadius: radius.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.accentBorder,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  camera: { width: '100%', height: '100%' },
  scanFrame: {
    position: 'absolute',
    width: 148,
    height: 148,
    borderWidth: 3,
    borderColor: colors.accent,
    borderRadius: radius.lg,
  },
  scanHint: {
    position: 'absolute',
    bottom: 10,
    color: colors.text,
    backgroundColor: 'rgba(9,13,18,0.7)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radius.full,
    fontSize: 12,
    fontWeight: '600',
  },
  codeRow: {
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  codeInput: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    height: 46,
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  goBtn: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  segBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: radius.sm + 2,
    alignItems: 'center',
  },
  segBtnActive: { backgroundColor: colors.accent },
  segText: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  manualSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    paddingHorizontal: 12,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  list: { paddingHorizontal: spacing.lg, paddingBottom: 100 },
  recordCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: spacing.md,
  },
  rowName: { color: colors.text, fontSize: 14, fontWeight: '800' },
  rowSub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  outBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  outBtnText: { color: colors.text, fontSize: 12, fontWeight: '700' },
});
