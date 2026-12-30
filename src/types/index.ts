export type MemberStatus = 'active' | 'frozen' | 'expired' | 'inactive';
export type DerivedMemberStatus = 'active' | 'expiring' | 'expired' | 'frozen' | 'inactive';
export type Gender = 'Male' | 'Female' | 'Other';
export type PaymentMethod = 'Cash' | 'UPI' | 'Card' | 'Bank Transfer';
export type PaymentType = 'admission' | 'renewal' | 'balance' | 'personal_training' | 'other';
export type CheckInMethod = 'qr' | 'manual';
export type PlanLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type ReminderChannel = 'whatsapp' | 'sms' | 'call' | 'note';

export interface GymSettings {
  id: string;
  gymName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  currencySymbol: string;
  gstNumber: string;
  reminderDaysBefore: number;
}

export interface MembershipPlan {
  id: string;
  name: string;
  durationDays: number;
  price: number;
  admissionFee: number;
  description: string;
  features: string[];
  isActive: boolean;
  accentColor: string;
}

export interface Trainer {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  specialty: string;
  certification: string;
  experienceYears: number;
  shift: string;
  isActive: boolean;
}

export interface WorkoutPlan {
  id: string;
  title: string;
  goal: string;
  level: PlanLevel;
  daysPerWeek: number;
  schedule: string;
  notes: string;
  createdByTrainerId?: string | null;
}

export interface DietPlan {
  id: string;
  title: string;
  goal: string;
  targetCalories: number;
  proteinGrams: number;
  mealsSummary: string;
  notes: string;
  createdByTrainerId?: string | null;
}

export interface Member {
  id: string;
  memberCode: string;
  fullName: string;
  phone: string;
  email: string;
  gender: Gender;
  dateOfBirth?: string | null;
  address: string;
  photoUrl?: string | null;
  idProofType: string;
  idProofNumber: string;
  idProofUrl?: string | null;
  emergencyContactName: string;
  emergencyContactPhone: string;
  medicalNotes: string;
  goal: string;
  status: MemberStatus;
  joinedDate: string; // YYYY-MM-DD
  planId?: string | null;
  planName: string;
  planStartDate: string; // YYYY-MM-DD
  planEndDate: string; // YYYY-MM-DD
  totalFee: number;
  amountPaid: number;
  balanceDue: number;
  dueDate?: string | null;
  trainerId?: string | null;
  workoutPlanId?: string | null;
  dietPlanId?: string | null;
  lastRemindedAt?: string | null;
  createdAt: string;
}

export interface Payment {
  id: string;
  receiptNo: string;
  memberId: string;
  planId?: string | null;
  paymentType: PaymentType;
  amount: number;
  discount: number;
  paymentMethod: PaymentMethod;
  paidAt: string; // ISO string
  notes: string;
}

export interface AttendanceRecord {
  id: string;
  memberId: string;
  checkInAt: string; // ISO string
  checkOutAt?: string | null;
  method: CheckInMethod;
  attendanceDate: string; // YYYY-MM-DD
  notes: string;
}

export interface ReminderLog {
  id: string;
  memberId: string;
  channel: ReminderChannel;
  reason: string;
  message: string;
  sentAt: string;
}

export interface StaffSession {
  mode: 'demo' | 'supabase';
  userId?: string;
  email: string;
  fullName: string;
  role: string;
}

export interface AdmissionInput {
  fullName: string;
  phone: string;
  email: string;
  gender: Gender;
  dateOfBirth?: string;
  address: string;
  photoUrl?: string | null;
  idProofType: string;
  idProofNumber: string;
  idProofUrl?: string | null;
  emergencyContactName: string;
  emergencyContactPhone: string;
  medicalNotes: string;
  goal: string;
  planId: string;
  planStartDate: string;
  trainerId?: string | null;
  workoutPlanId?: string | null;
  dietPlanId?: string | null;
  discount: number;
  paidNow: number;
  paymentMethod: PaymentMethod;
  dueDate?: string | null;
  notes?: string;
}
