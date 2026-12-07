import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  Check,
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

const COMPARISON_ROWS = [
  {
    feature: "Screen & webcam surveillance",
    legacy: "Takes random desktop screenshots every 10 mins — leaks NDAs & banking",
    shiftpulse: "Zero screenshots, zero webcam, zero keyloggers. NDA-safe by design.",
  },
  {
    feature: "Software installation",
    legacy: "Heavy background .exe spyware that drains battery & slows your laptop",
    shiftpulse: "100% cloud web app (optional 1-click PWA). Persists server-side even if tab closes.",
  },
  {
    feature: "Client end-of-day updates",
    legacy: "Manual Slack messages & copy-pasting timesheets every night",
    shiftpulse: "1-click automated email + verified no-login /standup link + optional Google Doc.",
  },
  {
    feature: "Cross-border PHP / BIR tax ledger",
    legacy: "Not included — requires messy Excel sheets & manual FX lookups",
    shiftpulse: "Live Frankfurter FX (USD/AUD/GBP/EUR → PHP) + TIN invoices + 1-click BIR CSV.",
  },
  {
    feature: "Multi-timezone scheduling",
    legacy: "No overlap matrix — constant timezone math errors",
    shiftpulse: "24-hour visual Manila vs US/UK/AU overlap grid with 1-click meeting invites.",
  },
];

const SECURITY_PILLARS = [
  {
    icon: ShieldCheck,
    title: "Zero Spyware Guarantee",
    body: "No screen capture, no mouse-jiggle penalties, no keystroke logging. You prove work through deliverables and immutable server timestamps.",
  },
  {
    icon: Lock,
    title: "Strict Row-Level Isolation",
    body: "Every client, shift, TIN, and invoice is isolated in PostgreSQL via Supabase Row-Level Security. Public standup links never expose private billing data.",
  },
  {
    icon: Globe,
    title: "No Background .exe Required",
    body: "Runs cleanly in Chrome, Safari, Edge, or mobile. Shift timers live on our server so closing your browser or switching laptops never loses a second.",
  },
  {
    icon: Receipt,
    title: "Polar.sh Merchant of Record",
    body: "All subscriptions, global VAT, and card security are handled by Polar.sh. ShiftPulse never sees or stores your credit card details.",
  },
];

const CAPABILITIES = [
  {
    icon: Mail,
    title: "Automated client standup emails",
    description:
      "Your client receives a clean, timestamped deliverable summary the moment you end a shift — without chasing you on Slack.",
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
    q: "Do I need to download a desktop app that runs in the background?",
    a: "No. ShiftPulse is a 100% browser-based cloud app with zero background spyware. When you click Clock In, your start timestamp is saved on our secure PostgreSQL server — so even if you close the tab or restart your laptop, your elapsed shift time stays accurate to the second.",
  },
  {
    q: "Does ShiftPulse take screenshots or record my webcam?",
    a: "Never. Unlike legacy tools like Time Doctor, Hubstaff, or Timeproof, ShiftPulse protects your privacy and your clients' NDAs by using verified timestamps, checked deliverables, and automated standup reports instead of surveillance.",
  },
  {
    q: "How do international clients view my standup reports?",
    a: "When you end a shift, ShiftPulse emails your client a formatted summary with a unique public /standup/[token] link. They can inspect your hours, deliverables, and handoff notes with zero login required.",
  },
  {
    q: "How does the Philippine BIR / cross-border tax ledger work?",
    a: "Every invoice automatically fetches live USD, AUD, GBP, or EUR to PHP exchange rates from the Frankfurter FX API and stores the converted PHP income alongside your TIN for 1-click quarterly CSV export on Pro.",
  },
  {
    q: "What is included in Starter (Free) vs Pro?",
    a: "Starter ($0) includes 1 client (hourly, daily, 15-day, or monthly rate), 10 shifts/month, manual copyable /standup links, 2 invoices/month, and 14-day history. Pro ($9/mo or $79/yr) unlocks unlimited clients, automated boss standup emails on clock-out, Google Drive auto-share, unlimited shifts & archive, and 1-click BIR CSV exports.",
  },
];

export default function MarketingLandingPage() {
  const siteUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "https://shiftpulse.vercel.app"
  ).replace(/\/$/, "");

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
          "Async proof-of-work shift timer without spyware, automated boss standup email dispatcher, multi-timezone overlap planner, and cross-border USD/AUD/GBP to PHP invoice & BIR tax ledger.",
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
    <div className="min-h-screen bg-[#090B10] text-slate-100">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#090B10]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark size="sm" />
            <span className="font-heading text-[15px] font-bold tracking-tight text-white">
              ShiftPulse
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-[13px] font-medium text-slate-400 md:flex">
            <a href="#preview" className="transition hover:text-white">
              Product
            </a>
            <a href="#compare" className="transition hover:text-white">
              Why ShiftPulse
            </a>
            <a href="#security" className="transition hover:text-white">
              Security
            </a>
            <a href="#pricing" className="transition hover:text-white">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="rounded-lg px-3.5 py-2 text-[13px] font-medium text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
            >
              Sign in
            </Link>
            <Link
              href="/login?mode=signup"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-[13px] font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              Get started
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="obsidian-grid-bg border-b border-white/[0.08]">
        <div className="mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 lg:pb-24 lg:pt-24">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Zero Spyware · Built for Global Remote Workers &amp; Executive VAs
            </div>

            <h1 className="mt-6 text-4xl font-bold tracking-[-0.035em] text-white sm:text-5xl lg:text-[58px] lg:leading-[1.06]">
              Proof-of-work without spyware. Invoicing without spreadsheets.
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-[17px]">
              Replace invasive screenshot trackers with automated executive
              standup reports, live Manila-to-client timezone planning, and
              BIR-ready cross-border USD/AUD/GBP ledgers — 100% in your browser.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/login?mode=signup"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                Start free workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#compare"
                className="inline-flex items-center rounded-lg border border-white/15 bg-white/[0.03] px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/[0.08]"
              >
                Compare vs legacy trackers
              </a>
            </div>
          </div>

          <div id="preview" className="mx-auto mt-14 max-w-5xl">
            <LandingInteractiveDemo />
          </div>
        </div>
      </section>

      {/* Legacy Spyware Cons vs ShiftPulse */}
      <section id="compare" className="border-b border-white/[0.08] py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Why remote professionals switch
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Old screenshot trackers break trust. ShiftPulse builds it.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Legacy tools like Timeproof, Time Doctor, and Hubstaff treat
              skilled remote talent like factory workers — capturing private
              screens while still leaving you to manually write standups and
              calculate PHP taxes.
            </p>
          </div>

          <div className="mt-10 overflow-hidden rounded-2xl border border-white/10 bg-[#11151F]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#0D1119] text-xs font-semibold uppercase tracking-wider text-slate-400">
                    <th className="px-6 py-4">Category</th>
                    <th className="px-6 py-4 text-red-400">
                      Old Trackers (Timeproof / Hubstaff)
                    </th>
                    <th className="px-6 py-4 text-emerald-400">
                      ShiftPulse (Trust-First)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature} className="hover:bg-white/[0.02]">
                      <td className="px-6 py-4 font-semibold text-white">
                        {row.feature}
                      </td>
                      <td className="px-6 py-4 text-slate-400">
                        <div className="flex items-start gap-2">
                          <X className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                          <span>{row.legacy}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-200">
                        <div className="flex items-start gap-2">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                          <span>{row.shiftpulse}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities + Security Architecture */}
      <section id="security" className="border-b border-white/[0.08] bg-[#0C0F17] py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-wider text-sky-400">
              Security, Privacy &amp; Automation
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Engineered to protect your privacy and your client&apos;s NDAs.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {SECURITY_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="surface-card rounded-xl p-5"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-emerald-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="mt-4 text-sm font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">
                    {item.body}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div key={cap.title} className="surface-card rounded-xl p-6">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-sky-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="mt-4 text-[15px] font-bold text-white">
                    {cap.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                    {cap.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-b border-white/[0.08] py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-xl text-center">
            <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Pricing
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Start free with one client. Upgrade when you scale.
            </h2>
          </div>

          <div className="mx-auto mt-10 grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-2">
            {/* Free */}
            <div className="surface-card flex flex-col justify-between rounded-2xl p-7">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Starter
                </div>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="tabular-mono text-4xl font-bold text-white">
                    $0
                  </span>
                  <span className="text-sm text-slate-400">/ forever</span>
                </div>
                <p className="mt-2 text-sm text-slate-400">
                  Try ShiftPulse with your first international client.
                </p>

                <ul className="mt-6 space-y-3 text-sm text-slate-300">
                  {[
                    "1 client (Hourly, Daily, 15-Day, or Monthly rate)",
                    "Up to 10 tracked shifts & 2 invoices / month",
                    "Public /standup/[token] link (manual copy · 14-day history)",
                    "24-hour multi-timezone overlap matrix",
                    "Zero spyware & server-side shift persistence",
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
                className="mt-8 block rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-white/[0.1]"
              >
                Create free account
              </Link>
            </div>

            {/* Pro */}
            <div className="flex flex-col justify-between rounded-2xl border border-emerald-500/40 bg-gradient-to-b from-[#131D29] to-[#0F141E] p-7 shadow-[0_16px_48px_-12px_rgba(16,185,129,0.2)]">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                    ShiftPulse Pro
                  </span>
                  <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                    $79/yr saves 27%
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="tabular-mono text-4xl font-bold text-white">
                    $9
                  </span>
                  <span className="text-sm text-slate-400">/ month</span>
                </div>
                <p className="mt-2 text-sm text-slate-300">
                  Built for multi-client contractors who want full automation
                  and tax-ready ledgers.
                </p>

                <ul className="mt-6 space-y-3 text-sm text-slate-200">
                  {[
                    "Unlimited international clients (USD, AUD, GBP, EUR)",
                    "Unlimited shifts, auto-standup emails & client invoices",
                    "Auto-create & share Google Drive standup docs to boss email",
                    "Unlimited permanent standup & shift archive",
                    "1-click Quarterly BIR / Tax CSV export with live FX rates",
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
                className="mt-8 block rounded-lg bg-emerald-500 px-4 py-2.5 text-center text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                Start with Pro
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="text-center">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Questions
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-white">
              Frequently asked questions
            </h2>
          </div>

          <div className="mt-10 divide-y divide-white/[0.08] rounded-2xl border border-white/10 bg-[#11151F]">
            {FAQS.map((item) => (
              <div key={item.q} className="p-6">
                <h3 className="text-sm font-bold text-white">{item.q}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.08] bg-[#07090D] py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-400 sm:px-6">
          <div className="flex items-center gap-2.5">
            <BrandMark size="sm" />
            <span className="font-semibold text-white">ShiftPulse</span>
            <span>· Async Proof-of-Work &amp; Cross-Border Ledger</span>
          </div>
          <span>Zero Spyware · Global billing &amp; VAT by Polar.sh</span>
        </div>
      </footer>
    </div>
  );
}
