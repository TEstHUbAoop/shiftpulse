import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  Check,
  FileText,
  Mail,
  Receipt,
  ShieldCheck,
} from "lucide-react";
import { LandingInteractiveDemo } from "@/components/LandingInteractiveDemo";

const FEATURES = [
  {
    icon: Mail,
    title: "1-Click Automated Boss Standups",
    description:
      "End your shift and ShiftPulse automatically emails your verified deliverable summary and no-login proof-of-work link straight to your client's inbox.",
  },
  {
    icon: FileText,
    title: "Optional Google Drive Auto-Share",
    description:
      "Pro users can automatically generate formatted standup docs inside a ShiftPulse Reports folder and share them directly with the client's email.",
  },
  {
    icon: CalendarClock,
    title: "24-Hour Timezone Overlap Matrix",
    description:
      "Compare Manila (PHT) against New York, Los Angeles, London, and Melbourne simultaneously. Click any golden overlap hour to copy a meeting invite.",
  },
  {
    icon: Receipt,
    title: "Cross-Border Invoices & BIR Tax Ledger",
    description:
      "Convert unbilled shifts into printable USD/AUD/GBP/EUR invoices with live Frankfurter FX to PHP, your TIN, Wise/SWIFT instructions, and 1-click CSV export.",
  },
];

export default function MarketingLandingPage() {
  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#101828]">
      {/* Top Navigation */}
      <header className="border-b border-[#E4E7EC] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#101828] text-xs font-bold text-white">
              SP
            </div>
            <span className="font-heading text-base font-bold tracking-tight text-[#101828]">
              ShiftPulse
            </span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-[#475467] md:flex">
            <a href="#demo" className="hover:text-[#101828]">
              Live Demo
            </a>
            <a href="#features" className="hover:text-[#101828]">
              Features
            </a>
            <a href="#pricing" className="hover:text-[#101828]">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="rounded-md border border-[#E4E7EC] bg-white px-3.5 py-2 text-xs font-semibold text-[#101828] transition hover:bg-[#F8F9FA]"
            >
              Sign in
            </Link>
            <Link
              href="/login?mode=signup"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#101828] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#1D2939]"
            >
              Start Free
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 lg:pt-20">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#ABEFC6] bg-[#ECFDF3] px-3 py-1 text-xs font-semibold text-[#067647]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Zero Spyware · Built for Global Remote Workers &amp; VAs
          </div>
          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-[#101828] sm:text-5xl">
            Async Proof-of-Work &amp; Cross-Border Ledger for International Clients.
          </h1>
          <p className="mt-5 text-base leading-relaxed text-[#475467] sm:text-lg">
            Replace invasive screenshot trackers with trust-first shift logs.
            Track multi-timezone hours, automatically email verified standups to
            your boss the second you clock out, and turn shifts into BIR-ready
            invoices with live FX conversion.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/login?mode=signup"
              className="inline-flex items-center gap-2 rounded-md bg-[#101828] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#1D2939]"
            >
              Create Free Account
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#pricing"
              className="inline-flex items-center rounded-md border border-[#E4E7EC] bg-white px-5 py-3 text-sm font-semibold text-[#101828] transition hover:bg-[#F8F9FA]"
            >
              Compare Free vs Pro
            </a>
          </div>
        </div>

        {/* Interactive Demo */}
        <div id="demo" className="mt-12">
          <LandingInteractiveDemo />
        </div>
      </section>

      {/* Features Grid */}
      <section
        id="features"
        className="border-y border-[#E4E7EC] bg-white py-16"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <div className="text-xs font-bold uppercase tracking-widest text-[#175CD3]">
              Swiss-Grid Precision
            </div>
            <h2 className="mt-2 text-2xl font-bold text-[#101828] sm:text-3xl">
              Everything remote contractors need to build executive trust.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-lg border border-[#E4E7EC] bg-[#F8F9FA]/50 p-6"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-md border border-[#E4E7EC] bg-white text-[#101828]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-[#101828]">
                    {f.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#475467]">
                    {f.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-[#101828] sm:text-3xl">
            Simple, transparent USD pricing
          </h2>
          <p className="mt-2 text-sm text-[#475467]">
            Start free with your first client. Upgrade when you scale to
            multiple international clients.
          </p>
        </div>

        <div className="mx-auto mt-10 grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-2">
          {/* Free Tier */}
          <div className="flex flex-col justify-between rounded-lg border border-[#E4E7EC] bg-white p-7">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#475467]">
                Starter
              </div>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="tabular-mono text-4xl font-extrabold text-[#101828]">
                  $0
                </span>
                <span className="text-sm text-[#475467]">/ forever</span>
              </div>
              <p className="mt-2 text-xs text-[#475467]">
                Perfect for solo remote workers serving one international client.
              </p>

              <ul className="mt-6 space-y-3 text-sm text-[#101828]">
                {[
                  "1 active international client",
                  "Persistent live shift timer & world clocks",
                  "Auto-Email boss standups via Resend",
                  "Public no-login /standup/[token] links (14-day history)",
                  "24-Hour multi-timezone overlap matrix",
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
              className="mt-8 block rounded-md border border-[#E4E7EC] bg-[#F8F9FA] px-4 py-2.5 text-center text-sm font-semibold text-[#101828] transition hover:bg-[#E4E7EC]/60"
            >
              Get Started Free
            </Link>
          </div>

          {/* Pro Tier */}
          <div className="flex flex-col justify-between rounded-lg border-2 border-[#101828] bg-white p-7">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#067647]">
                  ShiftPulse Pro
                </span>
                <span className="rounded-full border border-[#ABEFC6] bg-[#ECFDF3] px-2.5 py-0.5 text-[11px] font-semibold text-[#067647]">
                  $79/yr saves 27%
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="tabular-mono text-4xl font-extrabold text-[#101828]">
                  $9
                </span>
                <span className="text-sm text-[#475467]">/ month</span>
              </div>
              <p className="mt-2 text-xs text-[#475467]">
                For multi-client remote professionals, agencies, and executive VAs.
              </p>

              <ul className="mt-6 space-y-3 text-sm text-[#101828]">
                {[
                  "Unlimited international clients (USD, AUD, GBP, EUR)",
                  "Auto-Share formatted Google Drive standup docs to boss email",
                  "Unlimited standup & proof-of-work archive",
                  "1-Click Quarterly BIR / Tax CSV ledger export with live FX",
                  "Printable client invoice sheets with TIN & Wise/SWIFT details",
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
              className="mt-8 block rounded-md bg-[#101828] px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-[#1D2939]"
            >
              Start Pro via Polar.sh
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E4E7EC] bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[#475467] sm:px-6">
          <span>
            © {new Date().getFullYear()} ShiftPulse. Async Proof-of-Work &amp;
            Cross-Border Ledger.
          </span>
          <span>Zero Spyware · Payments &amp; Global VAT by Polar.sh</span>
        </div>
      </footer>
    </div>
  );
}
