import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { showNotice } from '../lib/alerts';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useGym } from '../store/GymContext';
import { colors, radius, spacing } from '../theme';
import { Gender, Member, Payment, PaymentMethod } from '../types';
import { addDaysISO, formatCurrency, formatShortDate, todayISO } from '../lib/format';
import { ActionButton, Card, FormInput } from '../components/UI';
import { QRPassModal, ReceiptModal } from '../components/Modals';

const GENDERS: Gender[] = ['Male', 'Female', 'Other'];
const ID_TYPES = ['Aadhaar', 'PAN Card', 'Driving License', 'Passport', 'Voter ID'];
const GOALS = ['Fat Loss', 'Muscle Gain', 'General Fitness', 'Strength', 'Athletic Conditioning'];
const PAYMENT_METHODS: PaymentMethod[] = ['UPI', 'Cash', 'Card', 'Bank Transfer'];

export default function AdmissionScreen() {
  const { plans, trainers, workoutPlans, dietPlans, settings, admitMember } = useGym();
  const activePlans = plans.filter((p) => p.isActive);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState<Gender>('Male');
  const [dob, setDob] = useState('');
  const [address, setAddress] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [idProofType, setIdProofType] = useState('Aadhaar');
  const [idProofNumber, setIdProofNumber] = useState('');
  const [idProofUrl, setIdProofUrl] = useState<string | null>(null);
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [medicalNotes, setMedicalNotes] = useState('');
  const [goal, setGoal] = useState('Fat Loss');

  const [selectedPlanId, setSelectedPlanId] = useState(activePlans[0]?.id || '');
  const [startDate, setStartDate] = useState(todayISO());
  const [trainerId, setTrainerId] = useState<string | null>(trainers[0]?.id || null);
  const [workoutPlanId, setWorkoutPlanId] = useState<string | null>(null);
  const [dietPlanId, setDietPlanId] = useState<string | null>(null);

  const selectedPlan = activePlans.find((p) => p.id === selectedPlanId) || activePlans[0];
  const [discount, setDiscount] = useState('0');
  const [paidNow, setPaidNow] = useState(
    selectedPlan ? String(selectedPlan.price + selectedPlan.admissionFee) : '0'
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [createdMember, setCreatedMember] = useState<Member | null>(null);
  const [createdPayment, setCreatedPayment] = useState<Payment | null>(null);
  const [showQR, setShowQR] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);

  const grossFee = (selectedPlan?.price || 0) + (selectedPlan?.admissionFee || 0);
  const discountNum = Math.max(Number(discount) || 0, 0);
  const totalFee = Math.max(grossFee - discountNum, 0);
  const paidNum = Math.max(Number(paidNow) || 0, 0);
  const balanceDue = Math.max(totalFee - paidNum, 0);
  const endDate = addDaysISO(startDate || todayISO(), selectedPlan?.durationDays || 30);

  const pickImage = async (target: 'photo' | 'id') => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: target === 'photo' ? [1, 1] : [4, 3],
      quality: 0.7,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      if (target === 'photo') setPhotoUrl(res.assets[0].uri);
      else setIdProofUrl(res.assets[0].uri);
    }
  };

  const capturePhoto = async (target: 'photo' | 'id') => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      showNotice('Camera Permission', 'Please allow camera access to capture member photos.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: target === 'photo' ? [1, 1] : [4, 3],
      quality: 0.7,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      if (target === 'photo') setPhotoUrl(res.assets[0].uri);
      else setIdProofUrl(res.assets[0].uri);
    }
  };

  const handleSelectPlan = (planId: string) => {
    setSelectedPlanId(planId);
    const p = activePlans.find((item) => item.id === planId);
    if (p) {
      const nextTotal = Math.max(p.price + p.admissionFee - discountNum, 0);
      setPaidNow(String(nextTotal));
    }
  };

  const handleSubmit = async () => {
    if (!fullName.trim() || !phone.trim()) {
      showNotice('Missing Details', 'Full name and phone number are required for admission.');
      return;
    }
    if (!selectedPlan) {
      showNotice('No Plan Selected', 'Please select a membership plan.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await admitMember({
        fullName,
        phone,
        email,
        gender,
        dateOfBirth: dob || undefined,
        address,
        photoUrl,
        idProofType,
        idProofNumber,
        idProofUrl,
        emergencyContactName: emergencyName,
        emergencyContactPhone: emergencyPhone,
        medicalNotes,
        goal,
        planId: selectedPlan.id,
        planStartDate: startDate || todayISO(),
        trainerId,
        workoutPlanId,
        dietPlanId,
        discount: discountNum,
        paidNow: paidNum,
        paymentMethod,
        dueDate: balanceDue > 0 ? addDaysISO(startDate || todayISO(), 7) : null,
        notes,
      });
      setCreatedMember(result.member);
      setCreatedPayment(result.payment);
    } finally {
      setSubmitting(false);
    }
  };

  if (createdMember) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.successWrap}>
        <View style={styles.successIcon}>
          <Ionicons name="checkmark-done" size={44} color={colors.textInverse} />
        </View>
        <Text style={styles.successTitle}>Admission Complete!</Text>
        <Text style={styles.successSub}>
          {createdMember.fullName} is now registered as{' '}
          <Text style={{ color: colors.accent, fontWeight: '800' }}>{createdMember.memberCode}</Text>
        </Text>

        <Card style={{ width: '100%', marginVertical: spacing.xl, gap: 10 }}>
          <SummaryLine label="Plan" value={createdMember.planName} />
          <SummaryLine label="Valid Period" value={`${formatShortDate(createdMember.planStartDate)} → ${formatShortDate(createdMember.planEndDate)}`} />
          <SummaryLine label="Total Fee" value={formatCurrency(createdMember.totalFee, settings.currencySymbol)} />
          <SummaryLine label="Paid Now" value={formatCurrency(createdMember.amountPaid, settings.currencySymbol)} accent={colors.success} />
          {createdMember.balanceDue > 0 && (
            <SummaryLine label="Balance Due" value={formatCurrency(createdMember.balanceDue, settings.currencySymbol)} accent={colors.warning} />
          )}
        </Card>

        <View style={{ width: '100%', gap: 10 }}>
          <ActionButton label="Show QR Check-In Pass" icon="qr-code-outline" onPress={() => setShowQR(true)} />
          {createdPayment && (
            <ActionButton
              label="View & Share Receipt"
              icon="receipt-outline"
              variant="secondary"
              onPress={() => setShowReceipt(true)}
            />
          )}
          <ActionButton
            label="Open Member Profile"
            icon="person-outline"
            variant="ghost"
            onPress={() => router.replace(`/member/${createdMember.id}`)}
          />
        </View>

        <QRPassModal
          visible={showQR}
          member={createdMember}
          gymName={settings.gymName}
          onClose={() => setShowQR(false)}
        />
        <ReceiptModal
          visible={showReceipt}
          payment={createdPayment}
          member={createdMember}
          settings={settings}
          onClose={() => setShowReceipt(false)}
        />
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* 1. Photo & Personal */}
        <SectionTitle number="1" title="Personal Information" />
        <Card style={styles.sectionCard}>
          <View style={styles.photoRow}>
            {photoUrl ? (
              <Image source={{ uri: photoUrl }} style={styles.photoPreview} />
            ) : (
              <View style={styles.photoPlaceholder}>
                <Ionicons name="person-outline" size={30} color={colors.textMuted} />
              </View>
            )}
            <View style={{ flex: 1, gap: 8 }}>
              <Text style={styles.helperTitle}>Member Photo</Text>
              <View style={styles.rowGap}>
                <ActionButton label="Camera" icon="camera-outline" compact variant="secondary" onPress={() => void capturePhoto('photo')} />
                <ActionButton label="Gallery" icon="image-outline" compact variant="secondary" onPress={() => void pickImage('photo')} />
              </View>
            </View>
          </View>

          <FormInput label="Full Name *" value={fullName} onChangeText={setFullName} placeholder="e.g. Rahul Mehta" />
          <View style={styles.rowGap}>
            <FormInput
              label="Phone Number *"
              value={phone}
              onChangeText={setPhone}
              placeholder="+91 98765 43210"
              keyboardType="phone-pad"
              containerStyle={{ flex: 1 }}
            />
            <FormInput
              label="DOB (YYYY-MM-DD)"
              value={dob}
              onChangeText={setDob}
              placeholder="1996-05-15"
              containerStyle={{ flex: 1 }}
            />
          </View>
          <FormInput
            label="Email Address"
            value={email}
            onChangeText={setEmail}
            placeholder="rahul@example.com"
            autoCapitalize="none"
            keyboardType="email-address"
          />

          <Text style={styles.label}>Gender</Text>
          <View style={styles.wrapRow}>
            {GENDERS.map((g) => (
              <Pressable
                key={g}
                onPress={() => setGender(g)}
                style={[styles.selectChip, gender === g && styles.selectChipActive]}
              >
                <Text style={[styles.selectChipText, gender === g && { color: colors.textInverse }]}>{g}</Text>
              </Pressable>
            ))}
          </View>

          <FormInput label="Address" value={address} onChangeText={setAddress} placeholder="Flat, street, area, city" multiline />
        </Card>

        {/* 2. ID Proof & Emergency */}
        <SectionTitle number="2" title="ID Proof & Emergency Contact" />
        <Card style={styles.sectionCard}>
          <Text style={styles.label}>ID Proof Type</Text>
          <View style={styles.wrapRow}>
            {ID_TYPES.map((t) => (
              <Pressable
                key={t}
                onPress={() => setIdProofType(t)}
                style={[styles.selectChip, idProofType === t && styles.selectChipActive]}
              >
                <Text style={[styles.selectChipText, idProofType === t && { color: colors.textInverse }]}>{t}</Text>
              </Pressable>
            ))}
          </View>
          <FormInput label="ID Proof Number" value={idProofNumber} onChangeText={setIdProofNumber} placeholder="Enter ID number" />

          <Pressable onPress={() => void pickImage('id')} style={styles.uploadBox}>
            {idProofUrl ? (
              <Image source={{ uri: idProofUrl }} style={styles.idPreview} />
            ) : (
              <>
                <Ionicons name="id-card-outline" size={24} color={colors.accent} />
                <Text style={styles.uploadText}>Tap to attach ID proof photo (optional)</Text>
              </>
            )}
          </Pressable>

          <View style={styles.rowGap}>
            <FormInput
              label="Emergency Contact Name"
              value={emergencyName}
              onChangeText={setEmergencyName}
              placeholder="Parent / spouse"
              containerStyle={{ flex: 1 }}
            />
            <FormInput
              label="Emergency Phone"
              value={emergencyPhone}
              onChangeText={setEmergencyPhone}
              placeholder="+91..."
              keyboardType="phone-pad"
              containerStyle={{ flex: 1 }}
            />
          </View>

          <Text style={styles.label}>Fitness Goal</Text>
          <View style={styles.wrapRow}>
            {GOALS.map((g) => (
              <Pressable
                key={g}
                onPress={() => setGoal(g)}
                style={[styles.selectChip, goal === g && styles.selectChipActive]}
              >
                <Text style={[styles.selectChipText, goal === g && { color: colors.textInverse }]}>{g}</Text>
              </Pressable>
            ))}
          </View>

          <FormInput
            label="Medical / Injury Notes"
            value={medicalNotes}
            onChangeText={setMedicalNotes}
            placeholder="Allergies, knee pain, asthma, blood pressure..."
            multiline
          />
        </Card>

        {/* 3. Plan & Coaching */}
        <SectionTitle number="3" title="Membership Plan & Coaching" />
        <Card style={styles.sectionCard}>
          <View style={{ gap: 8, marginBottom: spacing.md }}>
            {activePlans.map((p) => {
              const active = p.id === selectedPlan?.id;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => handleSelectPlan(p.id)}
                  style={[styles.planRow, active && styles.planRowActive]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.planTitle}>{p.name}</Text>
                    <Text style={styles.planMeta}>
                      {p.durationDays} days • Admission fee {formatCurrency(p.admissionFee, settings.currencySymbol)}
                    </Text>
                  </View>
                  <Text style={[styles.planPrice, active && { color: colors.accent }]}>
                    {formatCurrency(p.price, settings.currencySymbol)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <FormInput label="Start Date (YYYY-MM-DD)" value={startDate} onChangeText={setStartDate} placeholder="YYYY-MM-DD" />
          <Text style={styles.validHint}>
            Membership will run until <Text style={{ color: colors.accent, fontWeight: '700' }}>{formatShortDate(endDate)}</Text>
          </Text>

          <Text style={styles.label}>Assign Trainer (optional)</Text>
          <View style={styles.wrapRow}>
            <Pressable
              onPress={() => setTrainerId(null)}
              style={[styles.selectChip, trainerId === null && styles.selectChipActive]}
            >
              <Text style={[styles.selectChipText, trainerId === null && { color: colors.textInverse }]}>None</Text>
            </Pressable>
            {trainers.map((t) => (
              <Pressable
                key={t.id}
                onPress={() => setTrainerId(t.id)}
                style={[styles.selectChip, trainerId === t.id && styles.selectChipActive]}
              >
                <Text style={[styles.selectChipText, trainerId === t.id && { color: colors.textInverse }]}>
                  {t.fullName.split(' ')[0]}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Workout Plan (optional)</Text>
          <View style={styles.wrapRow}>
            <Pressable
              onPress={() => setWorkoutPlanId(null)}
              style={[styles.selectChip, workoutPlanId === null && styles.selectChipActive]}
            >
              <Text style={[styles.selectChipText, workoutPlanId === null && { color: colors.textInverse }]}>None</Text>
            </Pressable>
            {workoutPlans.map((w) => (
              <Pressable
                key={w.id}
                onPress={() => setWorkoutPlanId(w.id)}
                style={[styles.selectChip, workoutPlanId === w.id && styles.selectChipActive]}
              >
                <Text style={[styles.selectChipText, workoutPlanId === w.id && { color: colors.textInverse }]}>
                  {w.title}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Diet Plan (optional)</Text>
          <View style={styles.wrapRow}>
            <Pressable
              onPress={() => setDietPlanId(null)}
              style={[styles.selectChip, dietPlanId === null && styles.selectChipActive]}
            >
              <Text style={[styles.selectChipText, dietPlanId === null && { color: colors.textInverse }]}>None</Text>
            </Pressable>
            {dietPlans.map((d) => (
              <Pressable
                key={d.id}
                onPress={() => setDietPlanId(d.id)}
                style={[styles.selectChip, dietPlanId === d.id && styles.selectChipActive]}
              >
                <Text style={[styles.selectChipText, dietPlanId === d.id && { color: colors.textInverse }]}>
                  {d.title}
                </Text>
              </Pressable>
            ))}
          </View>
        </Card>

        {/* 4. Payment */}
        <SectionTitle number="4" title="Fee Payment & Summary" />
        <Card style={styles.sectionCard}>
          <View style={styles.feeBox}>
            <SummaryLine label={`Plan Fee (${selectedPlan?.name || '-'})`} value={formatCurrency(selectedPlan?.price || 0, settings.currencySymbol)} />
            <SummaryLine label="Admission Fee" value={formatCurrency(selectedPlan?.admissionFee || 0, settings.currencySymbol)} />
            <SummaryLine label="Discount" value={`- ${formatCurrency(discountNum, settings.currencySymbol)}`} />
            <View style={styles.divider} />
            <SummaryLine label="Total Payable" value={formatCurrency(totalFee, settings.currencySymbol)} accent={colors.accent} bold />
          </View>

          <View style={styles.rowGap}>
            <FormInput
              label={`Discount (${settings.currencySymbol})`}
              value={discount}
              onChangeText={setDiscount}
              keyboardType="numeric"
              containerStyle={{ flex: 1 }}
            />
            <FormInput
              label={`Paying Now (${settings.currencySymbol})`}
              value={paidNow}
              onChangeText={setPaidNow}
              keyboardType="numeric"
              containerStyle={{ flex: 1 }}
            />
          </View>

          {balanceDue > 0 && (
            <View style={styles.balanceBanner}>
              <Ionicons name="alert-circle-outline" size={18} color={colors.warning} />
              <Text style={styles.balanceText}>
                Pending balance of {formatCurrency(balanceDue, settings.currencySymbol)} will be tracked under Dues (due in 7 days).
              </Text>
            </View>
          )}

          <Text style={styles.label}>Payment Method</Text>
          <View style={styles.wrapRow}>
            {PAYMENT_METHODS.map((m) => (
              <Pressable
                key={m}
                onPress={() => setPaymentMethod(m)}
                style={[styles.selectChip, paymentMethod === m && styles.selectChipActive]}
              >
                <Text style={[styles.selectChipText, paymentMethod === m && { color: colors.textInverse }]}>{m}</Text>
              </Pressable>
            ))}
          </View>

          <FormInput label="Payment / Admission Notes" value={notes} onChangeText={setNotes} placeholder="Optional reference or transaction note" />
        </Card>

        <ActionButton
          label={submitting ? 'Completing Admission...' : `Complete Admission • ${formatCurrency(paidNum, settings.currencySymbol)}`}
          icon="checkmark-circle"
          disabled={submitting}
          onPress={() => void handleSubmit()}
          style={{ marginTop: 4, marginBottom: 40 }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function SectionTitle({ number, title }: { number: string; title: string }) {
  return (
    <View style={styles.secRow}>
      <View style={styles.secBadge}>
        <Text style={styles.secNum}>{number}</Text>
      </View>
      <Text style={styles.secTitle}>{title}</Text>
    </View>
  );
}

function SummaryLine({
  label,
  value,
  accent,
  bold,
}: {
  label: string;
  value: string;
  accent?: string;
  bold?: boolean;
}) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <Text style={{ color: bold ? colors.text : colors.textSecondary, fontSize: bold ? 15 : 13, fontWeight: bold ? '800' : '500' }}>
        {label}
      </Text>
      <Text style={{ color: accent || colors.text, fontSize: bold ? 17 : 13, fontWeight: bold ? '800' : '700' }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 40 },
  secRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: spacing.md, marginBottom: spacing.sm },
  secBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secNum: { color: colors.textInverse, fontSize: 12, fontWeight: '900' },
  secTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  sectionCard: { marginBottom: spacing.md },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: spacing.lg },
  photoPreview: { width: 72, height: 72, borderRadius: 36, borderWidth: 2, borderColor: colors.accent },
  photoPlaceholder: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helperTitle: { color: colors.text, fontSize: 14, fontWeight: '700' },
  rowGap: { flexDirection: 'row', gap: 10 },
  label: { color: colors.textSecondary, fontSize: 12, fontWeight: '600', marginBottom: 8 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.md },
  selectChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  selectChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  selectChipText: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
  uploadBox: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderLight,
    borderRadius: radius.md,
    backgroundColor: colors.bgElevated,
    padding: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: spacing.md,
  },
  idPreview: { width: '100%', height: 120, borderRadius: radius.sm },
  uploadText: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  planRowActive: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  planTitle: { color: colors.text, fontSize: 14, fontWeight: '800' },
  planMeta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  planPrice: { color: colors.text, fontSize: 16, fontWeight: '900' },
  validHint: { color: colors.textSecondary, fontSize: 12, marginTop: -8, marginBottom: spacing.md },
  feeBox: {
    backgroundColor: colors.bgElevated,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 8,
    marginBottom: spacing.md,
  },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 4 },
  balanceBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.warningSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  balanceText: { color: colors.warning, fontSize: 12, fontWeight: '600', flex: 1 },
  successWrap: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  successIcon: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  successTitle: { color: colors.text, fontSize: 26, fontWeight: '900' },
  successSub: { color: colors.textSecondary, fontSize: 15, textAlign: 'center', marginTop: 6 },
});
