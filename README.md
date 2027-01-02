# Arena — White-Label Gym Admission & Management App

A cross-platform **React Native (Expo SDK 58 + TypeScript + Expo Router)** mobile app built for gyms and fitness studios to manage admissions, memberships, fee collections, QR attendance, expiry reminders, trainers, workouts, and diet plans — backed by **Supabase** (PostgreSQL + Auth + Storage) with a built-in **Demo Mode** so buyers can preview everything immediately and set their own **Organization Name** inside Settings.

## Features
- **Dashboard Analytics**: Active members, today's check-ins & currently inside count, monthly revenue, pending dues, 6-month revenue bar chart, and urgent renewal alerts.
- **Member Admission & Onboarding**: Full form with member photo capture/upload (`expo-image-picker`), ID proof type/number/private photo attachment, emergency contact, medical notes, plan selection, trainer/workout/diet assignment, discount/partial fee payment, collision-safe auto-generated member codes (`AR-0101`), and instant QR pass + receipt.
- **Members Directory & Profiles**: Fast O(1)-indexed `FlatList` search & filter chips (`All`, `Active`, `Expiring`, `Expired`, `Dues`, `Frozen`), rich member profiles with Overview, Payments, Attendance, and Coaching tabs, **Edit Member**, private **ID Proof Viewer** (Supabase signed URLs), Freeze/Unfreeze, and role-gated Delete.
- **Daily Attendance & QR Check-In**: Live QR scanner via `expo-camera`, manual member code entry (`AR-0101`), quick manual check-in list, check-out tracking, and daily log.
- **Payments, Renewals & Branded PDF Receipts**: Collect pending balances, renew memberships with custom discounts/partial payments, view transaction history, share text receipts, and generate/share **branded PDF receipts** (with Organization Name, GST/Tax ID, and balance status).
- **CSV Exports & Backups**: One-tap spreadsheet exports for **Members**, **Payments**, and **Attendance** (direct download on web, native share sheet on mobile).
- **Expiry & Due Reminders**: Filtered follow-up queue with one-tap **WhatsApp**, **SMS**, and **Call** deep-links using pre-filled messages, plus reminder logs.
- **Membership Plans, Trainers, Workouts & Diets**: Full create/edit/delete CRUD (destructive deletes gated to `owner`/`admin`).
- **Hardened Supabase Auth, Roles & Protected Routes**: Declarative Expo Router `<Stack.Protected>` route guards, `onAuthStateChange` + native `AppState` token refresh, password reset flow, global cloud sync error banner with retry, Row Level Security (`private.is_staff()`), and seamless **Demo Mode (`AsyncStorage`)** fallback.

## Project Structure
```
src/
  app/
    _layout.tsx          # Root Stack with Stack.Protected + Sync Error Banner
    login.tsx            # Staff Sign-In, Forgot Password & Demo Mode entry
    admission.tsx        # New Member Admission modal workflow
    plans.tsx            # Membership Plans CRUD
    trainers.tsx         # Trainers, Workout & Diet Plans CRUD
    reminders.tsx        # Expiry & Due Reminders queue
    settings.tsx         # Organization Profile, GST, CSV Exports & Cloud Sync
    member/[id].tsx      # Member Profile, Edit Modal & Private ID Proof Viewer
    (tabs)/
      _layout.tsx        # 5-tab bottom navigation
      index.tsx          # Dashboard
      members.tsx        # Members Directory
      attendance.tsx     # QR Check-In & Attendance Log
      payments.tsx       # Payments, Dues & Renewals
      more.tsx           # Management Hub
  components/            # Reusable UI, QR Code SVG, Revenue Chart & Modals
  lib/                   # Supabase client, PDF/CSV exports, alerts, formatters, seed data
  store/GymContext.tsx   # Unified Supabase + local AsyncStorage state & role layer
  theme/index.ts         # Design tokens
  types/index.ts         # TypeScript domain types
assets/                  # Custom Arena app icon, adaptive icon, splash & favicon
supabase/
  schema.sql             # Complete PostgreSQL schema + RLS + Storage + Indexes + Seed
  README.md              # Step-by-step Supabase setup guide
eas.json                 # EAS Build profiles (development / preview APK / production)
PRIVACY_POLICY.md        # Store-ready Privacy Policy template
```

## Quick Start
1. **Start the app**:
   ```bash
   npx expo start -c
   ```
   *(On Windows PowerShell if `npx.ps1` is blocked, use `npx.cmd expo start -c`.)*
   - Press `w` to open the **web preview** in your browser.
   - Scan the QR code with **Expo Go** on Android or iOS for live mobile preview (including camera QR scanning!).
2. **Try it immediately**:
   - Tap **Continue in Demo Mode** on the login screen to test all features with sample data.
3. **Connect Supabase (for production)**:
   - Follow [`supabase/README.md`](./supabase/README.md) to run `supabase/schema.sql`, disable public sign-ups, create an admin user (`role = 'owner'` in `public.profiles`), and configure `.env` from `.env.example`.
   - Restart Expo with `npx expo start -c`.

## Build Preview APK (Android)
```bash
npx eas-cli@latest build --platform android --profile preview
```

## Verification Commands
```bash
npx tsc --noEmit
npx expo export --platform web
```
