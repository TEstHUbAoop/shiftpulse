import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";

export const metadata: Metadata = {
  title: "Terms of Service — ShiftPulse",
  description:
    "Terms of Service for using ShiftPulse proof-of-work shift tracking, async client standups, and cross-border invoicing.",
};

export default function TermsPage() {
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
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Terms of Service
          </h1>
          <p className="mt-2 text-xs text-slate-500">
            Last updated: December 2026
          </p>

          <div className="mt-7 space-y-6 text-sm leading-relaxed text-slate-700">
            <section>
              <h2 className="text-base font-bold text-slate-900">
                1. Use of Service
              </h2>
              <p className="mt-1.5">
                ShiftPulse provides cloud-based shift tracking, client standup
                reporting, timezone planning, and contractor invoicing tools.
                You are responsible for keeping your account credentials secure
                and ensuring the accuracy of deliverables and billing rates
                shared with your clients.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">
                2. Subscriptions &amp; Manual Activations
              </h2>
              <p className="mt-1.5">
                ShiftPulse offers a Starter (Free) tier and a Pro subscription
                ($9/month or $79/year). Pro plans activated via Polar.sh or
                verified manual payment grant full Pro features for the paid
                billing period and revert to Starter (Free) automatically if not
                renewed.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">
                3. Tax &amp; Accounting Disclaimer
              </h2>
              <p className="mt-1.5">
                Live foreign-exchange conversions, invoice sheets, and BIR CSV
                exports are provided as convenience bookkeeping tools and do not
                constitute formal tax or legal advice. Always verify filings
                with a certified accountant.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">
                4. Acceptable Use
              </h2>
              <p className="mt-1.5">
                Disposable email abuse, automated spam, or attempts to bypass
                account isolation or rate limits may result in immediate account
                suspension.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
