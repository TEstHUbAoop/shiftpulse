# ShiftPulse — Production Status & Founder Runbook

**Live URL:** https://shiftpulse-drab.vercel.app  
**GitHub Repo:** `https://github.com/TEstHUbAoop/shiftpulse` (`main` auto-deploys to Vercel, pinned to `hnd1` Tokyo next to `ap-northeast-1` Supabase DB)  
**Founder Super Admin:** `rickcabugnason24@gmail.com` (`plan_tier = 'pro'`, `subscription_status = 'super_admin'`)

---

## Verified & Deployed Features (All Working in Code)

1. **Balanced Executive Hybrid UI & PWA**
   - Deep Navy (`#0F172A`) sidebar/hero/timer + Warm Pearl (`#F3F5F8`) canvas + crisp white cards.
   - Installable PWA (`src/app/manifest.ts`) — all Vercel updates reflect automatically on installed phone apps with zero reinstall.
   - Navigation links: **Go to Dashboard** / **Open My Dashboard** on `/` and **← Back to Dashboard** on `/standup/[token]` for signed-in users.

2. **Tamper-Proof Shift Timer & AI Work Summarizer (`src/components/ShiftTimerCard.tsx`)**
   - Server-anchored Clock-In/Out timestamps + 15-minute **Active Presence Guard** (`presence_score`).
   - **SHA-256 Tamper Lock** (`is_locked = true`) on clock-out.
   - Real-time cloud draft auto-save (`saveActiveShiftDraft`), **Voice-to-Standup**, **1-Click Work Packs**, **1-Tap Apps & Tools Used**, and **AI Summarize** (`/api/ai/summarize`, works out of the box with built-in Smart AI and auto-upgrades if `GEMINI_API_KEY` or `OPENAI_API_KEY` is added in Vercel).

3. **Consolidated Client Reports (`src/components/ClientsManagerClient.tsx`, `src/actions/shifts.ts`, `src/actions/clients.ts`)**
   - Respects `report_frequency`: clients set to **Weekly**, **15-Day**, or **Monthly** are **not** emailed daily on clock-out.
   - Each client card includes a consolidated period selector (**Weekly / 15-Day / Monthly**) + **Copy Report** (works for any email domain or Slack right now) + **Email Digest**.

4. **Executive 1-Page PDF Commercial Invoice (`src/components/InvoiceGeneratorModal.tsx`, `src/app/globals.css`)**
   - `@media print` with `print-color-adjust: exact`, zero blank top gap, side-by-side Payment Instructions + Totals fitting cleanly on 1 single PDF page.
   - Structured Payout Details Builder (Wise, PH Bank, Payoneer, PayPal, GCash) in Settings.

5. **Super Admin Console (`/dashboard/admin`)**
   - Strictly server-gated (`requireSuperAdmin()` in `src/lib/admin.ts`).
   - Privacy-first: never exposes user passwords, OAuth refresh tokens, bank details, TINs, or private shift contents.
   - Manage all users manually (Grant 7/12/30-Day Pro Trials, Permanent Pro, Downgrade to Free, Sweep Expired Trials, Delete Spam Users) and monitor live integration health.

6. **Direct Google OAuth (`/api/google/connect` & `/api/google/callback`)**
   - Handles both **Continue with Google** (`/login`) and **Connect Google Drive** (`/dashboard/settings`) using a single redirect URI: `https://shiftpulse-drab.vercel.app/api/google/callback`.
   - Completely bypasses Supabase's disabled Google provider toggle.

---

## Remaining External Dashboard Setup (Required Outside the Codebase)

These 3 items cannot be set by code alone — they must be saved in your external dashboards (and can be monitored live in **Super Admin Console → Live Platform & Integration Health**):

1. **Google Sign-In & Google Drive** *(fixes `"Google sign-in keys are not configured on the server yet"`)*
   - Create an OAuth 2.0 Web Client in [Google Cloud Console](https://console.cloud.google.com) (enable **Google Drive API**, add Authorized Redirect URI `https://shiftpulse-drab.vercel.app/api/google/callback`).
   - Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in **Vercel → Settings → Environment Variables** and click **Redeploy**.

2. **Emailing External Client Domains via Resend**
   - Verify a custom domain in **Resend → Domains** and update `RESEND_FROM_EMAIL` in Vercel (e.g. `ShiftPulse <reports@yourdomain.com>`). Without a verified domain, Resend's sandbox sender only delivers to your own Resend account email.

3. **Polar.sh Live Payments**
   - Organization review has been submitted; once Polar approves it, live card payments turn on automatically.
   - Ensure Polar Webhook (`https://shiftpulse-drab.vercel.app/api/webhook/polar`) signing secret is set as `POLAR_WEBHOOK_SECRET` in Vercel alongside `POLAR_SERVER=production`.
