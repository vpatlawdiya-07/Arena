import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGym } from '../store/GymContext';
import { colors, radius, spacing } from '../theme';
import { ActionButton, Card, FormInput } from '../components/UI';
import { confirmAction, showNotice } from '../lib/alerts';
import { exportAttendanceCsv, exportMembersCsv, exportPaymentsCsv } from '../lib/export';

export default function SettingsScreen() {
  const {
    settings,
    members,
    payments,
    attendance,
    isSupabaseReady,
    isAdmin,
    session,
    syncError,
    clearSyncError,
    refreshFromCloud,
    updateSettings,
    resetDemoData,
  } = useGym();

  const [gymName, setGymName] = useState(settings.gymName);
  const [tagline, setTagline] = useState(settings.tagline);
  const [address, setAddress] = useState(settings.address);
  const [phone, setPhone] = useState(settings.phone);
  const [email, setEmail] = useState(settings.email);
  const [gstNumber, setGstNumber] = useState(settings.gstNumber || '');
  const [currencySymbol, setCurrencySymbol] = useState(settings.currencySymbol);
  const [reminderDays, setReminderDays] = useState(String(settings.reminderDaysBefore));
  const [exporting, setExporting] = useState<'members' | 'payments' | 'attendance' | null>(null);

  const handleExport = async (kind: 'members' | 'payments' | 'attendance') => {
    setExporting(kind);
    const res =
      kind === 'members'
        ? await exportMembersCsv(members)
        : kind === 'payments'
        ? await exportPaymentsCsv(payments, members)
        : await exportAttendanceCsv(attendance, members);
    setExporting(null);
    if (!res.ok) {
      showNotice('Export Failed', res.error || 'Could not export CSV file.');
    }
  };

  const handleSave = async () => {
    await updateSettings({
      gymName: gymName.trim() || 'Your Gym',
      tagline: tagline.trim(),
      address: address.trim(),
      phone: phone.trim(),
      email: email.trim(),
      gstNumber: gstNumber.trim(),
      currencySymbol: currencySymbol.trim() || '₹',
      reminderDaysBefore: Math.max(Number(reminderDays) || 7, 1),
    });
    showNotice('Saved', 'Organization settings have been updated.');
  };

  const handleReset = () => {
    confirmAction({
      title: 'Reset Demo Data',
      message: 'Restore all sample members, payments, attendance, and plans back to defaults?',
      confirmLabel: 'Reset',
      destructive: true,
      onConfirm: async () => {
        await resetDemoData();
        showNotice('Done', 'Demo data has been restored.');
      },
    });
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
      <Card style={styles.cloudCard}>
        <View style={styles.cloudRow}>
          <View
            style={[
              styles.cloudIcon,
              { backgroundColor: isSupabaseReady ? colors.successSoft : colors.warningSoft },
            ]}
          >
            <Ionicons
              name={isSupabaseReady ? 'cloud-done' : 'cloud-offline'}
              size={22}
              color={isSupabaseReady ? colors.success : colors.warning}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cloudTitle}>
              {session?.mode === 'supabase'
                ? 'Connected to Arena Cloud'
                : isSupabaseReady
                ? 'Supabase Ready (Demo Active)'
                : 'Demo Mode (Local Storage)'}
            </Text>
            <Text style={styles.cloudSub}>
              {session?.mode === 'supabase'
                ? 'Active session is syncing live with PostgreSQL.'
                : isSupabaseReady
                ? 'Sign out and sign in with your staff email to switch to live cloud sync.'
                : 'Add EXPO_PUBLIC_SUPABASE_URL & EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env to enable live cloud sync.'}
            </Text>
          </View>
        </View>
      </Card>

      {syncError ? (
        <Card style={{ marginTop: spacing.md, borderColor: colors.danger }}>
          <Text style={[styles.cloudTitle, { color: colors.danger }]}>Cloud Sync Issue</Text>
          <Text style={styles.cloudSub}>{syncError}</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: spacing.sm }}>
            <ActionButton
              label="Retry Sync"
              icon="sync-outline"
              compact
              onPress={() => void refreshFromCloud()}
            />
            <ActionButton
              label="Dismiss"
              variant="secondary"
              compact
              onPress={clearSyncError}
            />
          </View>
        </Card>
      ) : null}

      <Card style={{ marginTop: spacing.lg }}>
        <Text style={styles.sectionTitle}>Organization Profile</Text>
        <Text style={styles.maintSub}>
          {isAdmin
            ? 'Customize the name and contact details shown on your dashboard, QR passes, and receipts inside Arena.'
            : 'Read-only view. Ask an owner or admin to update organization details.'}
        </Text>
        <FormInput
          label="Organization Name"
          value={gymName}
          onChangeText={setGymName}
          placeholder="Enter your gym or studio name"
          containerStyle={{ marginTop: spacing.sm }}
        />
        <FormInput label="Tagline" value={tagline} onChangeText={setTagline} />
        <FormInput label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <FormInput label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" />
        <FormInput label="Address" value={address} onChangeText={setAddress} multiline />
        <FormInput
          label="GST / Tax ID (shown on PDF receipts)"
          value={gstNumber}
          onChangeText={setGstNumber}
          autoCapitalize="characters"
          placeholder="Optional"
        />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <FormInput label="Currency Symbol" value={currencySymbol} onChangeText={setCurrencySymbol} containerStyle={{ flex: 1 }} />
          <FormInput label="Expiry Alert Days" value={reminderDays} onChangeText={setReminderDays} keyboardType="numeric" containerStyle={{ flex: 1 }} />
        </View>
        <ActionButton
          label={isAdmin ? 'Save Settings' : 'Owner / Admin Only'}
          icon="save-outline"
          disabled={!isAdmin}
          onPress={() => void handleSave()}
        />
      </Card>

      <Card style={{ marginTop: spacing.lg, gap: 10 }}>
        <Text style={styles.sectionTitle}>Data Exports & Backups (CSV)</Text>
        <Text style={styles.maintSub}>
          Download spreadsheets of your members, payment receipts, and attendance logs for accounting or backup.
        </Text>
        <ActionButton
          label={exporting === 'members' ? 'Exporting Members...' : `Export Members (${members.length})`}
          icon="people-outline"
          variant="secondary"
          disabled={Boolean(exporting)}
          onPress={() => void handleExport('members')}
        />
        <ActionButton
          label={exporting === 'payments' ? 'Exporting Payments...' : `Export Payments (${payments.length})`}
          icon="receipt-outline"
          variant="secondary"
          disabled={Boolean(exporting)}
          onPress={() => void handleExport('payments')}
        />
        <ActionButton
          label={exporting === 'attendance' ? 'Exporting Attendance...' : `Export Attendance (${attendance.length})`}
          icon="calendar-outline"
          variant="secondary"
          disabled={Boolean(exporting)}
          onPress={() => void handleExport('attendance')}
        />
      </Card>

      {session?.mode !== 'supabase' && (
        <Card style={{ marginTop: spacing.lg, gap: 10 }}>
          <Text style={styles.sectionTitle}>Maintenance</Text>
          <Text style={styles.maintSub}>
            Restore sample gym members, plans, payments, and attendance logs for testing.
          </Text>
          <ActionButton label="Reset Demo Data" icon="refresh-outline" variant="danger" onPress={handleReset} />
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 40 },
  cloudCard: { borderColor: colors.borderLight },
  cloudRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cloudIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cloudTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  cloudSub: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, marginTop: 2 },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '800', marginBottom: spacing.md },
  maintSub: { color: colors.textSecondary, fontSize: 13 },
});
