# Supabase backend

Project: `genius-kids` (free plan). Apply the files in `migrations/` in order.

## Security model
- Children have no accounts and no personal data (generated nickname, age band, look).
- Every table has row-level security with no direct-access policies: the browser can only call the game functions, which check who is calling (`can_act_as`, `manages_child`) before reading or writing.
- Internal helpers are not callable from the API (`0004_lock_helpers.sql`).
- The Supabase security advisor will still list "RLS enabled, no policy" and "signed-in users can execute security definer functions" for the game functions. Both are intended.

## One-off dashboard settings (Authentication and Realtime pages)
1. Authentication, Sign In / Providers: turn on **Allow anonymous sign-ins** (kids unlock school devices with a class code and picture password).
2. Realtime, Settings: turn off **Allow public access**, so only room members can use room channels.
3. Authentication, Email: keep **Confirm email** on for parents and teachers.
