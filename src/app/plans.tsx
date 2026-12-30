import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGym } from '../store/GymContext';
import { colors, radius, spacing } from '../theme';
import { MembershipPlan } from '../types';
import { formatCurrency } from '../lib/format';
import { confirmAction, showNotice } from '../lib/alerts';
import { ActionButton, Card, FormInput, Pill } from '../components/UI';

const ACCENTS = ['#B8F21D', '#38BDF8', '#22C55E', '#F59E0B', '#A78BFA', '#FB7185'];

export default function PlansScreen() {
  const { plans, settings, isAdmin, saveMembershipPlan, deleteMembershipPlan, togglePlanActive } = useGym();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MembershipPlan | null>(null);

  const [name, setName] = useState('');
  const [durationDays, setDurationDays] = useState('30');
  const [price, setPrice] = useState('1500');
  const [admissionFee, setAdmissionFee] = useState('0');
  const [description, setDescription] = useState('');
  const [featuresText, setFeaturesText] = useState('');
  const [accentColor, setAccentColor] = useState(ACCENTS[0]);

  const openNew = () => {
    setEditing(null);
    setName('');
    setDurationDays('30');
    setPrice('1500');
    setAdmissionFee('0');
    setDescription('');
    setFeaturesText('Gym floor access, Cardio zone, Locker room');
    setAccentColor(ACCENTS[0]);
    setModalOpen(true);
  };

  const openEdit = (p: MembershipPlan) => {
    setEditing(p);
    setName(p.name);
    setDurationDays(String(p.durationDays));
    setPrice(String(p.price));
    setAdmissionFee(String(p.admissionFee));
    setDescription(p.description);
    setFeaturesText(p.features.join(', '));
    setAccentColor(p.accentColor);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      showNotice('Plan Name Required', 'Please enter a name for the membership plan.');
      return;
    }
    await saveMembershipPlan({
      id: editing?.id,
      name: name.trim(),
      durationDays: Math.max(Number(durationDays) || 30, 1),
      price: Math.max(Number(price) || 0, 0),
      admissionFee: Math.max(Number(admissionFee) || 0, 0),
      description: description.trim(),
      features: featuresText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      isActive: editing ? editing.isActive : true,
      accentColor,
    });
    setModalOpen(false);
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <ActionButton label="Create New Plan" icon="add-circle-outline" onPress={openNew} style={{ marginBottom: spacing.lg }} />

        <View style={{ gap: 12 }}>
          {plans.map((p) => (
            <Card key={p.id} style={[styles.planCard, { borderLeftColor: p.accentColor, borderLeftWidth: 4 }]}>
              <View style={styles.planTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.planName}>{p.name}</Text>
                  <Text style={styles.planDur}>{p.durationDays} days validity</Text>
                </View>
                <Text style={[styles.planPrice, { color: p.accentColor }]}>
                  {formatCurrency(p.price, settings.currencySymbol)}
                </Text>
              </View>
              {p.description ? <Text style={styles.planDesc}>{p.description}</Text> : null}
              <Text style={styles.admFee}>
                Admission fee: {p.admissionFee > 0 ? formatCurrency(p.admissionFee, settings.currencySymbol) : 'Waived'}
              </Text>
              <View style={styles.featureWrap}>
                {p.features.map((f, i) => (
                  <Pill key={`${p.id}-${i}`} label={f} color={colors.textSecondary} bg={colors.bgElevated} />
                ))}
              </View>
              <View style={styles.planFooter}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Switch
                    value={p.isActive}
                    onValueChange={() => void togglePlanActive(p.id)}
                    trackColor={{ false: colors.surfaceAlt, true: colors.accentDark }}
                    thumbColor={p.isActive ? colors.accent : colors.textMuted}
                  />
                  <Text style={styles.activeText}>{p.isActive ? 'Active' : 'Hidden'}</Text>
                </View>
                <ActionButton label="Edit" icon="create-outline" compact variant="secondary" onPress={() => openEdit(p)} />
              </View>
            </Card>
          ))}
        </View>
      </ScrollView>

      <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{editing ? 'Edit Plan' : 'New Membership Plan'}</Text>
              <Pressable onPress={() => setModalOpen(false)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <FormInput label="Plan Name *" value={name} onChangeText={setName} placeholder="e.g. Quarterly Pro" />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <FormInput label="Duration (days)" value={durationDays} onChangeText={setDurationDays} keyboardType="numeric" containerStyle={{ flex: 1 }} />
                <FormInput label={`Price (${settings.currencySymbol})`} value={price} onChangeText={setPrice} keyboardType="numeric" containerStyle={{ flex: 1 }} />
              </View>
              <FormInput label={`Admission Fee (${settings.currencySymbol})`} value={admissionFee} onChangeText={setAdmissionFee} keyboardType="numeric" />
              <FormInput label="Description" value={description} onChangeText={setDescription} placeholder="Short summary" />
              <FormInput label="Features (comma-separated)" value={featuresText} onChangeText={setFeaturesText} placeholder="Cardio, Locker, Steam..." />

              <Text style={styles.colorLabel}>Accent Color</Text>
              <View style={styles.colorRow}>
                {ACCENTS.map((c) => (
                  <Pressable
                    key={c}
                    onPress={() => setAccentColor(c)}
                    style={[styles.swatch, { backgroundColor: c }, accentColor === c && styles.swatchActive]}
                  />
                ))}
              </View>

              <ActionButton label={editing ? 'Update Plan' : 'Save Plan'} onPress={() => void handleSave()} />
              {editing && isAdmin ? (
                <ActionButton
                  label="Delete Plan"
                  icon="trash-outline"
                  variant="danger"
                  style={{ marginTop: spacing.sm }}
                  onPress={() => {
                    confirmAction({
                      title: 'Delete Plan',
                      message: `Delete "${editing.name}"? Existing members keep their plan name and dates.`,
                      confirmLabel: 'Delete',
                      destructive: true,
                      onConfirm: async () => {
                        await deleteMembershipPlan(editing.id);
                        setModalOpen(false);
                      },
                    });
                  }}
                />
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 40 },
  planCard: { gap: 8 },
  planTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  planName: { color: colors.text, fontSize: 17, fontWeight: '800' },
  planDur: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  planPrice: { fontSize: 22, fontWeight: '900' },
  planDesc: { color: colors.textSecondary, fontSize: 13 },
  admFee: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  featureWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  planFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
    marginTop: 4,
  },
  activeText: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'flex-end', padding: spacing.md },
  sheet: {
    backgroundColor: colors.surface,
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.xl,
    maxHeight: '88%',
  },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  sheetTitle: { color: colors.text, fontSize: 19, fontWeight: '800' },
  colorLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: '600', marginBottom: 8 },
  colorRow: { flexDirection: 'row', gap: 10, marginBottom: spacing.lg },
  swatch: { width: 32, height: 32, borderRadius: 16 },
  swatchActive: { borderWidth: 3, borderColor: colors.text },
});
