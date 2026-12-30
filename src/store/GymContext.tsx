import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User } from '@supabase/supabase-js';
import {
  AdmissionInput,
  AttendanceRecord,
  CheckInMethod,
  DietPlan,
  GymSettings,
  Member,
  MemberStatus,
  MembershipPlan,
  Payment,
  PaymentMethod,
  PaymentType,
  ReminderChannel,
  ReminderLog,
  StaffSession,
  Trainer,
  WorkoutPlan,
} from '../types';
import {
  seedAttendance,
  seedDietPlans,
  seedMembers,
  seedPayments,
  seedPlans,
  seedReminders,
  seedSettings,
  seedTrainers,
  seedWorkoutPlans,
} from '../lib/seedData';
import {
  addDaysISO,
  deriveMemberStatus,
  generateMemberCode,
  generateReceiptNo,
  makeId,
  todayISO,
} from '../lib/format';
import { isSupabaseConfigured, supabase, uploadMemberAsset } from '../lib/supabase';

const STORAGE_KEY = '@arena_state_v1';
const SESSION_KEY = '@arena_session_v1';

interface GymStateSnapshot {
  settings: GymSettings;
  plans: MembershipPlan[];
  trainers: Trainer[];
  workoutPlans: WorkoutPlan[];
  dietPlans: DietPlan[];
  members: Member[];
  payments: Payment[];
  attendance: AttendanceRecord[];
  reminders: ReminderLog[];
}

interface GymStats {
  totalMembers: number;
  activeMembers: number;
  expiringSoonCount: number;
  expiredCount: number;
  frozenCount: number;
  pendingDuesTotal: number;
  membersWithDuesCount: number;
  todayCheckIns: number;
  currentlyInside: number;
  monthRevenue: number;
  totalRevenue: number;
}

interface GymContextValue extends GymStateSnapshot {
  session: StaffSession | null;
  isReady: boolean;
  isSyncing: boolean;
  syncError: string | null;
  clearSyncError: () => void;
  isSupabaseReady: boolean;
  isAdmin: boolean;
  stats: GymStats;
  // Auth
  signInWithSupabase: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  resetPassword: (email: string) => Promise<{ ok: boolean; error?: string }>;
  continueInDemoMode: () => Promise<void>;
  signOut: () => Promise<void>;
  // Members & Admissions
  admitMember: (input: AdmissionInput) => Promise<{ member: Member; payment: Payment | null }>;
  updateMember: (memberId: string, patch: Partial<Member>) => Promise<void>;
  deleteMember: (memberId: string) => Promise<void>;
  setMemberStatus: (memberId: string, status: MemberStatus) => Promise<void>;
  renewMembership: (args: {
    memberId: string;
    planId: string;
    startDate: string;
    discount: number;
    paidNow: number;
    paymentMethod: PaymentMethod;
    dueDate?: string | null;
    notes?: string;
  }) => Promise<Payment | null>;
  // Payments
  collectPayment: (args: {
    memberId: string;
    amount: number;
    paymentMethod: PaymentMethod;
    paymentType?: PaymentType;
    notes?: string;
  }) => Promise<Payment>;
  // Attendance
  checkInMember: (memberId: string, method?: CheckInMethod, notes?: string) => Promise<{
    ok: boolean;
    message: string;
    record?: AttendanceRecord;
    member?: Member;
  }>;
  checkInByCode: (code: string) => Promise<{
    ok: boolean;
    message: string;
    record?: AttendanceRecord;
    member?: Member;
  }>;
  checkOutAttendance: (attendanceId: string) => Promise<void>;
  // Plans
  saveMembershipPlan: (plan: Omit<MembershipPlan, 'id'> & { id?: string }) => Promise<void>;
  deleteMembershipPlan: (planId: string) => Promise<void>;
  togglePlanActive: (planId: string) => Promise<void>;
  // Trainers, Workout & Diet Plans
  saveTrainer: (trainer: Omit<Trainer, 'id'> & { id?: string }) => Promise<void>;
  deleteTrainer: (trainerId: string) => Promise<void>;
  saveWorkoutPlan: (plan: Omit<WorkoutPlan, 'id'> & { id?: string }) => Promise<void>;
  deleteWorkoutPlan: (planId: string) => Promise<void>;
  saveDietPlan: (plan: Omit<DietPlan, 'id'> & { id?: string }) => Promise<void>;
  deleteDietPlan: (planId: string) => Promise<void>;
  assignCoaching: (args: {
    memberId: string;
    trainerId?: string | null;
    workoutPlanId?: string | null;
    dietPlanId?: string | null;
  }) => Promise<void>;
  // Reminders & Settings
  logReminder: (args: {
    memberId: string;
    channel: ReminderChannel;
    reason: string;
    message: string;
  }) => Promise<void>;
  updateSettings: (patch: Partial<GymSettings>) => Promise<void>;
  resetDemoData: () => Promise<void>;
  refreshFromCloud: () => Promise<void>;
}

const initialState: GymStateSnapshot = {
  settings: seedSettings,
  plans: seedPlans,
  trainers: seedTrainers,
  workoutPlans: seedWorkoutPlans,
  dietPlans: seedDietPlans,
  members: seedMembers,
  payments: seedPayments,
  attendance: seedAttendance,
  reminders: seedReminders,
};

const GymContext = createContext<GymContextValue | undefined>(undefined);

export function GymProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GymStateSnapshot>(initialState);
  const [session, setSession] = useState<StaffSession | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const clearSyncError = useCallback(() => setSyncError(null), []);
  const sessionModeRef = useRef<'demo' | 'supabase' | null>(null);

  useEffect(() => {
    sessionModeRef.current = session?.mode ?? null;
  }, [session?.mode]);

  const persistLocal = useCallback(async (next: GymStateSnapshot) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (err) {
      console.warn('Failed to persist local gym state:', err);
    }
  }, []);

  const updateState = useCallback(
    (updater: (prev: GymStateSnapshot) => GymStateSnapshot) => {
      setState((prev) => {
        const next = updater(prev);
        void persistLocal(next);
        return next;
      });
    },
    [persistLocal]
  );

  const refreshFromCloud = useCallback(async () => {
    if (!supabase) return;
    setIsSyncing(true);
    try {
      const [
        settingsRes,
        plansRes,
        trainersRes,
        workoutsRes,
        dietsRes,
        membersRes,
        paymentsRes,
        attendanceRes,
        remindersRes,
      ] = await Promise.all([
        supabase.from('gym_settings').select('*').limit(1).maybeSingle(),
        supabase.from('membership_plans').select('*').order('duration_days'),
        supabase.from('trainers').select('*').order('full_name'),
        supabase.from('workout_plans').select('*').order('created_at', { ascending: false }),
        supabase.from('diet_plans').select('*').order('created_at', { ascending: false }),
        supabase.from('members').select('*').order('created_at', { ascending: false }),
        supabase.from('payments').select('*').order('paid_at', { ascending: false }),
        supabase.from('attendance').select('*').order('check_in_at', { ascending: false }).limit(200),
        supabase.from('reminder_logs').select('*').order('sent_at', { ascending: false }).limit(100),
      ]);

      const firstError = [
        settingsRes.error,
        plansRes.error,
        trainersRes.error,
        workoutsRes.error,
        dietsRes.error,
        membersRes.error,
        paymentsRes.error,
        attendanceRes.error,
        remindersRes.error,
      ].find(Boolean);
      if (firstError) {
        setSyncError(`Cloud sync issue: ${firstError.message}`);
      } else {
        setSyncError(null);
      }

      updateState((prev) => ({
        settings: settingsRes.data
          ? {
              id: settingsRes.data.id,
              gymName: settingsRes.data.gym_name,
              tagline: settingsRes.data.tagline || '',
              address: settingsRes.data.address || '',
              phone: settingsRes.data.phone || '',
              email: settingsRes.data.email || '',
              currencySymbol: settingsRes.data.currency_symbol || '₹',
              gstNumber: settingsRes.data.gst_number || '',
              reminderDaysBefore: settingsRes.data.reminder_days_before ?? 7,
            }
          : prev.settings,
        plans: plansRes.data?.length
          ? plansRes.data.map((p: any) => ({
              id: p.id,
              name: p.name,
              durationDays: p.duration_days,
              price: Number(p.price),
              admissionFee: Number(p.admission_fee || 0),
              description: p.description || '',
              features: p.features || [],
              isActive: p.is_active,
              accentColor: p.accent_color || '#B8F21D',
            }))
          : prev.plans,
        trainers: trainersRes.data?.length
          ? trainersRes.data.map((t: any) => ({
              id: t.id,
              fullName: t.full_name,
              phone: t.phone,
              email: t.email || '',
              specialty: t.specialty,
              certification: t.certification || '',
              experienceYears: t.experience_years || 1,
              shift: t.shift || '',
              isActive: t.is_active,
            }))
          : prev.trainers,
        workoutPlans: workoutsRes.data
          ? workoutsRes.data.map((w: any) => ({
              id: w.id,
              title: w.title,
              goal: w.goal,
              level: w.level,
              daysPerWeek: w.days_per_week,
              schedule: w.schedule,
              notes: w.notes || '',
              createdByTrainerId: w.created_by,
            }))
          : prev.workoutPlans,
        dietPlans: dietsRes.data
          ? dietsRes.data.map((d: any) => ({
              id: d.id,
              title: d.title,
              goal: d.goal,
              targetCalories: d.target_calories,
              proteinGrams: d.protein_grams,
              mealsSummary: d.meals_summary,
              notes: d.notes || '',
              createdByTrainerId: d.created_by,
            }))
          : prev.dietPlans,
        members: membersRes.data
          ? membersRes.data.map((m: any) => ({
              id: m.id,
              memberCode: m.member_code,
              fullName: m.full_name,
              phone: m.phone,
              email: m.email || '',
              gender: m.gender,
              dateOfBirth: m.date_of_birth,
              address: m.address || '',
              photoUrl: m.photo_url,
              idProofType: m.id_proof_type || 'Aadhaar',
              idProofNumber: m.id_proof_number || '',
              idProofUrl: m.id_proof_url,
              emergencyContactName: m.emergency_contact_name || '',
              emergencyContactPhone: m.emergency_contact_phone || '',
              medicalNotes: m.medical_notes || '',
              goal: m.goal || 'Fitness',
              status: m.status,
              joinedDate: m.joined_date,
              planId: m.plan_id,
              planName: m.plan_name,
              planStartDate: m.plan_start_date,
              planEndDate: m.plan_end_date,
              totalFee: Number(m.total_fee || 0),
              amountPaid: Number(m.amount_paid || 0),
              balanceDue: Number(m.balance_due ?? Math.max(Number(m.total_fee || 0) - Number(m.amount_paid || 0), 0)),
              dueDate: m.due_date,
              trainerId: m.trainer_id,
              workoutPlanId: m.workout_plan_id,
              dietPlanId: m.diet_plan_id,
              lastRemindedAt: m.last_reminded_at,
              createdAt: m.created_at,
            }))
          : prev.members,
        payments: paymentsRes.data
          ? paymentsRes.data.map((p: any) => ({
              id: p.id,
              receiptNo: p.receipt_no,
              memberId: p.member_id,
              planId: p.plan_id,
              paymentType: p.payment_type,
              amount: Number(p.amount),
              discount: Number(p.discount || 0),
              paymentMethod: p.payment_method,
              paidAt: p.paid_at,
              notes: p.notes || '',
            }))
          : prev.payments,
        attendance: attendanceRes.data
          ? attendanceRes.data.map((a: any) => ({
              id: a.id,
              memberId: a.member_id,
              checkInAt: a.check_in_at,
              checkOutAt: a.check_out_at,
              method: a.method,
              attendanceDate: a.attendance_date,
              notes: a.notes || '',
            }))
          : prev.attendance,
        reminders: remindersRes.data
          ? remindersRes.data.map((r: any) => ({
              id: r.id,
              memberId: r.member_id,
              channel: r.channel,
              reason: r.reason,
              message: r.message || '',
              sentAt: r.sent_at,
            }))
          : prev.reminders,
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Supabase right now.';
      console.warn('Supabase sync failed, using cached state:', msg);
      setSyncError(`Cloud sync failed: ${msg}`);
    } finally {
      setIsSyncing(false);
    }
  }, [updateState]);

  const buildSupabaseSession = useCallback(async (user: User, fallbackEmail = ''): Promise<StaffSession> => {
    const email = user.email || fallbackEmail;
    // Never trust user_metadata for authorization roles; prefer public.profiles or app_metadata.
    let profileName: string | null = null;
    let profileRole: string | null = null;
    if (supabase) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name, role')
        .eq('id', user.id)
        .maybeSingle();
      if (profile) {
        profileName = profile.full_name || null;
        profileRole = profile.role || null;
      }
    }
    const appRole = typeof user.app_metadata?.role === 'string' ? user.app_metadata.role : null;
    const metaName =
      typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : null;

    return {
      mode: 'supabase',
      userId: user.id,
      email,
      fullName: profileName || metaName || email.split('@')[0] || 'Staff',
      role: profileRole || appRole || 'staff',
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      try {
        const [savedState, savedSession] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY),
          AsyncStorage.getItem(SESSION_KEY),
        ]);
        if (mounted && savedState) {
          const parsed = JSON.parse(savedState) as Partial<GymStateSnapshot>;
          setState((prev) => ({
            ...prev,
            ...parsed,
            settings: { ...prev.settings, ...(parsed.settings || {}) },
          }));
        }

        const parsedSession = savedSession ? (JSON.parse(savedSession) as StaffSession) : null;

        if (supabase) {
          const { data } = await supabase.auth.getSession();
          if (data.session?.user && mounted) {
            const nextSession = await buildSupabaseSession(data.session.user);
            if (!mounted) return;
            sessionModeRef.current = 'supabase';
            setSession(nextSession);
            await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
            void refreshFromCloud();
            return;
          }
          if (parsedSession?.mode === 'supabase') {
            if (mounted) {
              sessionModeRef.current = null;
              setSession(null);
            }
            await AsyncStorage.removeItem(SESSION_KEY);
            return;
          }
        }

        if (mounted && parsedSession?.mode === 'demo') {
          sessionModeRef.current = 'demo';
          setSession(parsedSession);
        }
      } catch (err) {
        console.warn('Bootstrap error:', err);
      } finally {
        if (mounted) setIsReady(true);
      }
    }
    void bootstrap();
    return () => {
      mounted = false;
    };
  }, [buildSupabaseSession, refreshFromCloud]);

  useEffect(() => {
    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextAuthSession) => {
      if (event === 'SIGNED_OUT') {
        if (sessionModeRef.current === 'supabase') {
          sessionModeRef.current = null;
          setSession(null);
          void AsyncStorage.removeItem(SESSION_KEY);
        }
        return;
      }

      if (
        nextAuthSession?.user &&
        (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED')
      ) {
        void (async () => {
          const nextSession = await buildSupabaseSession(nextAuthSession.user);
          sessionModeRef.current = 'supabase';
          setSession(nextSession);
          await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
          if (event === 'SIGNED_IN') {
            void refreshFromCloud();
          }
        })();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [buildSupabaseSession, refreshFromCloud]);

  const signInWithSupabase = useCallback(
    async (email: string, password: string) => {
      if (!supabase) {
        return {
          ok: false,
          error: 'Supabase is not configured yet. Add your URL and publishable key to .env, or use Demo Mode.',
        };
      }
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error || !data.user || !data.session) {
        return {
          ok: false,
          error:
            error?.message ||
            (data.user && !data.session
              ? 'Please confirm your email address before signing in.'
              : 'Unable to sign in.'),
        };
      }
      const nextSession = await buildSupabaseSession(data.user, email.trim());
      sessionModeRef.current = 'supabase';
      setSession(nextSession);
      await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
      await refreshFromCloud();
      return { ok: true };
    },
    [buildSupabaseSession, refreshFromCloud]
  );

  const resetPassword = useCallback(async (email: string) => {
    if (!supabase) {
      return {
        ok: false,
        error: 'Supabase is not configured yet. Add your credentials to .env first.',
      };
    }
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      return { ok: false, error: 'Enter your staff email address first.' };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail);
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  }, []);

  const continueInDemoMode = useCallback(async () => {
    const nextSession: StaffSession = {
      mode: 'demo',
      email: 'admin@yourgym.com',
      fullName: 'Gym Admin',
      role: 'Owner (Demo)',
    };
    sessionModeRef.current = 'demo';
    setSession(nextSession);
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
  }, []);

  const signOut = useCallback(async () => {
    const wasSupabase = sessionModeRef.current === 'supabase';
    sessionModeRef.current = null;
    setSession(null);
    await AsyncStorage.removeItem(SESSION_KEY);
    if (wasSupabase && supabase) {
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.warn('Supabase signOut error:', error.message);
      }
    }
  }, []);

  const admitMember = useCallback(
    async (input: AdmissionInput) => {
      const plan = state.plans.find((p) => p.id === input.planId) || state.plans[0];
      const memberCode = generateMemberCode(state.members.map((m) => m.memberCode));
      const grossFee = (plan?.price || 0) + (plan?.admissionFee || 0);
      const totalFee = Math.max(grossFee - (input.discount || 0), 0);
      const amountPaid = Math.min(Math.max(input.paidNow || 0, 0), totalFee);
      const balanceDue = Math.max(totalFee - amountPaid, 0);
      const startDate = input.planStartDate || todayISO();
      const endDate = addDaysISO(startDate, plan?.durationDays || 30);

      let photoUrl = input.photoUrl || null;
      let idProofUrl = input.idProofUrl || null;
      if (session?.mode === 'supabase' && supabase) {
        if (photoUrl) {
          photoUrl = await uploadMemberAsset('member-photos', `${memberCode}.jpg`, photoUrl);
        }
        if (idProofUrl) {
          idProofUrl = await uploadMemberAsset('member-ids', `${memberCode}-id.jpg`, idProofUrl);
        }
      }

      const memberId = makeId('mem');
      const newMember: Member = {
        id: memberId,
        memberCode,
        fullName: input.fullName.trim(),
        phone: input.phone.trim(),
        email: input.email.trim(),
        gender: input.gender,
        dateOfBirth: input.dateOfBirth || null,
        address: input.address.trim(),
        photoUrl,
        idProofType: input.idProofType,
        idProofNumber: input.idProofNumber.trim(),
        idProofUrl,
        emergencyContactName: input.emergencyContactName.trim(),
        emergencyContactPhone: input.emergencyContactPhone.trim(),
        medicalNotes: input.medicalNotes.trim(),
        goal: input.goal,
        status: 'active',
        joinedDate: startDate,
        planId: plan?.id || null,
        planName: plan?.name || 'Custom Plan',
        planStartDate: startDate,
        planEndDate: endDate,
        totalFee,
        amountPaid,
        balanceDue,
        dueDate: balanceDue > 0 ? input.dueDate || addDaysISO(startDate, 7) : null,
        trainerId: input.trainerId || null,
        workoutPlanId: input.workoutPlanId || null,
        dietPlanId: input.dietPlanId || null,
        createdAt: new Date().toISOString(),
      };

      const newPayment: Payment | null =
        amountPaid > 0
          ? {
              id: makeId('pay'),
              receiptNo: generateReceiptNo(),
              memberId,
              planId: plan?.id || null,
              paymentType: 'admission',
              amount: amountPaid,
              discount: input.discount || 0,
              paymentMethod: input.paymentMethod,
              paidAt: new Date().toISOString(),
              notes: input.notes?.trim() || `${plan?.name || 'Membership'} admission fee`,
            }
          : null;

      updateState((prev) => ({
        ...prev,
        members: [newMember, ...prev.members],
        payments: newPayment ? [newPayment, ...prev.payments] : prev.payments,
      }));

      if (session?.mode === 'supabase' && supabase) {
        const { data: insertedMember, error: insertError } = await supabase
          .from('members')
          .insert({
            member_code: newMember.memberCode,
            full_name: newMember.fullName,
            phone: newMember.phone,
            email: newMember.email,
            gender: newMember.gender,
            date_of_birth: newMember.dateOfBirth,
            address: newMember.address,
            photo_url: newMember.photoUrl,
            id_proof_type: newMember.idProofType,
            id_proof_number: newMember.idProofNumber,
            id_proof_url: newMember.idProofUrl,
            emergency_contact_name: newMember.emergencyContactName,
            emergency_contact_phone: newMember.emergencyContactPhone,
            medical_notes: newMember.medicalNotes,
            goal: newMember.goal,
            status: newMember.status,
            joined_date: newMember.joinedDate,
            plan_id: newMember.planId,
            plan_name: newMember.planName,
            plan_start_date: newMember.planStartDate,
            plan_end_date: newMember.planEndDate,
            total_fee: newMember.totalFee,
            amount_paid: newMember.amountPaid,
            due_date: newMember.dueDate,
            trainer_id: newMember.trainerId,
            workout_plan_id: newMember.workoutPlanId,
            diet_plan_id: newMember.dietPlanId,
          })
          .select('id')
          .maybeSingle();

        if (insertError) {
          setSyncError(`Could not save member to cloud: ${insertError.message}`);
          return { member: newMember, payment: newPayment };
        }

        if (insertedMember?.id) {
          const realMemberId = insertedMember.id as string;
          let realPaymentId: string | null = null;
          if (newPayment) {
            const { data: insertedPayment } = await supabase
              .from('payments')
              .insert({
                receipt_no: newPayment.receiptNo,
                member_id: realMemberId,
                plan_id: newPayment.planId,
                payment_type: newPayment.paymentType,
                amount: newPayment.amount,
                discount: newPayment.discount,
                payment_method: newPayment.paymentMethod,
                paid_at: newPayment.paidAt,
                notes: newPayment.notes,
              })
              .select('id')
              .maybeSingle();
            realPaymentId = (insertedPayment?.id as string) || null;
          }
          updateState((prev) => ({
            ...prev,
            members: prev.members.map((m) =>
              m.id === memberId ? { ...m, id: realMemberId } : m
            ),
            payments: prev.payments.map((p) =>
              newPayment && p.id === newPayment.id
                ? { ...p, id: realPaymentId || p.id, memberId: realMemberId }
                : p
            ),
          }));
          return {
            member: { ...newMember, id: realMemberId },
            payment: newPayment
              ? { ...newPayment, id: realPaymentId || newPayment.id, memberId: realMemberId }
              : null,
          };
        }
      }

      return { member: newMember, payment: newPayment };
    },
    [session?.mode, state.members, state.plans, updateState]
  );

  const updateMember = useCallback(
    async (memberId: string, patch: Partial<Member>) => {
      updateState((prev) => ({
        ...prev,
        members: prev.members.map((m) => (m.id === memberId ? { ...m, ...patch } : m)),
      }));
      if (session?.mode === 'supabase' && supabase) {
        const dbPatch: Record<string, unknown> = {};
        if (patch.fullName !== undefined) dbPatch.full_name = patch.fullName;
        if (patch.phone !== undefined) dbPatch.phone = patch.phone;
        if (patch.email !== undefined) dbPatch.email = patch.email;
        if (patch.address !== undefined) dbPatch.address = patch.address;
        if (patch.status !== undefined) dbPatch.status = patch.status;
        if (patch.medicalNotes !== undefined) dbPatch.medical_notes = patch.medicalNotes;
        if (patch.goal !== undefined) dbPatch.goal = patch.goal;
        if (patch.emergencyContactName !== undefined) dbPatch.emergency_contact_name = patch.emergencyContactName;
        if (patch.emergencyContactPhone !== undefined) dbPatch.emergency_contact_phone = patch.emergencyContactPhone;
        if (patch.idProofType !== undefined) dbPatch.id_proof_type = patch.idProofType;
        if (patch.idProofNumber !== undefined) dbPatch.id_proof_number = patch.idProofNumber;
        if (patch.trainerId !== undefined) dbPatch.trainer_id = patch.trainerId;
        if (patch.workoutPlanId !== undefined) dbPatch.workout_plan_id = patch.workoutPlanId;
        if (patch.dietPlanId !== undefined) dbPatch.diet_plan_id = patch.dietPlanId;
        if (Object.keys(dbPatch).length > 0) {
          const { error } = await supabase.from('members').update(dbPatch).eq('id', memberId);
          if (error) setSyncError(`Could not update member: ${error.message}`);
        }
      }
    },
    [session?.mode, updateState]
  );

  const deleteMember = useCallback(
    async (memberId: string) => {
      updateState((prev) => ({
        ...prev,
        members: prev.members.filter((m) => m.id !== memberId),
        payments: prev.payments.filter((p) => p.memberId !== memberId),
        attendance: prev.attendance.filter((a) => a.memberId !== memberId),
        reminders: prev.reminders.filter((r) => r.memberId !== memberId),
      }));
      if (session?.mode === 'supabase' && supabase) {
        await supabase.from('members').delete().eq('id', memberId);
      }
    },
    [session?.mode, updateState]
  );

  const setMemberStatus = useCallback(
    async (memberId: string, status: MemberStatus) => {
      await updateMember(memberId, { status });
    },
    [updateMember]
  );

  const renewMembership = useCallback(
    async (args: {
      memberId: string;
      planId: string;
      startDate: string;
      discount: number;
      paidNow: number;
      paymentMethod: PaymentMethod;
      dueDate?: string | null;
      notes?: string;
    }) => {
      const member = state.members.find((m) => m.id === args.memberId);
      const plan = state.plans.find((p) => p.id === args.planId);
      if (!member || !plan) return null;

      const netNewFee = Math.max(plan.price - (args.discount || 0), 0);
      const newEndDate = addDaysISO(args.startDate, plan.durationDays);
      const newTotalFee = member.totalFee + netNewFee;
      const newAmountPaid = member.amountPaid + Math.max(args.paidNow, 0);
      const newBalanceDue = Math.max(newTotalFee - newAmountPaid, 0);
      const newDueDate = newBalanceDue > 0 ? args.dueDate || addDaysISO(args.startDate, 7) : null;

      const payment: Payment | null =
        args.paidNow > 0
          ? {
              id: makeId('pay'),
              receiptNo: generateReceiptNo(),
              memberId: member.id,
              planId: plan.id,
              paymentType: 'renewal',
              amount: args.paidNow,
              discount: args.discount || 0,
              paymentMethod: args.paymentMethod,
              paidAt: new Date().toISOString(),
              notes: args.notes?.trim() || `Renewed ${plan.name}`,
            }
          : null;

      updateState((prev) => ({
        ...prev,
        members: prev.members.map((m) =>
          m.id === member.id
            ? {
                ...m,
                status: 'active',
                planId: plan.id,
                planName: plan.name,
                planStartDate: args.startDate,
                planEndDate: newEndDate,
                totalFee: newTotalFee,
                amountPaid: newAmountPaid,
                balanceDue: newBalanceDue,
                dueDate: newDueDate,
              }
            : m
        ),
        payments: payment ? [payment, ...prev.payments] : prev.payments,
      }));

      if (session?.mode === 'supabase' && supabase) {
        await supabase
          .from('members')
          .update({
            status: 'active',
            plan_id: plan.id,
            plan_name: plan.name,
            plan_start_date: args.startDate,
            plan_end_date: newEndDate,
            total_fee: newTotalFee,
            amount_paid: newAmountPaid,
            due_date: newDueDate,
          })
          .eq('id', member.id);

        if (payment) {
          await supabase.from('payments').insert({
            receipt_no: payment.receiptNo,
            member_id: member.id,
            plan_id: payment.planId,
            payment_type: payment.paymentType,
            amount: payment.amount,
            discount: payment.discount,
            payment_method: payment.paymentMethod,
            paid_at: payment.paidAt,
            notes: payment.notes,
          });
        }
      }

      return payment;
    },
    [session?.mode, state.members, state.plans, updateState]
  );

  const collectPayment = useCallback(
    async (args: {
      memberId: string;
      amount: number;
      paymentMethod: PaymentMethod;
      paymentType?: PaymentType;
      notes?: string;
    }) => {
      const member = state.members.find((m) => m.id === args.memberId);
      const paymentType = args.paymentType || 'balance';
      const payment: Payment = {
        id: makeId('pay'),
        receiptNo: generateReceiptNo(),
        memberId: args.memberId,
        planId: member?.planId || null,
        paymentType,
        amount: args.amount,
        discount: 0,
        paymentMethod: args.paymentMethod,
        paidAt: new Date().toISOString(),
        notes: args.notes?.trim() || (paymentType === 'balance' ? 'Balance fee cleared' : 'Fee payment'),
      };

      updateState((prev) => ({
        ...prev,
        payments: [payment, ...prev.payments],
        members: prev.members.map((m) => {
          if (m.id !== args.memberId) return m;
          if (paymentType === 'balance') {
            const newPaid = m.amountPaid + args.amount;
            const newBalance = Math.max(m.totalFee - newPaid, 0);
            return {
              ...m,
              amountPaid: newPaid,
              balanceDue: newBalance,
              dueDate: newBalance > 0 ? m.dueDate : null,
            };
          }
          return m;
        }),
      }));

      if (session?.mode === 'supabase' && supabase) {
        await supabase.from('payments').insert({
          receipt_no: payment.receiptNo,
          member_id: payment.memberId,
          plan_id: payment.planId,
          payment_type: payment.paymentType,
          amount: payment.amount,
          discount: 0,
          payment_method: payment.paymentMethod,
          paid_at: payment.paidAt,
          notes: payment.notes,
        });
        if (paymentType === 'balance' && member) {
          const newPaid = member.amountPaid + args.amount;
          await supabase
            .from('members')
            .update({
              amount_paid: newPaid,
              due_date: newPaid >= member.totalFee ? null : member.dueDate,
            })
            .eq('id', member.id);
        }
      }

      return payment;
    },
    [session?.mode, state.members, updateState]
  );

  const checkInMember = useCallback(
    async (memberId: string, method: CheckInMethod = 'manual', notes = '') => {
      const member = state.members.find((m) => m.id === memberId);
      if (!member) return { ok: false, message: 'Member not found.' };

      const today = todayISO();
      const existingOpen = state.attendance.find(
        (a) => a.memberId === memberId && a.attendanceDate === today && !a.checkOutAt
      );
      if (existingOpen) {
        return {
          ok: true,
          message: `${member.fullName} is already checked in today.`,
          record: existingOpen,
          member,
        };
      }

      const derived = deriveMemberStatus(member, state.settings.reminderDaysBefore);
      const record: AttendanceRecord = {
        id: makeId('att'),
        memberId,
        checkInAt: new Date().toISOString(),
        checkOutAt: null,
        method,
        attendanceDate: today,
        notes,
      };

      updateState((prev) => ({
        ...prev,
        attendance: [record, ...prev.attendance],
      }));

      if (session?.mode === 'supabase' && supabase) {
        const { data: insertedAtt } = await supabase
          .from('attendance')
          .insert({
            member_id: record.memberId,
            check_in_at: record.checkInAt,
            method: record.method,
            attendance_date: record.attendanceDate,
            notes: record.notes,
          })
          .select('id')
          .maybeSingle();
        if (insertedAtt?.id) {
          const realId = insertedAtt.id as string;
          record.id = realId;
          updateState((prev) => ({
            ...prev,
            attendance: prev.attendance.map((a) =>
              a.checkInAt === record.checkInAt && a.memberId === record.memberId
                ? { ...a, id: realId }
                : a
            ),
          }));
        }
      }

      const warning =
        derived === 'expired'
          ? ' (Note: Plan expired — remind to renew!)'
          : derived === 'frozen'
          ? ' (Note: Membership is currently frozen)'
          : member.balanceDue > 0
          ? ` (Balance due: ${state.settings.currencySymbol}${member.balanceDue})`
          : '';

      return {
        ok: true,
        message: `Checked in ${member.fullName}${warning}`,
        record,
        member,
      };
    },
    [session?.mode, state.attendance, state.members, state.settings, updateState]
  );

  const checkInByCode = useCallback(
    async (rawCode: string) => {
      const cleaned = rawCode.trim().toUpperCase();
      // Support raw member code ("AR-0101") or payload like "ARENA:AR-0101"
      const extracted = cleaned.includes(':') ? cleaned.split(':').pop() || cleaned : cleaned;
      const match = state.members.find(
        (m) => m.memberCode.toUpperCase() === extracted || m.id.toUpperCase() === extracted
      );
      if (!match) {
        return { ok: false, message: `No member found for QR code "${extracted}".` };
      }
      return checkInMember(match.id, 'qr');
    },
    [checkInMember, state.members]
  );

  const checkOutAttendance = useCallback(
    async (attendanceId: string) => {
      const now = new Date().toISOString();
      updateState((prev) => ({
        ...prev,
        attendance: prev.attendance.map((a) =>
          a.id === attendanceId ? { ...a, checkOutAt: now } : a
        ),
      }));
      if (session?.mode === 'supabase' && supabase) {
        await supabase.from('attendance').update({ check_out_at: now }).eq('id', attendanceId);
      }
    },
    [session?.mode, updateState]
  );

  const saveMembershipPlan = useCallback(
    async (planInput: Omit<MembershipPlan, 'id'> & { id?: string }) => {
      const plan: MembershipPlan = {
        ...planInput,
        id: planInput.id || makeId('plan'),
      };
      updateState((prev) => {
        const exists = prev.plans.some((p) => p.id === plan.id);
        return {
          ...prev,
          plans: exists
            ? prev.plans.map((p) => (p.id === plan.id ? plan : p))
            : [...prev.plans, plan],
        };
      });
      if (session?.mode === 'supabase' && supabase) {
        const payload = {
          name: plan.name,
          duration_days: plan.durationDays,
          price: plan.price,
          admission_fee: plan.admissionFee,
          description: plan.description,
          features: plan.features,
          is_active: plan.isActive,
          accent_color: plan.accentColor,
        };
        if (planInput.id) {
          await supabase.from('membership_plans').update(payload).eq('id', planInput.id);
        } else {
          const { data: inserted } = await supabase
            .from('membership_plans')
            .insert(payload)
            .select('id')
            .maybeSingle();
          if (inserted?.id) {
            updateState((prev) => ({
              ...prev,
              plans: prev.plans.map((p) =>
                p.id === plan.id ? { ...p, id: inserted.id as string } : p
              ),
            }));
          }
        }
      }
    },
    [session?.mode, updateState]
  );

  const togglePlanActive = useCallback(
    async (planId: string) => {
      const target = state.plans.find((p) => p.id === planId);
      if (!target) return;
      updateState((prev) => ({
        ...prev,
        plans: prev.plans.map((p) => (p.id === planId ? { ...p, isActive: !p.isActive } : p)),
      }));
      if (session?.mode === 'supabase' && supabase) {
        const { error } = await supabase
          .from('membership_plans')
          .update({ is_active: !target.isActive })
          .eq('id', planId);
        if (error) setSyncError(`Could not update plan: ${error.message}`);
      }
    },
    [session?.mode, state.plans, updateState]
  );

  const deleteMembershipPlan = useCallback(
    async (planId: string) => {
      updateState((prev) => ({
        ...prev,
        plans: prev.plans.filter((p) => p.id !== planId),
        members: prev.members.map((m) => (m.planId === planId ? { ...m, planId: null } : m)),
      }));
      if (session?.mode === 'supabase' && supabase) {
        const { error } = await supabase.from('membership_plans').delete().eq('id', planId);
        if (error) setSyncError(`Could not delete plan: ${error.message}`);
      }
    },
    [session?.mode, updateState]
  );

  const deleteTrainer = useCallback(
    async (trainerId: string) => {
      updateState((prev) => ({
        ...prev,
        trainers: prev.trainers.filter((t) => t.id !== trainerId),
        members: prev.members.map((m) =>
          m.trainerId === trainerId ? { ...m, trainerId: null } : m
        ),
        workoutPlans: prev.workoutPlans.map((w) =>
          w.createdByTrainerId === trainerId ? { ...w, createdByTrainerId: null } : w
        ),
        dietPlans: prev.dietPlans.map((d) =>
          d.createdByTrainerId === trainerId ? { ...d, createdByTrainerId: null } : d
        ),
      }));
      if (session?.mode === 'supabase' && supabase) {
        const { error } = await supabase.from('trainers').delete().eq('id', trainerId);
        if (error) setSyncError(`Could not delete trainer: ${error.message}`);
      }
    },
    [session?.mode, updateState]
  );

  const deleteWorkoutPlan = useCallback(
    async (planId: string) => {
      updateState((prev) => ({
        ...prev,
        workoutPlans: prev.workoutPlans.filter((w) => w.id !== planId),
        members: prev.members.map((m) =>
          m.workoutPlanId === planId ? { ...m, workoutPlanId: null } : m
        ),
      }));
      if (session?.mode === 'supabase' && supabase) {
        const { error } = await supabase.from('workout_plans').delete().eq('id', planId);
        if (error) setSyncError(`Could not delete workout plan: ${error.message}`);
      }
    },
    [session?.mode, updateState]
  );

  const deleteDietPlan = useCallback(
    async (planId: string) => {
      updateState((prev) => ({
        ...prev,
        dietPlans: prev.dietPlans.filter((d) => d.id !== planId),
        members: prev.members.map((m) =>
          m.dietPlanId === planId ? { ...m, dietPlanId: null } : m
        ),
      }));
      if (session?.mode === 'supabase' && supabase) {
        const { error } = await supabase.from('diet_plans').delete().eq('id', planId);
        if (error) setSyncError(`Could not delete diet plan: ${error.message}`);
      }
    },
    [session?.mode, updateState]
  );

  const saveTrainer = useCallback(
    async (trainerInput: Omit<Trainer, 'id'> & { id?: string }) => {
      const trainer: Trainer = { ...trainerInput, id: trainerInput.id || makeId('trn') };
      updateState((prev) => {
        const exists = prev.trainers.some((t) => t.id === trainer.id);
        return {
          ...prev,
          trainers: exists
            ? prev.trainers.map((t) => (t.id === trainer.id ? trainer : t))
            : [...prev.trainers, trainer],
        };
      });
      if (session?.mode === 'supabase' && supabase) {
        const payload = {
          full_name: trainer.fullName,
          phone: trainer.phone,
          email: trainer.email,
          specialty: trainer.specialty,
          certification: trainer.certification,
          experience_years: trainer.experienceYears,
          shift: trainer.shift,
          is_active: trainer.isActive,
        };
        if (trainerInput.id) {
          await supabase.from('trainers').update(payload).eq('id', trainerInput.id);
        } else {
          const { data: inserted } = await supabase
            .from('trainers')
            .insert(payload)
            .select('id')
            .maybeSingle();
          if (inserted?.id) {
            updateState((prev) => ({
              ...prev,
              trainers: prev.trainers.map((t) =>
                t.id === trainer.id ? { ...t, id: inserted.id as string } : t
              ),
            }));
          }
        }
      }
    },
    [session?.mode, updateState]
  );

  const saveWorkoutPlan = useCallback(
    async (input: Omit<WorkoutPlan, 'id'> & { id?: string }) => {
      const wp: WorkoutPlan = { ...input, id: input.id || makeId('wp') };
      updateState((prev) => {
        const exists = prev.workoutPlans.some((w) => w.id === wp.id);
        return {
          ...prev,
          workoutPlans: exists
            ? prev.workoutPlans.map((w) => (w.id === wp.id ? wp : w))
            : [wp, ...prev.workoutPlans],
        };
      });
      if (session?.mode === 'supabase' && supabase) {
        const payload = {
          title: wp.title,
          goal: wp.goal,
          level: wp.level,
          days_per_week: wp.daysPerWeek,
          schedule: wp.schedule,
          notes: wp.notes,
          created_by: wp.createdByTrainerId || null,
        };
        if (input.id) {
          await supabase.from('workout_plans').update(payload).eq('id', input.id);
        } else {
          const { data: inserted } = await supabase
            .from('workout_plans')
            .insert(payload)
            .select('id')
            .maybeSingle();
          if (inserted?.id) {
            updateState((prev) => ({
              ...prev,
              workoutPlans: prev.workoutPlans.map((w) =>
                w.id === wp.id ? { ...w, id: inserted.id as string } : w
              ),
            }));
          }
        }
      }
    },
    [session?.mode, updateState]
  );

  const saveDietPlan = useCallback(
    async (input: Omit<DietPlan, 'id'> & { id?: string }) => {
      const dp: DietPlan = { ...input, id: input.id || makeId('dp') };
      updateState((prev) => {
        const exists = prev.dietPlans.some((d) => d.id === dp.id);
        return {
          ...prev,
          dietPlans: exists
            ? prev.dietPlans.map((d) => (d.id === dp.id ? dp : d))
            : [dp, ...prev.dietPlans],
        };
      });
      if (session?.mode === 'supabase' && supabase) {
        const payload = {
          title: dp.title,
          goal: dp.goal,
          target_calories: dp.targetCalories,
          protein_grams: dp.proteinGrams,
          meals_summary: dp.mealsSummary,
          notes: dp.notes,
          created_by: dp.createdByTrainerId || null,
        };
        if (input.id) {
          await supabase.from('diet_plans').update(payload).eq('id', input.id);
        } else {
          const { data: inserted } = await supabase
            .from('diet_plans')
            .insert(payload)
            .select('id')
            .maybeSingle();
          if (inserted?.id) {
            updateState((prev) => ({
              ...prev,
              dietPlans: prev.dietPlans.map((d) =>
                d.id === dp.id ? { ...d, id: inserted.id as string } : d
              ),
            }));
          }
        }
      }
    },
    [session?.mode, updateState]
  );

  const assignCoaching = useCallback(
    async (args: {
      memberId: string;
      trainerId?: string | null;
      workoutPlanId?: string | null;
      dietPlanId?: string | null;
    }) => {
      await updateMember(args.memberId, {
        trainerId: args.trainerId ?? null,
        workoutPlanId: args.workoutPlanId ?? null,
        dietPlanId: args.dietPlanId ?? null,
      });
    },
    [updateMember]
  );

  const logReminder = useCallback(
    async (args: {
      memberId: string;
      channel: ReminderChannel;
      reason: string;
      message: string;
    }) => {
      const log: ReminderLog = {
        id: makeId('rem'),
        memberId: args.memberId,
        channel: args.channel,
        reason: args.reason,
        message: args.message,
        sentAt: new Date().toISOString(),
      };
      updateState((prev) => ({
        ...prev,
        reminders: [log, ...prev.reminders],
        members: prev.members.map((m) =>
          m.id === args.memberId ? { ...m, lastRemindedAt: log.sentAt } : m
        ),
      }));
      if (session?.mode === 'supabase' && supabase) {
        await supabase.from('reminder_logs').insert({
          member_id: log.memberId,
          channel: log.channel,
          reason: log.reason,
          message: log.message,
          sent_at: log.sentAt,
        });
        await supabase
          .from('members')
          .update({ last_reminded_at: log.sentAt })
          .eq('id', log.memberId);
      }
    },
    [session?.mode, updateState]
  );

  const updateSettings = useCallback(
    async (patch: Partial<GymSettings>) => {
      updateState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
      if (session?.mode === 'supabase' && supabase && state.settings.id) {
        await supabase
          .from('gym_settings')
          .update({
            gym_name: patch.gymName,
            tagline: patch.tagline,
            address: patch.address,
            phone: patch.phone,
            email: patch.email,
            currency_symbol: patch.currencySymbol,
            gst_number: patch.gstNumber,
            reminder_days_before: patch.reminderDaysBefore,
          })
          .eq('id', state.settings.id);
      }
    },
    [session?.mode, state.settings.id, updateState]
  );

  const resetDemoData = useCallback(async () => {
    setState(initialState);
    await persistLocal(initialState);
  }, [persistLocal]);

  const stats = useMemo<GymStats>(() => {
    const today = todayISO();
    const currentMonthPrefix = today.slice(0, 7);
    let activeMembers = 0;
    let expiringSoonCount = 0;
    let expiredCount = 0;
    let frozenCount = 0;
    let pendingDuesTotal = 0;
    let membersWithDuesCount = 0;

    for (const m of state.members) {
      const s = deriveMemberStatus(m, state.settings.reminderDaysBefore);
      if (s === 'active') activeMembers++;
      else if (s === 'expiring') {
        activeMembers++;
        expiringSoonCount++;
      } else if (s === 'expired') expiredCount++;
      else if (s === 'frozen') frozenCount++;

      if (m.balanceDue > 0) {
        pendingDuesTotal += m.balanceDue;
        membersWithDuesCount++;
      }
    }

    const todayRecords = state.attendance.filter((a) => a.attendanceDate === today);
    const currentlyInside = todayRecords.filter((a) => !a.checkOutAt).length;
    const monthRevenue = state.payments
      .filter((p) => p.paidAt.slice(0, 7) === currentMonthPrefix)
      .reduce((sum, p) => sum + p.amount, 0);
    const totalRevenue = state.payments.reduce((sum, p) => sum + p.amount, 0);

    return {
      totalMembers: state.members.length,
      activeMembers,
      expiringSoonCount,
      expiredCount,
      frozenCount,
      pendingDuesTotal,
      membersWithDuesCount,
      todayCheckIns: todayRecords.length,
      currentlyInside,
      monthRevenue,
      totalRevenue,
    };
  }, [state.attendance, state.members, state.payments, state.settings.reminderDaysBefore]);

  const isAdmin =
    Boolean(session) &&
    (session?.mode === 'demo' ||
      ['owner', 'admin'].includes((session?.role || '').toLowerCase()));

  const value = useMemo<GymContextValue>(
    () => ({
      ...state,
      session,
      isReady,
      isSyncing,
      syncError,
      clearSyncError,
      isSupabaseReady: isSupabaseConfigured,
      isAdmin,
      stats,
      signInWithSupabase,
      resetPassword,
      continueInDemoMode,
      signOut,
      admitMember,
      updateMember,
      deleteMember,
      setMemberStatus,
      renewMembership,
      collectPayment,
      checkInMember,
      checkInByCode,
      checkOutAttendance,
      saveMembershipPlan,
      deleteMembershipPlan,
      togglePlanActive,
      saveTrainer,
      deleteTrainer,
      saveWorkoutPlan,
      deleteWorkoutPlan,
      saveDietPlan,
      deleteDietPlan,
      assignCoaching,
      logReminder,
      updateSettings,
      resetDemoData,
      refreshFromCloud,
    }),
    [
      state,
      session,
      isReady,
      isSyncing,
      syncError,
      clearSyncError,
      isAdmin,
      stats,
      signInWithSupabase,
      resetPassword,
      continueInDemoMode,
      signOut,
      admitMember,
      updateMember,
      deleteMember,
      setMemberStatus,
      renewMembership,
      collectPayment,
      checkInMember,
      checkInByCode,
      checkOutAttendance,
      saveMembershipPlan,
      deleteMembershipPlan,
      togglePlanActive,
      saveTrainer,
      deleteTrainer,
      saveWorkoutPlan,
      deleteWorkoutPlan,
      saveDietPlan,
      deleteDietPlan,
      assignCoaching,
      logReminder,
      updateSettings,
      resetDemoData,
      refreshFromCloud,
    ]
  );

  return <GymContext.Provider value={value}>{children}</GymContext.Provider>;
}

export function useGym(): GymContextValue {
  const ctx = useContext(GymContext);
  if (!ctx) throw new Error('useGym must be used within a GymProvider');
  return ctx;
}
