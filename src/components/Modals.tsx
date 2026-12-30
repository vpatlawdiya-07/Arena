import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../theme';
import { GymSettings, Member, MembershipPlan, Payment, PaymentMethod } from '../types';
import { formatCurrency, formatShortDate, formatTime, todayISO } from '../lib/format';
import { ActionButton, FormInput } from './UI';
import { QRCodeSvg } from './QRCodeSvg';
import { exportReceiptPdf } from '../lib/export';
import { showNotice } from '../lib/alerts';

const METHODS: PaymentMethod[] = ['UPI', 'Cash', 'Card', 'Bank Transfer'];

export function QRPassModal({
  visible,
  member,
  gymName,
  onClose,
}: {
  visible: boolean;
  member: Member | null;
  gymName: string;
  onClose: () => void;
}) {
  if (!member) return null;
  const payload = `ARENA:${member.memberCode}`;

  const handleShare = async () => {
    await Share.share({
      message: `${gymName} Digital Member Pass\nName: ${member.fullName}\nMember ID: ${member.memberCode}\nPlan: ${member.planName}\nValid till: ${formatShortDate(member.planEndDate)}`,
    });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Digital QR Check-In Pass</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color={colors.textSecondary} />
            </Pressable>
          </View>
          <View style={styles.qrWrap}>
            <Text style={styles.qrGym}>{gymName}</Text>
            <View style={{ marginVertical: 16 }}>
              <QRCodeSvg value={payload} size={200} />
            </View>
            <Text style={styles.qrName}>{member.fullName}</Text>
            <Text style={styles.qrCode}>{member.memberCode}</Text>
            <Text style={styles.qrMeta}>
              {member.planName} • Valid till {formatShortDate(member.planEndDate)}
            </Text>
          </View>
          <View style={styles.rowGap}>
            <ActionButton label="Share Pass" icon="share-outline" variant="secondary" onPress={handleShare} style={{ flex: 1 }} />
            <ActionButton label="Done" onPress={onClose} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function ReceiptModal({
  visible,
  payment,
  member,
  settings,
  onClose,
}: {
  visible: boolean;
  payment: Payment | null;
  member: Member | null;
  settings: GymSettings;
  onClose: () => void;
}) {
  const [exportingPdf, setExportingPdf] = useState(false);

  if (!payment) return null;

  const handleExportPdf = async () => {
    setExportingPdf(true);
    const res = await exportReceiptPdf({ payment, member, settings });
    setExportingPdf(false);
    if (!res.ok) {
      showNotice('PDF Export Failed', res.error || 'Could not generate PDF receipt.');
    }
  };

  const handleShare = async () => {
    const text = [
      `${settings.gymName} — Payment Receipt`,
      `Receipt #: ${payment.receiptNo}`,
      `Date: ${formatShortDate(payment.paidAt)} ${formatTime(payment.paidAt)}`,
      `Member: ${member?.fullName || 'Member'} (${member?.memberCode || '-'})`,
      `Type: ${payment.paymentType.toUpperCase()}`,
      `Method: ${payment.paymentMethod}`,
      `Amount Paid: ${formatCurrency(payment.amount, settings.currencySymbol)}`,
      payment.discount > 0 ? `Discount: ${formatCurrency(payment.discount, settings.currencySymbol)}` : null,
      member && member.balanceDue > 0
        ? `Balance Remaining: ${formatCurrency(member.balanceDue, settings.currencySymbol)}`
        : 'Status: Paid in full',
      payment.notes ? `Notes: ${payment.notes}` : null,
      `\nThank you for training with ${settings.gymName}!`,
    ]
      .filter(Boolean)
      .join('\n');
    await Share.share({ message: text });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Payment Receipt</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color={colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.receiptBox}>
            <View style={styles.receiptTop}>
              <View style={styles.successCircle}>
                <Ionicons name="checkmark" size={28} color={colors.success} />
              </View>
              <Text style={styles.receiptAmount}>
                {formatCurrency(payment.amount, settings.currencySymbol)}
              </Text>
              <Text style={styles.receiptGym}>{settings.gymName}</Text>
              <Text style={styles.receiptNo}>{payment.receiptNo}</Text>
            </View>

            <View style={styles.divider} />

            <ReceiptRow label="Member" value={member ? `${member.fullName} (${member.memberCode})` : '—'} />
            <ReceiptRow label="Date & Time" value={`${formatShortDate(payment.paidAt)}, ${formatTime(payment.paidAt)}`} />
            <ReceiptRow label="Payment Type" value={payment.paymentType.replace('_', ' ').toUpperCase()} />
            <ReceiptRow label="Method" value={payment.paymentMethod} />
            {payment.discount > 0 ? (
              <ReceiptRow label="Discount" value={formatCurrency(payment.discount, settings.currencySymbol)} />
            ) : null}
            <ReceiptRow
              label="Balance Due"
              value={
                member && member.balanceDue > 0
                  ? formatCurrency(member.balanceDue, settings.currencySymbol)
                  : 'Nil'
              }
              highlight={Boolean(member && member.balanceDue > 0)}
            />
            {payment.notes ? <ReceiptRow label="Notes" value={payment.notes} /> : null}
          </View>

          <View style={{ gap: 8 }}>
            <ActionButton
              label={exportingPdf ? 'Generating PDF...' : 'Download / Share PDF Receipt'}
              icon="document-text-outline"
              disabled={exportingPdf}
              onPress={() => void handleExportPdf()}
            />
            <View style={styles.rowGap}>
              <ActionButton
                label="Share Text"
                icon="share-social-outline"
                variant="secondary"
                onPress={handleShare}
                style={{ flex: 1 }}
              />
              <ActionButton label="Close" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function ReceiptRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View style={styles.receiptRow}>
      <Text style={styles.receiptLabel}>{label}</Text>
      <Text style={[styles.receiptValue, highlight && { color: colors.warning }]}>{value}</Text>
    </View>
  );
}

export function CollectPaymentModal({
  visible,
  member,
  currencySymbol,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  member: Member | null;
  currencySymbol: string;
  onClose: () => void;
  onSubmit: (args: { amount: number; paymentMethod: PaymentMethod; notes: string }) => void;
}) {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('UPI');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (member) {
      setAmount(member.balanceDue > 0 ? String(member.balanceDue) : '');
      setMethod('UPI');
      setNotes('');
    }
  }, [member, visible]);

  if (!member) return null;

  const numAmount = Number(amount) || 0;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Collect Fee Payment</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color={colors.textSecondary} />
            </Pressable>
          </View>
          <Text style={styles.sheetSubtitle}>
            {member.fullName} • Pending balance:{' '}
            <Text style={{ color: colors.warning, fontWeight: '700' }}>
              {formatCurrency(member.balanceDue, currencySymbol)}
            </Text>
          </Text>

          <FormInput
            label={`Amount (${currencySymbol})`}
            value={amount}
            onChangeText={setAmount}
            keyboardType="numeric"
            placeholder="Enter amount"
          />

          <Text style={styles.fieldLabel}>Payment Method</Text>
          <View style={styles.methodRow}>
            {METHODS.map((m) => (
              <Pressable
                key={m}
                onPress={() => setMethod(m)}
                style={[styles.methodChip, method === m && styles.methodChipActive]}
              >
                <Text style={[styles.methodText, method === m && { color: colors.textInverse }]}>
                  {m}
                </Text>
              </Pressable>
            ))}
          </View>

          <FormInput
            label="Notes (optional)"
            value={notes}
            onChangeText={setNotes}
            placeholder="e.g. Cleared via PhonePe"
          />

          <ActionButton
            label={numAmount > 0 ? `Record ${formatCurrency(numAmount, currencySymbol)}` : 'Record Payment'}
            icon="checkmark-circle-outline"
            disabled={numAmount <= 0}
            onPress={() => onSubmit({ amount: numAmount, paymentMethod: method, notes })}
          />
        </View>
      </View>
    </Modal>
  );
}

export function RenewModal({
  visible,
  member,
  plans,
  currencySymbol,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  member: Member | null;
  plans: MembershipPlan[];
  currencySymbol: string;
  onClose: () => void;
  onSubmit: (args: {
    planId: string;
    startDate: string;
    discount: number;
    paidNow: number;
    paymentMethod: PaymentMethod;
    notes: string;
  }) => void;
}) {
  const activePlans = plans.filter((p) => p.isActive);
  const [selectedPlanId, setSelectedPlanId] = useState(activePlans[0]?.id || '');
  const [discount, setDiscount] = useState('0');
  const [paidNow, setPaidNow] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('UPI');
  const [notes, setNotes] = useState('');

  const selectedPlan = activePlans.find((p) => p.id === selectedPlanId) || activePlans[0];
  const discNum = Math.max(Number(discount) || 0, 0);
  const netPrice = Math.max((selectedPlan?.price || 0) - discNum, 0);

  useEffect(() => {
    if (visible && activePlans.length > 0) {
      const def = activePlans.find((p) => p.id === member?.planId) || activePlans[0];
      setSelectedPlanId(def.id);
      setDiscount('0');
      setPaidNow(String(def.price));
      setMethod('UPI');
      setNotes('');
    }
  }, [visible, member?.planId]);

  if (!member) return null;

  const paidNum = Math.max(Number(paidNow) || 0, 0);
  const startDate =
    member.planEndDate > todayISO() ? member.planEndDate : todayISO();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { maxHeight: '88%' }]}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Renew Membership</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color={colors.textSecondary} />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.sheetSubtitle}>
              Renewing for {member.fullName} starting {formatShortDate(startDate)}
            </Text>

            <Text style={styles.fieldLabel}>Choose Plan</Text>
            <View style={{ gap: 8, marginBottom: spacing.md }}>
              {activePlans.map((p) => {
                const active = p.id === selectedPlan?.id;
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => {
                      setSelectedPlanId(p.id);
                      setPaidNow(String(Math.max(p.price - discNum, 0)));
                    }}
                    style={[styles.planOption, active && styles.planOptionActive]}
                  >
                    <View>
                      <Text style={styles.planOptionName}>{p.name}</Text>
                      <Text style={styles.planOptionSub}>{p.durationDays} days</Text>
                    </View>
                    <Text style={[styles.planOptionPrice, active && { color: colors.accent }]}>
                      {formatCurrency(p.price, currencySymbol)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.rowGap}>
              <FormInput
                label={`Discount (${currencySymbol})`}
                value={discount}
                onChangeText={setDiscount}
                keyboardType="numeric"
                containerStyle={{ flex: 1 }}
              />
              <FormInput
                label={`Paid Now (${currencySymbol})`}
                value={paidNow}
                onChangeText={setPaidNow}
                keyboardType="numeric"
                containerStyle={{ flex: 1 }}
              />
            </View>

            <View style={styles.summaryStrip}>
              <Text style={styles.summaryLabel}>Net Plan Fee: {formatCurrency(netPrice, currencySymbol)}</Text>
              <Text style={[styles.summaryLabel, { color: netPrice - paidNum > 0 ? colors.warning : colors.success }]}>
                Balance: {formatCurrency(Math.max(netPrice - paidNum, 0), currencySymbol)}
              </Text>
            </View>

            <Text style={styles.fieldLabel}>Payment Method</Text>
            <View style={styles.methodRow}>
              {METHODS.map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setMethod(m)}
                  style={[styles.methodChip, method === m && styles.methodChipActive]}
                >
                  <Text style={[styles.methodText, method === m && { color: colors.textInverse }]}>
                    {m}
                  </Text>
                </Pressable>
              ))}
            </View>

            <FormInput
              label="Notes (optional)"
              value={notes}
              onChangeText={setNotes}
              placeholder="e.g. Loyalty discount applied"
            />

            <ActionButton
              label={`Confirm Renewal • ${formatCurrency(paidNum, currencySymbol)}`}
              icon="refresh-circle-outline"
              onPress={() =>
                selectedPlan &&
                onSubmit({
                  planId: selectedPlan.id,
                  startDate,
                  discount: discNum,
                  paidNow: paidNum,
                  paymentMethod: method,
                  notes,
                })
              }
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
    padding: spacing.md,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.xl,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  sheetTitle: {
    color: colors.text,
    fontSize: 19,
    fontWeight: '800',
  },
  sheetSubtitle: {
    color: colors.textSecondary,
    fontSize: 13,
    marginBottom: spacing.lg,
  },
  rowGap: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  qrWrap: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    marginBottom: spacing.md,
  },
  qrGym: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  qrName: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  qrCode: {
    color: colors.accent,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginTop: 2,
  },
  qrMeta: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 6,
  },
  receiptBox: {
    backgroundColor: colors.bgElevated,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  receiptTop: {
    alignItems: 'center',
    paddingBottom: spacing.md,
  },
  successCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  receiptAmount: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '800',
  },
  receiptGym: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  receiptNo: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 12,
  },
  receiptLabel: {
    color: colors.textMuted,
    fontSize: 13,
  },
  receiptValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  fieldLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  methodRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: spacing.md,
  },
  methodChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.md,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  methodChipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  methodText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  planOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  planOptionActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  planOptionName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  planOptionSub: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  planOptionPrice: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  summaryStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.bgElevated,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  summaryLabel: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
});
