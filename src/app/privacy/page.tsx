import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";

export const metadata: Metadata = {
  title: "Privacy & Security Policy — ShiftPulse",
  description:
    "How ShiftPulse protects remote workers and international clients with zero spyware, PostgreSQL Row-Level Security, and encrypted transport.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#F3F5F8] text-[#0F172A]">
      <header className="border-b border-white/10 bg-[#0F172A] text-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark size="sm" />
            <span className="font-heading text-base font-bold">ShiftPulse</span>
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to App
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="surface-card rounded-2xl p-7 sm:p-10">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            Zero Spyware · Strict Data Isolation
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
            Privacy &amp; Security Policy
          </h1>
          <p className="mt-2 text-xs text-slate-500">
            Last updated: December 2026
          </p>

          <div className="mt-7 space-y-6 text-sm leading-relaxed text-slate-700">
            <section>
              <h2 className="text-base font-bold text-slate-900">
                1. Zero Surveillance Guarantee
              </h2>
              <p className="mt-1.5">
                ShiftPulse never captures desktop screenshots, webcam feeds,
                keystrokes, or background OS application lists. Proof-of-work is
                verified solely through server timestamps, user-submitted Pulse
                Check-ins, active presence confirmations, and deliverables.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">
                2. Data Isolation &amp; Security
              </h2>
              <p className="mt-1.5">
                All traffic is encrypted in transit over HTTPS/TLS. Workspace
                records (clients, shifts, invoices, tax IDs, and payout details)
                are stored in PostgreSQL protected by strict Supabase Row-Level
                Security (RLS) so each account can only access its own records.
                Public standup verification links expose only the selected shift
                timeline and never reveal private bank details, TINs, or
                unrelated shifts.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">
                3. Google Drive Optional Integration
              </h2>
              <p className="mt-1.5">
                If you optionally connect Google Drive, ShiftPulse requests only
                the least-privilege <code>drive.file</code> scope so it can
                create standup documents inside your own ShiftPulse Reports
                folder. ShiftPulse cannot read or modify your unrelated Google
                Drive files, and you may disconnect Google Drive at any time
                from Settings.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">
                4. Billing &amp; Payment Security
              </h2>
              <p className="mt-1.5">
                Card subscriptions are processed securely by Polar.sh as
                Merchant of Record; ShiftPulse never stores raw credit card
                numbers. During temporary manual activation, only your payment
                reference number and optional receipt link are stored to verify
                and activate your subscription.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">
                5. Account Deletion &amp; Contact
              </h2>
              <p className="mt-1.5">
                You may request account export or deletion at any time using the
                in-app &ldquo;Message us&rdquo; support chat inside your
                dashboard.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
