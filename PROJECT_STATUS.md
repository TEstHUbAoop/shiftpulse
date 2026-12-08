# ShiftPulse — Production Status & Founder Runbook

**Live URL:** https://shiftpulse-drab.vercel.app  
**GitHub Repo:** `https://github.com/TEstHUbAoop/shiftpulse` (`main` auto-deploys to Vercel, pinned to `hnd1` Tokyo next to `ap-northeast-1` Supabase DB)  
**Founder Super Admin:** `rickcabugnason24@gmail.com` (`plan_tier = 'pro'`, `subscription_status = 'super_admin'`)

---

## Verified & Deployed Features (Stable Baseline)

1. **Free vs. Pro Visual Tier & Fintech Typography (`src/app/globals.css`, `src/app/dashboard/layout.tsx`, `src/components/DashboardNav.tsx`)**
   - Clean Inter `tabular-nums` fintech typography (no slashed-zero monospace on KPIs, clocks, or amounts).
   - **Starter (Free):** Clean modern pearl-white canvas (`#F3F5F8`) with crisp cards and dark slate timer.
   - **Pro Executive:** Ambient pearl-emerald-sky workspace canvas (`.pro-workspace-bg`), 2.5px emerald-sky top accent bar, frosted elevated cards, obsidian-emerald timer aura (`.pro-hero-bg`), and `PRO EXECUTIVE` sidebar emblem.
   - Installable PWA (`src/app/manifest.ts`) — all Vercel updates reflect automatically on installed phone apps with zero reinstall.
   - Smart greeting (`src/app/dashboard/page.tsx`): brand-new users see `"Welcome to ShiftPulse"`, returning users (2+ days away) see `"Welcome back"`, daily users see timezone-aware `"Good morning / afternoon / evening"`.

2. **3-Tab Shift Workspace & Human-Sounding AI Summarizer (`src/components/ShiftTimerCard.tsx`, `src/app/api/ai/summarize/route.ts`)**
   - Clean segmented tabs: **Deliverables** (with collapsible role templates), **Pulse Check-ins**, and **Handoff & AI** (Executive/Concise toggle, Voice dictation, natural human-sounding AI Summarize, and compact Tools Used selector).
   - Server-anchored Clock-In/Out timestamps, 15-minute **Active Presence Guard** (`presence_score`), real-time cloud draft auto-save, and permanent **SHA-256 Tamper Lock** on clock-out.

3. **Automatic Weekly / 15-Day / Monthly Consolidated Client Digests (`src/lib/digest.ts`, `src/lib/email.ts`, `src/app/api/cron/digests/route.ts`, `vercel.json`)**
   - Default client schedule is **Weekly Consolidated (Auto-Accumulates Daily)** — clocking out queues shifts without daily inbox spam.
   - Vercel Cron (`/api/cron/digests`) automatically emails due Weekly (Mondays), 15-Day, and Monthly digests with accumulated totals at the top, tamper-locked shift log in the middle, and **Daily Summary — Everything Completed Each Day** at the bottom.
   - Outbound email supports **Verified Resend Domain**, **Free Gmail SMTP (`SMTP_USER` + `SMTP_PASS` via `nodemailer`)** for emailing any client domain, and Resend sandbox fallback.

4. **Single-Page Executive PDF Commercial Invoice (`src/components/InvoiceGeneratorModal.tsx`, `src/app/globals.css`)**
   - Portaled directly under `<body>` with `display: none` print isolation so Print / Save PDF always renders **one** clean, single-page invoice with zero duplicates and `print-color-adjust: exact`.

5. **Direct Google Sign-In & Pro-Gated Google Drive (`src/app/api/google/connect/route.ts`, `src/app/api/google/callback/route.ts`)**
   - Direct Google OAuth live on Vercel (`https://shiftpulse-drab.vercel.app/api/google/callback`) for both **Continue with Google** and **Connect Google Drive**.
   - **Google Drive Auto-Share** and **Auto-Email** are strictly gated to **Pro** on Settings and Client cards.

6. **4-Tab Super Admin Console, In-App Support Chat & Manual Payment Portal (`/dashboard/admin`, `src/components/SupportChatWidget.tsx`, `src/components/UpgradeModal.tsx`)**
   - Strictly server-gated (`requireSuperAdmin()` in `src/lib/admin.ts`) with privacy isolation (never exposes passwords, OAuth tokens, bank details, TINs, or private shift notes).
   - Organized into 4 tabs: **Users & Access**, **Support Inbox** (live unread badges + instant 2-way chat), **Payments & Portal** (GCash `09618128589` + expandable/downloadable GoTyme QR + mandatory Privacy & Security Terms checkbox + 1-click Pro approval), and **System Health**.
   - Public `/privacy` and `/terms` pages + `sitemap.xml` + `robots.txt` + optional `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` meta tag for Google Search Console indexing.
