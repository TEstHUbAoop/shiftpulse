import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  FileText,
  Globe,
  Lock,
  Mail,
  Receipt,
  ShieldCheck,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { LandingInteractiveDemo } from "@/components/LandingInteractiveDemo";
import { createClient } from "@/lib/supabase/server";

const COMPARISON_ROWS = [
  {
    feature: "Active presence & proof of work",
    legacy:
      "Takes random desktop screenshots every 10 minutes, exposing passwords, personal chats, and client NDAs.",
    shiftpulse:
      "15-min tamper-proof Active Presence Guard, server-locked SHA-256 shift records, and timestamped proof links (Docs, Loom, Figma, PRs).",
  },
  {
    feature: "Client reporting & inbox hygiene",
    legacy:
      "Forces managers to dig through hundreds of blurry screenshots or get spammed with messy manual daily emails.",
    shiftpulse:
      "AI-summarized standups plus automatic Weekly, 15-Day, or Monthly consolidated digests with a full day-by-day summary and 1-click Client Approval.",
  },
  {
    feature: "Fairness & zero-spyware privacy",
    legacy:
      "Easy to trick with mouse jigglers, while draining laptop battery with heavy background desktop surveillance apps.",
    shiftpulse:
      "100% cloud browser app (installable PWA). Server-anchored timers keep running even if tabs close — zero spyware, zero battery drain.",
  },
  {
    feature: "Global billing & retainer flexibility",
    legacy:
      "Rigid hourly-only timers that break on daily, bi-weekly, or monthly international contractor retainers.",
    shiftpulse:
      "Native Hourly, Daily, 15-Day, and Monthly rates in USD, AUD, GBP, and EUR with live dual-timezone client & worker timestamps.",
  },
  {
    feature: "Cross-border invoices & BIR tax ledger",
    legacy:
      "Not included. Forces contractors to build manual spreadsheets, invoices, and FX conversions every payday.",
    shiftpulse:
      "1-page executive PDF invoices with Wise/SWIFT/TIN details, live FX conversion to PHP, and 1-click BIR CSV tax exports.",
  },
];

const SECURITY_PILLARS = [
  {
    icon: ShieldCheck,
    title: "Zero Spyware Architecture",
    body: "No hidden webcam, no random screen capture, and no keystroke logging. Prove output transparently without risking client NDAs.",
  },
  {
    icon: Activity,
    title: "Fair to Both Client & Worker",
    body: "Periodic Pulse Check-ins attach immutable server timestamps and work links, then let clients approve shifts in one click.",
  },
  {
    icon: Lock,
    title: "Strict Row-Level Security",
    body: "Every client, shift, TIN, and invoice is isolated in PostgreSQL via Supabase RLS. Public standup links never expose private financials.",
  },
  {
    icon: Globe,
    title: "No Background .exe Needed",
    body: "Works in Chrome, Safari, Edge, or mobile. Payments and global VAT are processed securely by Polar.sh Merchant of Record.",
  },
];

const CAPABILITIES = [
  {
    icon: Mail,
    title: "Automated client standup emails",
    description:
      "On Pro, ending a shift automatically emails your formatted timeline, deliverables, and approval link straight to your client.",
  },
  {
    icon: FileText,
    title: "Google Drive report archive",
    description:
      "Automatically create formatted standup documents inside your ShiftPulse Reports folder and share them directly with your client.",
  },
  {
    icon: CalendarClock,
    title: "24-hour timezone overlap matrix",
    description:
      "Compare Manila against New York, Los Angeles, London, and Melbourne at a glance. Click any overlapping hour to copy a meeting invite.",
  },
  {
    icon: Receipt,
    title: "Cross-border invoicing & BIR CSV",
    description:
      "Lock in live FX rates when invoicing foreign clients, print Wise/SWIFT instructions, and export quarterly PHP income ledgers in one click.",
  },
];

const FAQS = [
  {
    q: "Does ShiftPulse take screenshots or record my webcam?",
    a: "Never. Unlike traditional desktop surveillance trackers, ShiftPulse protects your privacy and your clients' NDAs by using verified timestamps, Pulse Check-ins, and automated standup reports instead of screen monitoring.",
  },
  {
    q: "Do subscribers need to download a desktop app that runs in the background?",
    a: "No. ShiftPulse runs 100% in your browser with zero background spyware. Clicking Clock In saves your exact start timestamp on our PostgreSQL server, so closing the tab or restarting your computer never loses your elapsed shift time.",
  },
  {
    q: "Can I bill clients on Daily, 15-Day, or Monthly retainers instead of Hourly?",
    a: "Yes. When adding a client, choose Hourly, Daily, 15-Day (bi-weekly), or Monthly billing in USD, AUD, GBP, or EUR. ShiftPulse calculates earnings and invoices automatically.",
  },
  {
    q: "How does the Philippine BIR tax ledger work?",
    a: "Every invoice fetches live exchange rates from the Frankfurter FX API and stores your converted PHP income alongside your TIN. Pro subscribers export a clean quarterly CSV in one click.",
  },
  {
    q: "What is included in Starter (Free) vs Pro?",
    a: "Starter ($0) includes 1 client, up to 10 shifts and 2 invoices per month, manual copyable /standup links, and 14-day history. Pro ($9/mo or $79/yr) unlocks unlimited clients, automated boss standup emails on clock-out, Google Drive auto-share, unlimited shifts and archive, and 1-click BIR CSV exports.",
  },
];

export default async function MarketingLandingPage() {
  const siteUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "https://shiftpulse-drab.vercel.app"
  ).replace(/\/$/, "");

  let isLoggedIn = false;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    isLoggedIn = Boolean(user);
  } catch {
    isLoggedIn = false;
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "ShiftPulse",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        url: siteUrl,
        description:
          "Verified remote shift timer with Pulse Check-ins, 1-click client shift approval, automated boss standup emails, multi-timezone overlap matrix, and cross-border USD/AUD/GBP to PHP invoice and BIR tax ledger.",
        offers: [
          { "@type": "Offer", price: "0", priceCurrency: "USD", name: "Starter" },
          { "@type": "Offer", price: "9", priceCurrency: "USD", name: "Pro Monthly" },
          { "@type": "Offer", price: "79", priceCurrency: "USD", name: "Pro Annual" },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: FAQS.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: {
            "@type": "Answer",
            text: f.a,
          },
        })),
      },
    ],
  };

  return (
    <div className="min-h-screen bg-[#F3F5F8] text-[#0F172A]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Executive Navy Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0F172A]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <BrandMark size="md" />
            <span className="font-heading text-lg font-bold tracking-tight text-white">
              ShiftPulse
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-[13.5px] font-medium text-slate-300 md:flex">
            <a href="#preview" className="transition hover:text-white">
              Live Preview
            </a>
            <a href="#compare" className="transition hover:text-white">
              Why ShiftPulse
            </a>
            <a href="#security" className="transition hover:text-white">
              Trust &amp; Security
            </a>
            <a href="#pricing" className="transition hover:text-white">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {isLoggedIn ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-[13.5px] font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                Go to Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-lg px-3.5 py-2 text-[13.5px] font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
                >
                  Sign in
                </Link>
                <Link
                  href="/login?mode=signup"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-[13.5px] font-semibold text-slate-950 transition hover:bg-emerald-400"
                >
                  Get started
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Executive Navy Hero with Captivating Live Timer */}
      <section className="executive-hero-bg pb-20 pt-16 text-white lg:pb-24 lg:pt-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Verified Pulse Check-ins · Zero Spyware · Cross-Border Ledger
            </div>

            <h1 className="mt-6 text-4xl font-bold tracking-[-0.035em] text-white sm:text-5xl lg:text-[56px] lg:leading-[1.07]">
              Real proof of work for international clients. Zero spyware.
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-[17px]">
              Give overseas bosses a timestamped timeline of actual deliverables
              with 1-click shift approval, multi-timezone planning, and
              BIR-ready PHP invoicing. Runs cleanly in any browser.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {isLoggedIn ? (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
                >
                  Open My Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <Link
                  href="/login?mode=signup"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
                >
                  Start free workspace
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
              <a
                href="#compare"
                className="inline-flex items-center rounded-xl border border-white/20 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Compare vs old trackers
              </a>
            </div>
          </div>

          <div id="preview" className="mx-auto mt-14 max-w-5xl">
            <LandingInteractiveDemo />
          </div>
        </div>
      </section>

      {/* Comparison Section (Executive Obsidian Highlight + Crisp Comparison Matrix) */}
      <section id="compare" className="py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              Why teams switch from legacy trackers
            </div>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Fair to the client. Respectful to the remote worker.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              Traditional screenshot trackers invade privacy without proving
              real output. ShiftPulse replaces surveillance with tamper-locked
              proof of work, AI-polished weekly digests, and 1-click client
              approval.
            </p>
          </div>

          <div className="surface-card mt-12 overflow-hidden rounded-2xl">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="w-[24%] bg-slate-50/80 px-6 py-5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Capability
                    </th>
                    <th className="w-[36%] bg-slate-50/80 px-6 py-5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <span className="inline-flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-red-50 text-red-500 ring-1 ring-red-200/80">
                          <X className="h-3 w-3" />
                        </span>
                        Legacy Screenshot Trackers
                      </span>
                    </th>
                    <th className="w-[40%] bg-[#0B1220] px-6 py-5 text-white">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-xs font-bold tracking-tight text-white">
                          <BrandMark size="sm" />
                          ShiftPulse Proof-of-Work
                        </span>
                        <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-400/30">
                          Recommended
                        </span>
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {COMPARISON_ROWS.map((row) => (
                    <tr
                      key={row.feature}
                      className="transition hover:bg-slate-50/50"
                    >
                      <td className="px-6 py-5 align-top font-semibold text-slate-900">
                        {row.feature}
                      </td>
                      <td className="px-6 py-5 align-top text-[13.5px] leading-relaxed text-slate-500">
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-500 ring-1 ring-red-200/70">
                            <X className="h-3 w-3" />
                          </span>
                          <span>{row.legacy}</span>
                        </div>
                      </td>
                      <td className="border-l border-emerald-100 bg-emerald-50/30 px-6 py-5 align-top text-[13.5px] font-medium leading-relaxed text-slate-900">
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 ring-1 ring-emerald-300/70">
                            <Check className="h-3 w-3" />
                          </span>
                          <span>{row.shiftpulse}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Bottom Conversion Strip */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 bg-slate-50/80 px-6 py-4">
              <div className="text-xs text-slate-600">
                <span className="font-semibold text-slate-900">
                  Ready to upgrade client trust?
                </span>{" "}
                Start free in 60 seconds — no credit card or desktop spyware
                required.
              </div>
              <Link
                href={isLoggedIn ? "/dashboard" : "/login?mode=signup"}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                {isLoggedIn ? "Open My Dashboard" : "Start Free Workspace"}
                <ArrowRight className="h-3.5 w-3.5 text-emerald-400" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Security & Capabilities */}
      <section
        id="security"
        className="border-y border-slate-200 bg-white py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
              Security, Privacy &amp; Financial Clarity
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Built to protect your privacy and your client&apos;s NDAs.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {SECURITY_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F172A] text-emerald-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-sm font-bold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {item.body}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.title}
                  className="surface-card rounded-2xl p-6"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-900">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">
                    {cap.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {cap.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-xl text-center">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Transparent USD Pricing
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Start free with one client. Upgrade when you scale.
            </h2>
          </div>

          <div className="mx-auto mt-10 grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-2">
            {/* Free */}
            <div className="surface-card flex flex-col justify-between rounded-2xl p-8">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Starter
                </div>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="tabular-mono text-4xl font-bold text-slate-900">
                    $0
                  </span>
                  <span className="text-sm text-slate-500">/ forever</span>
                </div>
                <p className="mt-2 text-sm text-slate-600">
                  Test ShiftPulse with your first international client.
                </p>

                <ul className="mt-6 space-y-3 text-sm text-slate-700">
                  {[
                    "1 client (Hourly, Daily, 15-Day, or Monthly rate)",
                    "Up to 10 tracked shifts & 2 invoices per month",
                    "Verified Pulse Check-ins & 1-click Client Approval",
                    "Public /standup link (manual copy, 14-day history)",
                    "24-hour multi-timezone overlap matrix",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/login?mode=signup"
                className="mt-8 block rounded-xl border border-slate-300 bg-white px-4 py-3 text-center text-sm font-bold text-slate-900 transition hover:bg-slate-50"
              >
                Create free account
              </Link>
            </div>

            {/* Pro */}
            <div className="pro-hero-bg relative flex flex-col justify-between overflow-hidden rounded-2xl p-8 text-white ring-1 ring-emerald-400/30">
              <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-emerald-400 via-sky-400 to-emerald-300" />
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-400">
                    ShiftPulse Pro
                  </span>
                  <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                    Most Popular · Save 27%
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="tabular-mono text-4xl font-bold text-white">
                    $9
                  </span>
                  <span className="text-sm text-slate-300">/ month</span>
                </div>
                <p className="mt-2 text-sm text-slate-300">
                  Full automation for multi-client contractors and remote
                  specialists.
                </p>

                <ul className="mt-6 space-y-3 text-sm text-slate-200">
                  {[
                    "Unlimited international clients (USD, AUD, GBP, EUR)",
                    "Automated boss standup emails on clock-out",
                    "Auto-create & share Google Drive standup docs",
                    "Unlimited shifts, invoices & permanent report archive",
                    "1-click Quarterly BIR / Tax CSV export with live FX",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/login?mode=signup"
                className="mt-8 block rounded-xl bg-emerald-500 px-4 py-3 text-center text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
              >
                Start with Pro
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-slate-200 bg-white py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="text-center">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Questions
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              Frequently asked questions
            </h2>
          </div>

          <div className="mt-10 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-[#F8FAFC]">
            {FAQS.map((item) => (
              <div key={item.q} className="p-6">
                <h3 className="text-sm font-bold text-slate-900">{item.q}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#0F172A] py-8 text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs sm:px-6">
          <div className="flex items-center gap-2.5">
            <BrandMark size="sm" />
            <span className="font-bold text-white">ShiftPulse</span>
            <span>· Async Proof-of-Work &amp; Cross-Border Ledger</span>
          </div>
          <span>Zero Spyware · Global billing &amp; VAT by Polar.sh</span>
        </div>
      </footer>
    </div>
  );
}
