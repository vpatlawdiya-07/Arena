# Privacy Policy Template — Arena

> **Note:** Replace bracketed placeholders (`[Your Business Name]`, `[contact@yourdomain.com]`, etc.) and have this reviewed before publishing to Google Play or the Apple App Store.

**Effective Date:** December 27, 2026

## 1. Overview
**Arena** ("the App") is operated by **[Your Business Name]** to help gyms and fitness studios manage memberships, attendance, fee collections, and coaching plans.

## 2. Information Collected
Depending on how an organization uses the App, the following data may be stored in its Supabase database:
- **Staff Accounts:** email address, full name, phone number, and assigned role (`owner`, `admin`, `staff`, `reception`).
- **Member Records:** name, phone number, email, gender, date of birth, address, emergency contact details, medical/fitness notes, membership plan details, and attendance logs.
- **Photos & ID Proofs:** optional member profile photos and ID proof attachments captured via the device camera or photo library.
- **Payment Records:** fee amounts, discounts, payment methods, receipt numbers, and notes (the App does not directly store card numbers or bank passwords).

## 3. Permissions Used
- **Camera:** used solely to scan member QR check-in passes and capture member admission photos or ID proofs.
- **Photo Library:** used solely to attach existing member photos or ID proof images.

## 4. How Data Is Stored & Protected
- Data is stored in **Supabase** (PostgreSQL + Auth + Storage) with **Row Level Security (RLS)** restricting access to authorized staff accounts.
- ID proof images are stored in a private bucket accessible only through temporary signed URLs.
- Public self-registration should be disabled by the organization administrator.

## 5. Data Retention & Deletion
Organizations manage their own member data and may update or delete member records at any time from the Member Profile screen.

## 6. Contact
For privacy questions or data deletion requests, contact **[contact@yourdomain.com]**.
