# Arena — White-Label Gym Admission & Management App

A cross-platform **React Native (Expo SDK 58 + TypeScript + Expo Router)** mobile app built for gyms and fitness studios to manage admissions, memberships, fee collections, QR attendance, expiry reminders, trainers, workouts, and diet plans — backed by **Supabase** (PostgreSQL + Auth + Storage) with a built-in **Demo Mode** so buyers can preview everything immediately and set their own **Organization Name** inside Settings.

## Features
- **Dashboard Analytics**: Active members, today's check-ins & currently inside count, monthly revenue, pending dues, 6-month revenue bar chart, and urgent renewal alerts.
- **Member Admission & Onboarding**: Full form with member photo capture/upload (`expo-image-picker`), ID proof type/number/photo attachment, emergency contact, medical notes, plan selection, trainer/workout/diet assignment, discount/partial fee payment, auto-generated member code (`AR-0101`), and instant QR pass + receipt.
- **Members Directory & Profiles**: Fast search & filter chips (`All`, `Active`, `Expiring`, `Expired`, `Dues`, `Frozen`), rich member profiles with Overview, Payments, Attendance, and Coaching tabs, plus Freeze/Unfreeze and Delete actions.
- **Daily Attendance & QR Check-In**: Live QR scanner via `expo-camera`, manual member code entry (`AR-0101`), quick manual check-in list, check-out tracking, and daily log.
- **Payments, Renewals & Receipts**: Collect pending balances, renew memberships with custom discounts/partial payments, view transaction history, and share formatted payment receipts.
- **Expiry & Due Reminders**: Filtered follow-up queue with one-tap **WhatsApp**, **SMS**, and **Call** deep-links using pre-filled messages, plus reminder logs.
- **Membership Plans Manager**: Create, edit, color-tag, and enable/disable gym plans.
- **Trainers, Workout & Diet Plans**: Manage trainer roster, build workout & diet templates, and assign them directly to members.
- **Staff Auth & Dual Storage Mode**: Uses **Supabase Auth + PostgreSQL + Storage** when configured, or falls back seamlessly to **local Demo Mode (`AsyncStorage`)** with realistic sample data.

## Project Structure
```
src/
  app/
    _layout.tsx          # Root Stack + Auth/Demo Gate
    login.tsx            # Staff Sign-In & Demo Mode entry
    admission.tsx        # New Member Admission modal workflow
    plans.tsx            # Membership Plans CRUD
    trainers.tsx         # Trainers, Workout & Diet Plans manager
    reminders.tsx        # Expiry & Due Reminders queue
    settings.tsx         # Gym Settings & Cloud Sync status
    member/[id].tsx      # Member Profile Detail screen
    (tabs)/
      _layout.tsx        # 5-tab bottom navigation
      index.tsx          # Dashboard
      members.tsx        # Members Directory
      attendance.tsx     # QR Check-In & Attendance Log
      payments.tsx       # Payments, Dues & Renewals
      more.tsx           # Management Hub
  components/            # Reusable UI, QR Code SVG, Revenue Chart & Modals
  lib/                   # Supabase client, formatters, sample seed data
  store/GymContext.tsx   # Unified Supabase + local AsyncStorage state layer
  theme/index.ts         # Design tokens
  types/index.ts         # TypeScript domain types
supabase/
  schema.sql             # Complete PostgreSQL schema + RLS + Storage + Seed
  README.md              # Step-by-step Supabase setup guide
```

## Quick Start
1. **Start the app**:
   ```bash
   npx expo start
   ```
   - Press `w` to open the **web preview** in your browser.
   - Scan the QR code with **Expo Go** on Android or iOS for live mobile preview (including camera QR scanning!).
2. **Try it immediately**:
   - Tap **Continue in Demo Mode** on the login screen to test all features with sample data.
3. **Connect Supabase (optional / for production)**:
   - Follow [`supabase/README.md`](./supabase/README.md) to run `supabase/schema.sql`, create a staff account, and copy `.env.example` to `.env`.
   - Restart Expo with `npx expo start -c`.

## Verification Commands
```bash
npx tsc --noEmit
```
