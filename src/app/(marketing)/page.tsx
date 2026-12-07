import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  Check,
  FileText,
  Mail,
  Receipt,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { LandingInteractiveDemo } from "@/components/LandingInteractiveDemo";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Clock in against your client's timezone",
    body: "Live Manila-to-client clocks keep office hours visible while server-side timestamps protect every minute you work.",
  },
  {
    step: "02",
    title: "Auto-deliver proof-of-work on clock-out",
    body: "One click emails your deliverables and a no-login verification link straight to your client — and optionally shares a Google Doc.",
  },
  {
    step: "03",
    title: "Generate invoices & quarterly BIR ledgers",
    body: "Convert unbilled shifts into printable USD/AUD/GBP/EUR invoices with live Frankfurter FX to PHP, your TIN, and CSV tax exports.",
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
    q: "Does ShiftPulse take screenshots or record my webcam?",
    a: "Never. ShiftPulse is built on async proof-of-work: verified server timestamps, completed deliverable checklists, and automated standup emails sent to your client when you clock out.",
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
    q: "What is included in Free vs Pro?",
    a: "Starter ($0) includes 1 client, 10 shifts/month, 5 auto-standup emails/month, 2 invoices/month, and 14-day history. Pro ($9/mo or $79/yr) unlocks unlimited clients, unlimited shifts and emails, Google Drive auto-share, unlimited history, and BIR CSV exports.",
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
          "Async proof-of-work shift timer, automated boss standup email dispatcher, multi-timezone overlap planner, and cross-border USD/AUD/GBP to PHP invoice & BIR tax ledger.",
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
    <div className="min-h-screen bg-[#FAFAFB] text-[#101828]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#EAECF0] bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark size="sm" />
            <span className="font-heading text-[15px] font-bold tracking-tight text-[#101828]">
              ShiftPulse
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-[13px] font-medium text-[#475467] md:flex">
            <a href="#preview" className="transition hover:text-[#101828]">
              Product
            </a>
            <a href="#workflow" className="transition hover:text-[#101828]">
              How it works
            </a>
            <a href="#pricing" className="transition hover:text-[#101828]">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="rounded-lg px-3.5 py-2 text-[13px] font-medium text-[#344054] transition hover:bg-[#F2F4F7]"
            >
              Sign in
            </Link>
            <Link
              href="/login?mode=signup"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#101828] px-3.5 py-2 text-[13px] font-semibold text-white shadow-[0_1px_2px_rgba(16,24,40,0.12)] transition hover:bg-[#1D2939]"
            >
              Get started
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="swiss-grid-bg border-b border-[#EAECF0]">
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-6 lg:pb-24 lg:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#EAECF0] bg-white px-3.5 py-1 text-xs font-medium text-[#475467] shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#12B76A]" />
              Async proof-of-work &amp; cross-border ledger for remote professionals
            </div>

            <h1 className="mt-6 text-4xl font-bold tracking-[-0.035em] text-[#101828] sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
              Accountability without spyware. Invoicing without spreadsheets.
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#475467] sm:text-[17px]">
              ShiftPulse replaces invasive screen trackers with automated client
              standup reports, multi-timezone scheduling, and BIR-ready
              multi-currency ledgers built for international contractors.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/login?mode=signup"
                className="inline-flex items-center gap-2 rounded-lg bg-[#101828] px-5 py-3 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(16,24,40,0.14)] transition hover:bg-[#1D2939]"
              >
                Start free account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#pricing"
                className="inline-flex items-center rounded-lg border border-[#D0D5DD] bg-white px-5 py-3 text-sm font-semibold text-[#344054] shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition hover:bg-[#F9FAFB]"
              >
                View pricing
              </a>
            </div>
          </div>

          <div id="preview" className="mx-auto mt-14 max-w-5xl">
            <LandingInteractiveDemo />
          </div>
        </div>
      </section>

      {/* 3-Step Workflow */}
      <section id="workflow" className="bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-xl">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#667085]">
              How it works
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#101828] sm:text-3xl">
              From clock-in to paid invoice in one continuous ledger.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 divide-y divide-[#EAECF0] rounded-xl border border-[#EAECF0] bg-[#FAFAFB] md:grid-cols-3 md:divide-x md:divide-y-0">
            {WORKFLOW_STEPS.map((item) => (
              <div key={item.step} className="p-6 sm:p-7">
                <div className="tabular-mono text-xs font-semibold text-[#175CD3]">
                  {item.step}
                </div>
                <h3 className="mt-3 text-base font-bold text-[#101828]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#475467]">
                  {item.body}
                </p>
              </div>
            ))}
          </div>

          {/* Feature Grid */}
          <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.title}
                  className="surface-card rounded-xl p-6"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#EAECF0] bg-[#FAFAFB] text-[#101828]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="mt-4 text-[15px] font-bold text-[#101828]">
                    {cap.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#475467]">
                    {cap.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section
        id="pricing"
        className="border-t border-[#EAECF0] bg-[#FAFAFB] py-16 lg:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-xl text-center">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#667085]">
              Pricing
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#101828] sm:text-3xl">
              Start free with your first client. Upgrade as you grow.
            </h2>
          </div>

          <div className="mx-auto mt-10 grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-2">
            {/* Free */}
            <div className="surface-card flex flex-col justify-between rounded-2xl p-7">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#667085]">
                  Starter
                </div>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="tabular-mono text-4xl font-bold text-[#101828]">
                    $0
                  </span>
                  <span className="text-sm text-[#667085]">/ forever</span>
                </div>
                <p className="mt-2 text-sm text-[#475467]">
                  Everything you need to run verified shifts for one
                  international client.
                </p>

                <ul className="mt-6 space-y-3 text-sm text-[#344054]">
                  {[
                    "1 international client (single-client workspace)",
                    "Up to 10 tracked shifts & 5 auto-standup emails / month",
                    "Up to 2 client invoices / month",
                    "Public no-login /standup/[token] links (14-day history)",
                    "24-hour multi-timezone overlap matrix",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#067647]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/login?mode=signup"
                className="mt-8 block rounded-lg border border-[#D0D5DD] bg-white px-4 py-2.5 text-center text-sm font-semibold text-[#101828] shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition hover:bg-[#F9FAFB]"
              >
                Create free account
              </Link>
            </div>

            {/* Pro */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#101828] bg-[#101828] p-7 text-white shadow-[0_12px_32px_-8px_rgba(16,24,40,0.22)]">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#98A2B3]">
                    Pro
                  </span>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-[#A6F4C5]">
                    $79/yr saves 27%
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="tabular-mono text-4xl font-bold text-white">
                    $9
                  </span>
                  <span className="text-sm text-[#98A2B3]">/ month</span>
                </div>
                <p className="mt-2 text-sm text-[#D0D5DD]">
                  Built for multi-client contractors who want automated Google
                  Drive archives and quarterly tax exports.
                </p>

                <ul className="mt-6 space-y-3 text-sm text-[#EAECF0]">
                  {[
                    "Unlimited international clients (USD, AUD, GBP, EUR)",
                    "Unlimited shifts, auto-standup emails & client invoices",
                    "Auto-create & share Google Drive standup docs to boss email",
                    "Unlimited permanent standup & shift archive",
                    "1-click Quarterly BIR / Tax CSV export with live FX rates",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#6CE9A6]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/login?mode=signup"
                className="mt-8 block rounded-lg bg-white px-4 py-2.5 text-center text-sm font-semibold text-[#101828] transition hover:bg-[#F2F4F7]"
              >
                Start with Pro
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section for Users & Search Engines */}
      <section className="border-t border-[#EAECF0] bg-white py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="text-center">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#667085]">
              Questions
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#101828]">
              Frequently asked questions
            </h2>
          </div>

          <div className="mt-10 divide-y divide-[#EAECF0] rounded-xl border border-[#EAECF0] bg-[#FAFAFB]">
            {FAQS.map((item) => (
              <div key={item.q} className="p-6">
                <h3 className="text-sm font-bold text-[#101828]">{item.q}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#475467]">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#EAECF0] bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[#667085] sm:px-6">
          <div className="flex items-center gap-2">
            <BrandMark size="sm" />
            <span className="font-semibold text-[#101828]">ShiftPulse</span>
            <span>· Async Proof-of-Work &amp; Cross-Border Ledger</span>
          </div>
          <span>Global billing &amp; VAT handled by Polar.sh</span>
        </div>
      </footer>
    </div>
  );
}
