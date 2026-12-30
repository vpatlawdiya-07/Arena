-- Arena Gym Admission & Management - Supabase Schema
-- Run this script in your Supabase project's SQL Editor.

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- =============================================================================
-- 1. STAFF PROFILES & GYM SETTINGS
-- =============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  role text not null default 'staff' check (role in ('owner', 'admin', 'staff', 'reception')),
  phone text,
  created_at timestamptz not null default now()
);

create table if not exists public.gym_settings (
  id uuid primary key default gen_random_uuid(),
  gym_name text not null default 'Your Gym',
  tagline text default 'Strength & Conditioning Club',
  address text default '2nd Floor, MG Road, Indiranagar',
  phone text default '+91 98765 43210',
  email text default 'desk@yourgym.com',
  currency_symbol text not null default '₹',
  gst_number text default '',
  reminder_days_before integer not null default 7,
  updated_at timestamptz not null default now()
);

-- =============================================================================
-- 2. MEMBERSHIP PLANS
-- =============================================================================

create table if not exists public.membership_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  duration_days integer not null check (duration_days > 0),
  price numeric(10, 2) not null check (price >= 0),
  admission_fee numeric(10, 2) not null default 0 check (admission_fee >= 0),
  description text default '',
  features text[] not null default '{}',
  is_active boolean not null default true,
  accent_color text default '#B8F21D',
  created_at timestamptz not null default now()
);

-- =============================================================================
-- 3. TRAINERS, WORKOUT & DIET PLANS
-- =============================================================================

create table if not exists public.trainers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  email text,
  specialty text not null default 'General Fitness',
  certification text default '',
  experience_years integer not null default 1,
  shift text not null default 'Morning (6 AM - 2 PM)',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  goal text not null default 'Fat Loss',
  level text not null default 'Beginner' check (level in ('Beginner', 'Intermediate', 'Advanced')),
  days_per_week integer not null default 4 check (days_per_week between 1 and 7),
  schedule text not null,
  notes text default '',
  created_by uuid references public.trainers (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.diet_plans (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  goal text not null default 'Fat Loss',
  target_calories integer not null default 2000,
  protein_grams integer not null default 130,
  meals_summary text not null,
  notes text default '',
  created_by uuid references public.trainers (id) on delete set null,
  created_at timestamptz not null default now()
);

-- =============================================================================
-- 4. MEMBERS (ADMISSION & ONBOARDING)
-- =============================================================================

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  member_code text not null unique,
  full_name text not null,
  phone text not null,
  email text default '',
  gender text not null default 'Male' check (gender in ('Male', 'Female', 'Other')),
  date_of_birth date,
  address text default '',
  photo_url text,
  id_proof_type text default 'Aadhaar',
  id_proof_number text default '',
  id_proof_url text,
  emergency_contact_name text default '',
  emergency_contact_phone text default '',
  medical_notes text default '',
  goal text default 'Fitness',
  status text not null default 'active' check (status in ('active', 'frozen', 'expired', 'inactive')),
  joined_date date not null default current_date,
  plan_id uuid references public.membership_plans (id) on delete set null,
  plan_name text not null default '',
  plan_start_date date not null default current_date,
  plan_end_date date not null default (current_date + interval '30 days'),
  total_fee numeric(10, 2) not null default 0,
  amount_paid numeric(10, 2) not null default 0,
  balance_due numeric(10, 2) generated always as (greatest(total_fee - amount_paid, 0)) stored,
  due_date date,
  trainer_id uuid references public.trainers (id) on delete set null,
  workout_plan_id uuid references public.workout_plans (id) on delete set null,
  diet_plan_id uuid references public.diet_plans (id) on delete set null,
  last_reminded_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_members_phone on public.members (phone);
create index if not exists idx_members_plan_end on public.members (plan_end_date);
create index if not exists idx_members_status on public.members (status);
create index if not exists idx_members_plan_id on public.members (plan_id);
create index if not exists idx_members_trainer_id on public.members (trainer_id);
create index if not exists idx_members_workout_plan_id on public.members (workout_plan_id);
create index if not exists idx_members_diet_plan_id on public.members (diet_plan_id);
create index if not exists idx_members_created_by on public.members (created_by);

-- =============================================================================
-- 5. PAYMENTS & RECEIPTS
-- =============================================================================

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  receipt_no text not null unique,
  member_id uuid not null references public.members (id) on delete cascade,
  plan_id uuid references public.membership_plans (id) on delete set null,
  payment_type text not null default 'admission' check (payment_type in ('admission', 'renewal', 'balance', 'personal_training', 'other')),
  amount numeric(10, 2) not null check (amount > 0),
  discount numeric(10, 2) not null default 0 check (discount >= 0),
  payment_method text not null default 'UPI' check (payment_method in ('Cash', 'UPI', 'Card', 'Bank Transfer')),
  paid_at timestamptz not null default now(),
  notes text default '',
  collected_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_payments_member on public.payments (member_id);
create index if not exists idx_payments_paid_at on public.payments (paid_at desc);
create index if not exists idx_payments_plan_id on public.payments (plan_id);
create index if not exists idx_payments_collected_by on public.payments (collected_by);

-- =============================================================================
-- 6. DAILY ATTENDANCE / QR CHECK-IN
-- =============================================================================

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  check_in_at timestamptz not null default now(),
  check_out_at timestamptz,
  method text not null default 'manual' check (method in ('qr', 'manual')),
  attendance_date date not null default current_date,
  notes text default '',
  recorded_by uuid references auth.users (id) on delete set null
);

create index if not exists idx_attendance_date on public.attendance (attendance_date desc);
create index if not exists idx_attendance_member_date on public.attendance (member_id, attendance_date);
create index if not exists idx_attendance_recorded_by on public.attendance (recorded_by);
create index if not exists idx_workout_plans_created_by on public.workout_plans (created_by);
create index if not exists idx_diet_plans_created_by on public.diet_plans (created_by);

-- =============================================================================
-- 7. REMINDER LOGS
-- =============================================================================

create table if not exists public.reminder_logs (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  channel text not null check (channel in ('whatsapp', 'sms', 'call', 'note')),
  reason text not null default 'expiry',
  message text default '',
  sent_at timestamptz not null default now(),
  sent_by uuid references auth.users (id) on delete set null
);

create index if not exists idx_reminder_logs_member_id on public.reminder_logs (member_id);
create index if not exists idx_reminder_logs_sent_by on public.reminder_logs (sent_by);

-- =============================================================================
-- 8. UPDATED_AT TRIGGER & STAFF AUTH HELPERS
-- =============================================================================

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_members_updated_at on public.members;
create trigger set_members_updated_at
  before update on public.members
  for each row execute function public.handle_updated_at();

-- Auto-create staff profile on signup.
-- Never trust raw_user_meta_data for authorization roles (it is user-editable).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    'staff'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Non-exposed helper for RLS policies: verifies caller is a signed-in staff user.
create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('owner', 'admin', 'staff', 'reception')
    );
$$;

revoke all on function private.is_staff() from public, anon;
grant execute on function private.is_staff() to authenticated;

-- =============================================================================
-- 9. ROW LEVEL SECURITY (RLS) - AUTHENTICATED STAFF ONLY
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.gym_settings enable row level security;
alter table public.membership_plans enable row level security;
alter table public.trainers enable row level security;
alter table public.workout_plans enable row level security;
alter table public.diet_plans enable row level security;
alter table public.members enable row level security;
alter table public.payments enable row level security;
alter table public.attendance enable row level security;
alter table public.reminder_logs enable row level security;

-- Lock down profiles so users can only view/edit their own non-role fields.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

drop policy if exists "Authenticated staff manage profiles" on public.profiles;
drop policy if exists "Users read own profile" on public.profiles;
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users read own profile" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);
create policy "Users update own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Authenticated staff manage settings" on public.gym_settings;
create policy "Authenticated staff manage settings" on public.gym_settings
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

drop policy if exists "Authenticated staff manage plans" on public.membership_plans;
create policy "Authenticated staff manage plans" on public.membership_plans
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

drop policy if exists "Authenticated staff manage trainers" on public.trainers;
create policy "Authenticated staff manage trainers" on public.trainers
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

drop policy if exists "Authenticated staff manage workout plans" on public.workout_plans;
create policy "Authenticated staff manage workout plans" on public.workout_plans
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

drop policy if exists "Authenticated staff manage diet plans" on public.diet_plans;
create policy "Authenticated staff manage diet plans" on public.diet_plans
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

drop policy if exists "Authenticated staff manage members" on public.members;
create policy "Authenticated staff manage members" on public.members
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

drop policy if exists "Authenticated staff manage payments" on public.payments;
create policy "Authenticated staff manage payments" on public.payments
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

drop policy if exists "Authenticated staff manage attendance" on public.attendance;
create policy "Authenticated staff manage attendance" on public.attendance
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

drop policy if exists "Authenticated staff manage reminders" on public.reminder_logs;
create policy "Authenticated staff manage reminders" on public.reminder_logs
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

-- =============================================================================
-- 10. STORAGE BUCKETS (Member Photos & ID Proofs)
-- =============================================================================

insert into storage.buckets (id, name, public)
values ('member-photos', 'member-photos', true),
       ('member-ids', 'member-ids', false)
on conflict (id) do nothing;

drop policy if exists "Staff can manage member photos" on storage.objects;
create policy "Staff can manage member photos" on storage.objects
  for all to authenticated
  using (bucket_id = 'member-photos' and (select private.is_staff()))
  with check (bucket_id = 'member-photos' and (select private.is_staff()));

drop policy if exists "Staff can manage member IDs" on storage.objects;
create policy "Staff can manage member IDs" on storage.objects
  for all to authenticated
  using (bucket_id = 'member-ids' and (select private.is_staff()))
  with check (bucket_id = 'member-ids' and (select private.is_staff()));

-- =============================================================================
-- 11. DEFAULT SEED DATA
-- =============================================================================

insert into public.gym_settings (gym_name, tagline, address, phone, email, currency_symbol)
select 'Your Gym', 'Fitness & Training Studio', 'Your Address Here', '+91 00000 00000', 'desk@yourgym.com', '₹'
where not exists (select 1 from public.gym_settings);

insert into public.membership_plans (name, duration_days, price, admission_fee, description, features, accent_color)
values
  ('Monthly Starter', 30, 1500, 300, 'Full gym floor & cardio access for 1 month.', array['Gym floor access', 'Cardio zone', 'Locker room'], '#38BDF8'),
  ('Quarterly Pro', 90, 4000, 200, 'Most popular 3-month transformation plan.', array['Gym & cardio access', '1 body assessment', 'General workout chart'], '#B8F21D'),
  ('Half-Yearly Elite', 180, 7200, 0, '6 months with zero admission fee & diet tips.', array['All-hours access', 'Quarterly BCA scan', 'Custom diet guidance'], '#F59E0B'),
  ('Annual VIP', 365, 12999, 0, 'Best value full year with trainer check-ins.', array['Unlimited access', 'Steam & locker', 'Monthly trainer review', '2 guest passes'], '#22C55E');

insert into public.trainers (full_name, phone, specialty, certification, experience_years, shift)
values
  ('Vikram Rathore', '+91 98201 11223', 'Strength & Hypertrophy', 'ACE CPT', 7, 'Morning (6 AM - 2 PM)'),
  ('Ananya Nair', '+91 98201 44556', 'Fat Loss & Functional', 'NASM PES', 5, 'Evening (2 PM - 10 PM)'),
  ('Karan Deshmukh', '+91 98201 77889', 'Athletic Conditioning', 'CSCS', 6, 'Split (7 AM - 11 AM, 5 PM - 9 PM)');
