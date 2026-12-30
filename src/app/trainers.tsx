import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGym } from '../store/GymContext';
import { colors, radius, spacing } from '../theme';
import { DietPlan, PlanLevel, Trainer, WorkoutPlan } from '../types';
import { confirmAction, showNotice } from '../lib/alerts';
import { ActionButton, Avatar, Card, FormInput, Pill } from '../components/UI';

type TabKey = 'trainers' | 'workouts' | 'diets';
const LEVELS: PlanLevel[] = ['Beginner', 'Intermediate', 'Advanced'];

export default function TrainersScreen() {
  const {
    trainers,
    workoutPlans,
    dietPlans,
    members,
    isAdmin,
    saveTrainer,
    deleteTrainer,
    saveWorkoutPlan,
    deleteWorkoutPlan,
    saveDietPlan,
    deleteDietPlan,
  } = useGym();

  const [tab, setTab] = useState<TabKey>('trainers');
  const [modalMode, setModalMode] = useState<TabKey | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Trainer form
  const [tName, setTName] = useState('');
  const [tPhone, setTPhone] = useState('');
  const [tSpec, setTSpec] = useState('');
  const [tCert, setTCert] = useState('');
  const [tExp, setTExp] = useState('3');
  const [tShift, setTShift] = useState('Morning (6 AM - 2 PM)');

  // Workout form
  const [wTitle, setWTitle] = useState('');
  const [wGoal, setWGoal] = useState('Fat Loss');
  const [wLevel, setWLevel] = useState<PlanLevel>('Intermediate');
  const [wDays, setWDays] = useState('5');
  const [wSched, setWSched] = useState('');
  const [wNotes, setWNotes] = useState('');

  // Diet form
  const [dTitle, setDTitle] = useState('');
  const [dGoal, setDGoal] = useState('Fat Loss');
  const [dCals, setDCals] = useState('2000');
  const [dProt, setDProt] = useState('130');
  const [dMeals, setDMeals] = useState('');
  const [dNotes, setDNotes] = useState('');

  const openNew = (mode: TabKey) => {
    setEditingId(null);
    if (mode === 'trainers') {
      setTName(''); setTPhone(''); setTSpec(''); setTCert(''); setTExp('3'); setTShift('Morning (6 AM - 2 PM)');
    } else if (mode === 'workouts') {
      setWTitle(''); setWGoal('Fat Loss'); setWLevel('Intermediate'); setWDays('5'); setWSched(''); setWNotes('');
    } else {
      setDTitle(''); setDGoal('Fat Loss'); setDCals('2000'); setDProt('130'); setDMeals(''); setDNotes('');
    }
    setModalMode(mode);
  };

  const openEditTrainer = (t: Trainer) => {
    setEditingId(t.id);
    setTName(t.fullName);
    setTPhone(t.phone);
    setTSpec(t.specialty);
    setTCert(t.certification);
    setTExp(String(t.experienceYears));
    setTShift(t.shift);
    setModalMode('trainers');
  };

  const openEditWorkout = (w: WorkoutPlan) => {
    setEditingId(w.id);
    setWTitle(w.title);
    setWGoal(w.goal);
    setWLevel(w.level);
    setWDays(String(w.daysPerWeek));
    setWSched(w.schedule);
    setWNotes(w.notes);
    setModalMode('workouts');
  };

  const openEditDiet = (d: DietPlan) => {
    setEditingId(d.id);
    setDTitle(d.title);
    setDGoal(d.goal);
    setDCals(String(d.targetCalories));
    setDProt(String(d.proteinGrams));
    setDMeals(d.mealsSummary);
    setDNotes(d.notes);
    setModalMode('diets');
  };

  const handleSaveTrainer = async () => {
    if (!tName.trim() || !tPhone.trim()) {
      showNotice('Missing Details', 'Trainer name and phone number are required.');
      return;
    }
    await saveTrainer({
      id: editingId || undefined,
      fullName: tName.trim(),
      phone: tPhone.trim(),
      specialty: tSpec.trim() || 'General Fitness',
      certification: tCert.trim(),
      experienceYears: Math.max(Number(tExp) || 1, 1),
      shift: tShift.trim() || 'Full Day',
      isActive: true,
    });
    setEditingId(null);
    setTName(''); setTPhone(''); setTSpec(''); setTCert('');
    setModalMode(null);
  };

  const handleSaveWorkout = async () => {
    if (!wTitle.trim() || !wSched.trim()) {
      showNotice('Missing Details', 'Title and weekly schedule are required.');
      return;
    }
    await saveWorkoutPlan({
      id: editingId || undefined,
      title: wTitle.trim(),
      goal: wGoal.trim() || 'Fitness',
      level: wLevel,
      daysPerWeek: Math.min(Math.max(Number(wDays) || 4, 1), 7),
      schedule: wSched.trim(),
      notes: wNotes.trim(),
    });
    setEditingId(null);
    setWTitle(''); setWSched(''); setWNotes('');
    setModalMode(null);
  };

  const handleSaveDiet = async () => {
    if (!dTitle.trim() || !dMeals.trim()) {
      showNotice('Missing Details', 'Title and meal summary are required.');
      return;
    }
    await saveDietPlan({
      id: editingId || undefined,
      title: dTitle.trim(),
      goal: dGoal.trim() || 'Fitness',
      targetCalories: Math.max(Number(dCals) || 2000, 1000),
      proteinGrams: Math.max(Number(dProt) || 100, 30),
      mealsSummary: dMeals.trim(),
      notes: dNotes.trim(),
    });
    setEditingId(null);
    setDTitle(''); setDMeals(''); setDNotes('');
    setModalMode(null);
  };

  return (
    <View style={styles.container}>
      <View style={styles.segment}>
        <Pressable onPress={() => setTab('trainers')} style={[styles.segBtn, tab === 'trainers' && styles.segActive]}>
          <Text style={[styles.segText, tab === 'trainers' && { color: colors.textInverse }]}>
            Trainers ({trainers.length})
          </Text>
        </Pressable>
        <Pressable onPress={() => setTab('workouts')} style={[styles.segBtn, tab === 'workouts' && styles.segActive]}>
          <Text style={[styles.segText, tab === 'workouts' && { color: colors.textInverse }]}>
            Workouts ({workoutPlans.length})
          </Text>
        </Pressable>
        <Pressable onPress={() => setTab('diets')} style={[styles.segBtn, tab === 'diets' && styles.segActive]}>
          <Text style={[styles.segText, tab === 'diets' && { color: colors.textInverse }]}>
            Diets ({dietPlans.length})
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <ActionButton
          label={
            tab === 'trainers'
              ? 'Add Trainer'
              : tab === 'workouts'
              ? 'New Workout Plan'
              : 'New Diet Plan'
          }
          icon="add-circle-outline"
          onPress={() => openNew(tab)}
          style={{ marginBottom: spacing.lg }}
        />

        {tab === 'trainers' && (
          <View style={{ gap: 12 }}>
            {trainers.map((t) => {
              const assignedCount = members.filter((m) => m.trainerId === t.id).length;
              return (
                <Card key={t.id} style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <Avatar name={t.fullName} size={50} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{t.fullName}</Text>
                      <Text style={styles.cardSub}>{t.specialty}</Text>
                      <Text style={styles.cardMeta}>{t.shift}</Text>
                    </View>
                    <Pill label={`${assignedCount} members`} color={colors.accent} />
                  </View>
                  <View style={styles.metaBar}>
                    <Text style={styles.metaChip}>📞 {t.phone}</Text>
                    <Text style={styles.metaChip}>🏅 {t.certification || 'Certified'} • {t.experienceYears}y</Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <ActionButton label="Edit" icon="create-outline" compact variant="secondary" onPress={() => openEditTrainer(t)} style={{ flex: 1 }} />
                    {isAdmin ? (
                      <ActionButton
                        label="Delete"
                        icon="trash-outline"
                        compact
                        variant="danger"
                        onPress={() =>
                          confirmAction({
                            title: 'Delete Trainer',
                            message: `Remove ${t.fullName}? Assigned members will be unassigned.`,
                            confirmLabel: 'Delete',
                            destructive: true,
                            onConfirm: () => deleteTrainer(t.id),
                          })
                        }
                      />
                    ) : null}
                  </View>
                </Card>
              );
            })}
          </View>
        )}

        {tab === 'workouts' && (
          <View style={{ gap: 12 }}>
            {workoutPlans.map((w) => {
              const usedBy = members.filter((m) => m.workoutPlanId === w.id).length;
              return (
                <Card key={w.id} style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={styles.cardTitle}>{w.title}</Text>
                    <Pill label={`${w.daysPerWeek}d/wk`} color={colors.info} />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <Pill label={w.goal} color={colors.accent} />
                    <Pill label={w.level} color={colors.purple} />
                    <Pill label={`${usedBy} assigned`} color={colors.textSecondary} bg={colors.bgElevated} />
                  </View>
                  <View style={styles.detailBox}>
                    <Text style={styles.detailText}>{w.schedule}</Text>
                  </View>
                  {w.notes ? <Text style={styles.cardMeta}>Note: {w.notes}</Text> : null}
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                    <ActionButton label="Edit" icon="create-outline" compact variant="secondary" onPress={() => openEditWorkout(w)} style={{ flex: 1 }} />
                    {isAdmin ? (
                      <ActionButton
                        label="Delete"
                        icon="trash-outline"
                        compact
                        variant="danger"
                        onPress={() =>
                          confirmAction({
                            title: 'Delete Workout Plan',
                            message: `Delete "${w.title}"?`,
                            confirmLabel: 'Delete',
                            destructive: true,
                            onConfirm: () => deleteWorkoutPlan(w.id),
                          })
                        }
                      />
                    ) : null}
                  </View>
                </Card>
              );
            })}
          </View>
        )}

        {tab === 'diets' && (
          <View style={{ gap: 12 }}>
            {dietPlans.map((d) => {
              const usedBy = members.filter((m) => m.dietPlanId === d.id).length;
              return (
                <Card key={d.id} style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={styles.cardTitle}>{d.title}</Text>
                    <Pill label={`${d.targetCalories} kcal`} color={colors.warning} />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <Pill label={`${d.proteinGrams}g protein`} color={colors.success} />
                    <Pill label={d.goal} color={colors.accent} />
                    <Pill label={`${usedBy} assigned`} color={colors.textSecondary} bg={colors.bgElevated} />
                  </View>
                  <View style={styles.detailBox}>
                    <Text style={styles.detailText}>{d.mealsSummary}</Text>
                  </View>
                  {d.notes ? <Text style={styles.cardMeta}>Note: {d.notes}</Text> : null}
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                    <ActionButton label="Edit" icon="create-outline" compact variant="secondary" onPress={() => openEditDiet(d)} style={{ flex: 1 }} />
                    {isAdmin ? (
                      <ActionButton
                        label="Delete"
                        icon="trash-outline"
                        compact
                        variant="danger"
                        onPress={() =>
                          confirmAction({
                            title: 'Delete Diet Plan',
                            message: `Delete "${d.title}"?`,
                            confirmLabel: 'Delete',
                            destructive: true,
                            onConfirm: () => deleteDietPlan(d.id),
                          })
                        }
                      />
                    ) : null}
                  </View>
                </Card>
              );
            })}
          </View>
        )}
      </ScrollView>

      <Modal visible={Boolean(modalMode)} transparent animationType="slide" onRequestClose={() => setModalMode(null)}>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                {modalMode === 'trainers'
                  ? editingId
                    ? 'Edit Trainer'
                    : 'Add Trainer'
                  : modalMode === 'workouts'
                  ? editingId
                    ? 'Edit Workout Plan'
                    : 'Create Workout Plan'
                  : editingId
                  ? 'Edit Diet Plan'
                  : 'Create Diet Plan'}
              </Text>
              <Pressable onPress={() => setModalMode(null)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {modalMode === 'trainers' && (
                <>
                  <FormInput label="Full Name *" value={tName} onChangeText={setTName} placeholder="e.g. Suresh Verma" />
                  <FormInput label="Phone Number *" value={tPhone} onChangeText={setTPhone} placeholder="+91..." keyboardType="phone-pad" />
                  <FormInput label="Specialty" value={tSpec} onChangeText={setTSpec} placeholder="Strength / CrossFit / Fat Loss" />
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <FormInput label="Certification" value={tCert} onChangeText={setTCert} placeholder="ACE / NASM" containerStyle={{ flex: 1 }} />
                    <FormInput label="Experience (yrs)" value={tExp} onChangeText={setTExp} keyboardType="numeric" containerStyle={{ flex: 1 }} />
                  </View>
                  <FormInput label="Shift Timings" value={tShift} onChangeText={setTShift} placeholder="Morning (6 AM - 2 PM)" />
                  <ActionButton label="Save Trainer" onPress={() => void handleSaveTrainer()} />
                </>
              )}

              {modalMode === 'workouts' && (
                <>
                  <FormInput label="Plan Title *" value={wTitle} onChangeText={setWTitle} placeholder="e.g. Upper Lower 4-Day" />
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <FormInput label="Goal" value={wGoal} onChangeText={setWGoal} containerStyle={{ flex: 1 }} />
                    <FormInput label="Days / Week" value={wDays} onChangeText={setWDays} keyboardType="numeric" containerStyle={{ flex: 1 }} />
                  </View>
                  <Text style={styles.fieldLabel}>Difficulty Level</Text>
                  <View style={styles.levelRow}>
                    {LEVELS.map((lv) => (
                      <Pressable key={lv} onPress={() => setWLevel(lv)} style={[styles.levelChip, wLevel === lv && styles.levelActive]}>
                        <Text style={[styles.levelText, wLevel === lv && { color: colors.textInverse }]}>{lv}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <FormInput label="Weekly Schedule *" value={wSched} onChangeText={setWSched} placeholder="Mon: Push&#10;Tue: Pull..." multiline />
                  <FormInput label="Coach Notes" value={wNotes} onChangeText={setWNotes} placeholder="Rest times, progression rules..." />
                  <ActionButton label="Save Workout Plan" onPress={() => void handleSaveWorkout()} />
                </>
              )}

              {modalMode === 'diets' && (
                <>
                  <FormInput label="Diet Title *" value={dTitle} onChangeText={setDTitle} placeholder="e.g. Lean Veg Cut" />
                  <FormInput label="Goal" value={dGoal} onChangeText={setDGoal} />
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <FormInput label="Target Calories" value={dCals} onChangeText={setDCals} keyboardType="numeric" containerStyle={{ flex: 1 }} />
                    <FormInput label="Protein (g)" value={dProt} onChangeText={setDProt} keyboardType="numeric" containerStyle={{ flex: 1 }} />
                  </View>
                  <FormInput label="Meals Summary *" value={dMeals} onChangeText={setDMeals} placeholder="Breakfast: ...&#10;Lunch: ...&#10;Dinner: ..." multiline />
                  <FormInput label="Notes" value={dNotes} onChangeText={setDNotes} placeholder="Hydration, supplements..." />
                  <ActionButton label="Save Diet Plan" onPress={() => void handleSaveDiet()} />
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 4,
    margin: spacing.lg,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segBtn: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: radius.sm + 2 },
  segActive: { backgroundColor: colors.accent },
  segText: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
  scroll: { padding: spacing.lg, paddingBottom: 40 },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  cardSub: { color: colors.accent, fontSize: 12, fontWeight: '700', marginTop: 2 },
  cardMeta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  metaBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
    flexWrap: 'wrap',
    gap: 8,
  },
  metaChip: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  detailBox: {
    backgroundColor: colors.bgElevated,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: 4,
  },
  detailText: { color: colors.textSecondary, fontSize: 13, lineHeight: 20 },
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
  fieldLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: '600', marginBottom: 8 },
  levelRow: { flexDirection: 'row', gap: 8, marginBottom: spacing.md },
  levelChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  levelActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  levelText: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
});
