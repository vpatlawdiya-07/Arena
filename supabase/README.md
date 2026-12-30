# Supabase Setup Guide for Arena

The app supports **two modes**:
1. **Demo Mode (works immediately)** — If `.env` is not configured, you can tap **Continue in Demo Mode** on the login screen to explore all features with realistic sample data persisted locally via `AsyncStorage`.
2. **Live Supabase Mode** — Full PostgreSQL persistence, staff authentication, and cloud storage for member photos & ID proofs.

## Step 1: Create a Supabase Project
1. Sign in at https://supabase.com and create a new project.
2. Wait for provisioning to finish.

## Step 2: Run the Database Schema
1. Open **SQL Editor** in the Supabase dashboard.
2. Copy the contents of [`schema.sql`](./schema.sql) and run it.
   - Creates tables: `profiles`, `gym_settings`, `membership_plans`, `trainers`, `workout_plans`, `diet_plans`, `members`, `payments`, `attendance`, `reminder_logs`.
   - Enables Row Level Security (RLS) restricted to authenticated staff.
   - Creates storage buckets: `member-photos` and `member-ids`.
   - Seeds default gym settings, membership plans, and trainers.

## Step 3: Lock Down Public Sign-Ups & Create a Staff Admin Account
1. Go to **Authentication -> Sign In / Providers** and turn **Allow new users to sign up** **OFF** (this is a staff-only console; accounts should only be created by an admin).
2. Go to **Authentication -> Users -> Add user -> Create new user**.
3. Enter your staff email and password (e.g. `admin@yourgym.com`).
4. Toggle **Auto Confirm User** on and create the user.
5. New accounts default to the `staff` role in `public.profiles`. To promote your main admin to `owner`, run in **SQL Editor**:
   ```sql
   update public.profiles set role = 'owner' where id = 'YOUR_USER_UUID';
   ```
6. (Optional) Under **Authentication -> URL Configuration**, add your web/app URL to **Redirect URLs** if you use the **Forgot password?** link on the login screen.

## Step 4: Configure Environment Variables
1. Copy `.env.example` to `.env` in the project root (`.env` is gitignored).
2. Fill in your **Project URL** and **Publishable key** (`sb_publishable_...`, recommended) from **Settings -> API Keys** (legacy `EXPO_PUBLIC_SUPABASE_ANON_KEY` also works):
   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY
   ```
3. Restart Expo (`npx expo start -c`).

## Notes
- Member photos upload to `member-photos/<member_code>.jpg`.
- Member ID proof images upload to the private `member-ids/<member_code>-id.jpg` bucket.
- Never commit your `.env` file, `service_role` key, or `sb_secret_` key to the mobile app.
