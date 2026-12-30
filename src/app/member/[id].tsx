import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useGym } from '../../store/GymContext';
import { colors, radius, spacing } from '../../theme';
import { confirmAction, showNotice } from '../../lib/alerts';
import { getMemberIdSignedUrl } from '../../lib/supabase';
import {
  buildReminderMessage,
  deriveMemberStatus,
  formatCurrency,
  formatDaysLeftLabel,
  formatShortDate,
  formatTime,
  sanitizePhoneForWhatsApp,
} from '../../lib/format';
import { Payment } from '../../types';
import { ActionButton, Avatar, Card, EmptyState, FormInput, Pill, StatusBadge } from '../../components/UI';
import { CollectPaymentModal, QRPassModal, ReceiptModal, RenewModal } from '../../components/Modals';

type TabKey = 'overview' | 'payments' | 'attendance' | 'coaching';

export default function MemberDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    members,
    plans,
    trainers,
    workoutPlans,
    dietPlans,
    payments,
    attendance,
    settings,
    isAdmin,
    checkInMember,
    collectPayment,
    renewMembership,
    setMemberStatus,
    updateMember,
    assignCoaching,
    logReminder,
    deleteMember,
  } = useGym();

  const member = members.find((m) => m.id === id) || null;
  const [tab, setTab] = useState<TabKey>('overview');
  const [showQR, setShowQR] = useState(false);
  const [showCollect, setShowCollect] = useState(false);
  const [showRenew, setShowRenew] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<Payment | null>(null);
  const [showIdProof, setShowIdProof] = useState(false);
  const [idProofResolvedUrl, setIdProofResolvedUrl] = useState<string | null>(null);
  const [loadingIdProof, setLoadingIdProof] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editGoal, setEditGoal] = useState('');
  const [editEmgName, setEditEmgName] = useState('');
  const [editEmgPhone, setEditEmgPhone] = useState('');
  const [editMedical, setEditMedical] = useState('');

  const openEdit = () => {
    if (!member) return;
    setEditName(member.fullName);
    setEditPhone(member.phone);
    setEditEmail(member.email);
    setEditAddress(member.address);
    setEditGoal(member.goal);
    setEditEmgName(member.emergencyContactName);
    setEditEmgPhone(member.emergencyContactPhone);
    setEditMedical(member.medicalNotes);
    setShowEdit(true);
  };

  const handleSaveEdit = async () => {
    if (!member) return;
    if (!editName.trim() || !editPhone.trim()) {
      showNotice('Missing Details', 'Full name and phone number are required.');
      return;
    }
    await updateMember(member.id, {
      fullName: editName.trim(),
      phone: editPhone.trim(),
      email: editEmail.trim(),
      address: editAddress.trim(),
      goal: editGoal.trim() || member.goal,
      emergencyContactName: editEmgName.trim(),
      emergencyContactPhone: editEmgPhone.trim(),
      medicalNotes: editMedical.trim(),
    });
    setShowEdit(false);
    showNotice('Saved', 'Member details updated.');
  };

  const openIdProof = async (rawPath: string) => {
    setShowIdProof(true);
    setIdProofResolvedUrl(null);
    setLoadingIdProof(true);
    const url = await getMemberIdSignedUrl(rawPath);
    setIdProofResolvedUrl(url);
    setLoadingIdProof(false);
    if (!url) {
      setShowIdProof(false);
      showNotice('ID Proof Unavailable', 'Could not load the private ID proof image.');
    }
  };

  const memberPayments = useMemo(
    () => payments.filter((p) => p.memberId === id),
    [payments, id]
  );
  const memberAttendance = useMemo(
    () => attendance.filter((a) => a.memberId === id),
    [attendance, id]
  );

  if (!member) {
    return (
      <View style={[styles.container, { justifyContent: 'center' }]}>
        <EmptyState
          icon="person-outline"
          title="Member not found"
          message="This member record may have been deleted."
          actionLabel="Go Back"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  const derived = deriveMemberStatus(member, settings.reminderDaysBefore);
  const trainer = trainers.find((t) => t.id === member.trainerId);
  const workoutPlan = workoutPlans.find((w) => w.id === member.workoutPlanId);
  const dietPlan = dietPlans.find((d) => d.id === member.dietPlanId);

  const sendWhatsApp = async () => {
    const reason =
      member.balanceDue > 0 ? 'due' : derived === 'expired' ? 'expired' : 'expiry';
    const message = buildReminderMessage(
      member,
      settings.gymName,
      settings.currencySymbol,
      reason
    );
    await logReminder({ memberId: member.id, channel: 'whatsapp', reason, message });
    const phone = sanitizePhoneForWhatsApp(member.phone);
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    await Linking.openURL(url).catch(() =>
      showNotice('WhatsApp Unavailable', 'Could not open WhatsApp on this device.')
    );
  };

  const handleToggleFreeze = () => {
    const nextStatus = member.status === 'frozen' ? 'active' : 'frozen';
    void setMemberStatus(member.id, nextStatus);
  };

  const handleDelete = () => {
    confirmAction({
      title: 'Delete Member',
      message: `Remove ${member.fullName} and all linked payments/attendance records?`,
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: async () => {
        await deleteMember(member.id);
        router.replace('/(tabs)/members');
      },
    });
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
      {/* Hero Card */}
      <Card style={styles.heroCard}>
        <View style={styles.heroTop}>
          <Avatar name={member.fullName} uri={member.photoUrl} size={64} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{member.fullName}</Text>
            <Text style={styles.code}>{member.memberCode} • {member.gender}</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
              <StatusBadge status={derived} />
              <Pill label={formatDaysLeftLabel(member.planEndDate)} color={colors.info} />
            </View>
          </View>
          <Pressable onPress={() => setShowQR(true)} style={styles.qrBtn}>
            <Ionicons name="qr-code" size={24} color={colors.textInverse} />
          </Pressable>
        </View>

        <View style={styles.heroStats}>
          <HeroMetric label="Plan" value={member.planName} />
          <HeroMetric label="Total Paid" value={formatCurrency(member.amountPaid, settings.currencySymbol)} color={colors.success} />
          <HeroMetric
            label="Balance"
            value={formatCurrency(member.balanceDue, settings.currencySymbol)}
            color={member.balanceDue > 0 ? colors.warning : colors.textSecondary}
          />
        </View>

        <View style={styles.actionGrid}>
          <QuickBtn label="Renew" icon="refresh" onPress={() => setShowRenew(true)} />
          <QuickBtn
            label="Collect Due"
            icon="card"
            onPress={() => setShowCollect(true)}
            disabled={member.balanceDue <= 0}
          />
          <QuickBtn
            label="Check In"
            icon="checkmark-circle"
            onPress={async () => {
              const res = await checkInMember(member.id, 'manual');
              showNotice('Attendance', res.message);
            }}
          />
          <QuickBtn label="WhatsApp" icon="logo-whatsapp" onPress={() => void sendWhatsApp()} />
        </View>
      </Card>

      {/* Tabs */}
      <View style={styles.tabBar}>
        {(['overview', 'payments', 'attendance', 'coaching'] as TabKey[]).map((t) => (
          <Pressable
            key={t}
            onPress={() => setTab(t)}
            style={[styles.tabItem, tab === t && styles.tabItemActive]}
          >
            <Text style={[styles.tabText, tab === t && { color: colors.textInverse }]}>
              {t === 'overview'
                ? 'Info'
                : t === 'payments'
                ? `Fees (${memberPayments.length})`
                : t === 'attendance'
                ? `Visits (${memberAttendance.length})`
                : 'Coach'}
            </Text>
          </Pressable>
        ))}
      </View>

      {tab === 'overview' && (
        <View style={{ gap: 12 }}>
          <Card style={{ gap: 10 }}>
            <Text style={styles.cardHeading}>Contact & Admission Details</Text>
            <DetailRow label="Phone" value={member.phone} />
            <DetailRow label="Email" value={member.email || '—'} />
            <DetailRow label="Joined On" value={formatShortDate(member.joinedDate)} />
            <DetailRow label="Current Period" value={`${formatShortDate(member.planStartDate)} → ${formatShortDate(member.planEndDate)}`} />
            <DetailRow label="Fitness Goal" value={member.goal} />
            <DetailRow label="Address" value={member.address || '—'} />
          </Card>

          <Card style={{ gap: 10 }}>
            <Text style={styles.cardHeading}>ID Proof & Emergency</Text>
            <DetailRow label="ID Proof" value={`${member.idProofType}${member.idProofNumber ? ` • ${member.idProofNumber}` : ''}`} />
            {member.idProofUrl ? (
              <ActionButton
                label="View Uploaded ID Proof"
                icon="id-card-outline"
                compact
                variant="secondary"
                onPress={() => void openIdProof(member.idProofUrl!)}
              />
            ) : null}
            <DetailRow label="Emergency Contact" value={member.emergencyContactName || '—'} />
            <DetailRow label="Emergency Phone" value={member.emergencyContactPhone || '—'} />
            <DetailRow label="Medical Notes" value={member.medicalNotes || 'None noted'} />
          </Card>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <ActionButton
              label="Edit"
              icon="create-outline"
              variant="secondary"
              onPress={openEdit}
              style={{ flex: 1 }}
            />
            <ActionButton
              label={member.status === 'frozen' ? 'Unfreeze' : 'Freeze'}
              icon="snow-outline"
              variant="secondary"
              onPress={handleToggleFreeze}
              style={{ flex: 1 }}
            />
            {isAdmin ? (
              <ActionButton
                label="Delete"
                icon="trash-outline"
                variant="danger"
                onPress={handleDelete}
              />
            ) : null}
          </View>
        </View>
      )}

      {tab === 'payments' && (
        <View style={{ gap: 10 }}>
          {memberPayments.length === 0 ? (
            <EmptyState
              icon="wallet-outline"
              title="No payments recorded"
              message="Payments and renewal receipts for this member will appear here."
            />
          ) : (
            memberPayments.map((pay) => (
              <Card key={pay.id} onPress={() => setActiveReceipt(pay)} style={styles.listRow}>
                <View style={styles.listIcon}>
                  <Ionicons name="receipt-outline" size={20} color={colors.success} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.listTitle}>{pay.paymentType.replace('_', ' ').toUpperCase()}</Text>
                  <Text style={styles.listSub}>
                    {pay.receiptNo} • {pay.paymentMethod}
                  </Text>
                  <Text style={styles.listSub}>{formatShortDate(pay.paidAt)}</Text>
                </View>
                <Text style={styles.amountPos}>
                  +{formatCurrency(pay.amount, settings.currencySymbol)}
                </Text>
              </Card>
            ))
          )}
        </View>
      )}

      {tab === 'attendance' && (
        <View style={{ gap: 10 }}>
          {memberAttendance.length === 0 ? (
            <EmptyState
              icon="calendar-outline"
              title="No attendance logs"
              message="Check-ins by QR pass or manual entry will be tracked here."
            />
          ) : (
            memberAttendance.map((att) => (
              <Card key={att.id} style={styles.listRow}>
                <View style={[styles.listIcon, { backgroundColor: colors.infoSoft }]}>
                  <Ionicons name={att.method === 'qr' ? 'qr-code' : 'hand-left'} size={18} color={colors.info} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.listTitle}>{formatShortDate(att.attendanceDate)}</Text>
                  <Text style={styles.listSub}>
                    In: {formatTime(att.checkInAt)}
                    {att.checkOutAt ? ` • Out: ${formatTime(att.checkOutAt)}` : ' • Active'}
                  </Text>
                </View>
                <Pill label={att.method.toUpperCase()} color={att.method === 'qr' ? colors.accent : colors.info} />
              </Card>
            ))
          )}
        </View>
      )}

      {tab === 'coaching' && (
        <View style={{ gap: 12 }}>
          <Card>
            <Text style={styles.cardHeading}>Assigned Trainer</Text>
            <Text style={styles.helperSub}>Tap to change trainer assignment</Text>
            <View style={styles.chipWrap}>
              <Pressable
                onPress={() => void assignCoaching({ memberId: member.id, trainerId: null, workoutPlanId: member.workoutPlanId, dietPlanId: member.dietPlanId })}
                style={[styles.assignChip, !member.trainerId && styles.assignChipActive]}
              >
                <Text style={[styles.assignChipText, !member.trainerId && { color: colors.textInverse }]}>None</Text>
              </Pressable>
              {trainers.map((t) => (
                <Pressable
                  key={t.id}
                  onPress={() => void assignCoaching({ memberId: member.id, trainerId: t.id, workoutPlanId: member.workoutPlanId, dietPlanId: member.dietPlanId })}
                  style={[styles.assignChip, member.trainerId === t.id && styles.assignChipActive]}
                >
                  <Text style={[styles.assignChipText, member.trainerId === t.id && { color: colors.textInverse }]}>
                    {t.fullName}
                  </Text>
                </Pressable>
              ))}
            </View>
            {trainer && <Text style={styles.assignedNote}>{trainer.specialty} • {trainer.shift}</Text>}
          </Card>

          <Card>
            <Text style={styles.cardHeading}>Workout Plan</Text>
            <View style={styles.chipWrap}>
              {workoutPlans.map((w) => (
                <Pressable
                  key={w.id}
                  onPress={() => void assignCoaching({ memberId: member.id, trainerId: member.trainerId, workoutPlanId: w.id, dietPlanId: member.dietPlanId })}
                  style={[styles.assignChip, member.workoutPlanId === w.id && styles.assignChipActive]}
                >
                  <Text style={[styles.assignChipText, member.workoutPlanId === w.id && { color: colors.textInverse }]}>
                    {w.title}
                  </Text>
                </Pressable>
              ))}
            </View>
            {workoutPlan ? (
              <View style={styles.planDetailBox}>
                <Text style={styles.planDetailTitle}>
                  {workoutPlan.title} ({workoutPlan.level} • {workoutPlan.daysPerWeek}d/wk)
                </Text>
                <Text style={styles.planDetailText}>{workoutPlan.schedule}</Text>
              </View>
            ) : (
              <Text style={styles.assignedNote}>No workout plan assigned yet.</Text>
            )}
          </Card>

          <Card>
            <Text style={styles.cardHeading}>Diet Plan</Text>
            <View style={styles.chipWrap}>
              {dietPlans.map((d) => (
                <Pressable
                  key={d.id}
                  onPress={() => void assignCoaching({ memberId: member.id, trainerId: member.trainerId, workoutPlanId: member.workoutPlanId, dietPlanId: d.id })}
                  style={[styles.assignChip, member.dietPlanId === d.id && styles.assignChipActive]}
                >
                  <Text style={[styles.assignChipText, member.dietPlanId === d.id && { color: colors.textInverse }]}>
                    {d.title}
                  </Text>
                </Pressable>
              ))}
            </View>
            {dietPlan ? (
              <View style={styles.planDetailBox}>
                <Text style={styles.planDetailTitle}>
                  {dietPlan.title} ({dietPlan.targetCalories} kcal • {dietPlan.proteinGrams}g protein)
                </Text>
                <Text style={styles.planDetailText}>{dietPlan.mealsSummary}</Text>
              </View>
            ) : (
              <Text style={styles.assignedNote}>No diet plan assigned yet.</Text>
            )}
          </Card>
        </View>
      )}

      <QRPassModal
        visible={showQR}
        member={member}
        gymName={settings.gymName}
        onClose={() => setShowQR(false)}
      />
      <CollectPaymentModal
        visible={showCollect}
        member={member}
        currencySymbol={settings.currencySymbol}
        onClose={() => setShowCollect(false)}
        onSubmit={async (args) => {
          const pay = await collectPayment({
            memberId: member.id,
            amount: args.amount,
            paymentMethod: args.paymentMethod,
            paymentType: 'balance',
            notes: args.notes,
          });
          setShowCollect(false);
          setActiveReceipt(pay);
        }}
      />
      <RenewModal
        visible={showRenew}
        member={member}
        plans={plans}
        currencySymbol={settings.currencySymbol}
        onClose={() => setShowRenew(false)}
        onSubmit={async (args) => {
          const pay = await renewMembership({ memberId: member.id, ...args });
          setShowRenew(false);
          if (pay) setActiveReceipt(pay);
        }}
      />
      <ReceiptModal
        visible={Boolean(activeReceipt)}
        payment={activeReceipt}
        member={member}
        settings={settings}
        onClose={() => setActiveReceipt(null)}
      />
      <Modal
        visible={showIdProof}
        transparent
        animationType="fade"
        onRequestClose={() => setShowIdProof(false)}
      >
        <View style={styles.idModalBackdrop}>
          <View style={styles.idModalCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.cardHeading}>{member.idProofType} Proof</Text>
              <Pressable onPress={() => setShowIdProof(false)} hitSlop={10}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </Pressable>
            </View>
            {loadingIdProof ? (
              <View style={{ height: 240, alignItems: 'center', justifyContent: 'center' }}>
                <ActivityIndicator size="large" color={colors.accent} />
              </View>
            ) : idProofResolvedUrl ? (
              <Image
                source={{ uri: idProofResolvedUrl }}
                style={{ width: '100%', height: 280, borderRadius: radius.md, backgroundColor: colors.bgElevated }}
                resizeMode="contain"
              />
            ) : null}
          </View>
        </View>
      </Modal>
      <Modal
        visible={showEdit}
        transparent
        animationType="slide"
        onRequestClose={() => setShowEdit(false)}
      >
        <View style={styles.idModalBackdrop}>
          <View style={[styles.idModalCard, { maxHeight: '88%' }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.cardHeading}>Edit Member</Text>
              <Pressable onPress={() => setShowEdit(false)} hitSlop={10}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <FormInput label="Full Name *" value={editName} onChangeText={setEditName} />
              <FormInput label="Phone *" value={editPhone} onChangeText={setEditPhone} keyboardType="phone-pad" />
              <FormInput label="Email" value={editEmail} onChangeText={setEditEmail} autoCapitalize="none" keyboardType="email-address" />
              <FormInput label="Fitness Goal" value={editGoal} onChangeText={setEditGoal} />
              <FormInput label="Address" value={editAddress} onChangeText={setEditAddress} multiline />
              <FormInput label="Emergency Contact Name" value={editEmgName} onChangeText={setEditEmgName} />
              <FormInput label="Emergency Contact Phone" value={editEmgPhone} onChangeText={setEditEmgPhone} keyboardType="phone-pad" />
              <FormInput label="Medical Notes" value={editMedical} onChangeText={setEditMedical} multiline />
              <ActionButton label="Save Changes" icon="save-outline" onPress={() => void handleSaveEdit()} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function HeroMetric({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '600' }}>{label}</Text>
      <Text style={{ color: color || colors.text, fontSize: 14, fontWeight: '800', marginTop: 2 }} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function QuickBtn({
  label,
  icon,
  onPress,
  disabled,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.qBtn, disabled && { opacity: 0.4 }]}
    >
      <Ionicons name={icon} size={18} color={colors.accent} />
      <Text style={styles.qBtnText} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Text style={{ color: colors.textMuted, fontSize: 13 }}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600', flex: 1, textAlign: 'right' }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 40 },
  heroCard: { marginBottom: spacing.lg },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { color: colors.text, fontSize: 20, fontWeight: '900' },
  code: { color: colors.textSecondary, fontSize: 13, marginTop: 2 },
  qrBtn: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroStats: {
    flexDirection: 'row',
    backgroundColor: colors.bgElevated,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.lg,
    gap: 10,
  },
  actionGrid: { flexDirection: 'row', gap: 8, marginTop: spacing.md },
  qBtn: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  qBtnText: { color: colors.text, fontSize: 11, fontWeight: '700' },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.sm + 2 },
  tabItemActive: { backgroundColor: colors.accent },
  tabText: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
  cardHeading: { color: colors.text, fontSize: 15, fontWeight: '800', marginBottom: 4 },
  helperSub: { color: colors.textMuted, fontSize: 12, marginBottom: 8 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: spacing.md },
  listIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listTitle: { color: colors.text, fontSize: 14, fontWeight: '700' },
  listSub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  amountPos: { color: colors.success, fontSize: 15, fontWeight: '800' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  assignChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.md,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  assignChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  assignChipText: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
  assignedNote: { color: colors.textSecondary, fontSize: 12, marginTop: 10 },
  planDetailBox: {
    backgroundColor: colors.bgElevated,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: 12,
    gap: 4,
  },
  planDetailTitle: { color: colors.accent, fontSize: 13, fontWeight: '800' },
  planDetailText: { color: colors.textSecondary, fontSize: 12, lineHeight: 19 },
  idModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  idModalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.lg,
    gap: spacing.md,
  },
});
