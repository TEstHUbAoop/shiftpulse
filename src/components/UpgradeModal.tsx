"use client";

import { Check, ShieldCheck, Sparkles, X } from "lucide-react";

interface UpgradeModalProps {
  open: boolean;
  onClose: () => void;
  reason?: string;
  proProductId?: string;
}

const PRO_BENEFITS = [
  "Unlimited international clients (Hourly, Daily, 15-Day, or Monthly)",
  "Automated boss standup emails on clock-out via Resend",
  "Auto-Share formatted Google Drive standup docs directly to your boss",
  "Unlimited monthly shifts, invoices & permanent standup archive",
  "1-click Quarterly BIR / Tax CSV ledger exports with live FX",
];

export function UpgradeModal({
  open,
  onClose,
  reason,
  proProductId,
}: UpgradeModalProps) {
  if (!open) return null;

  const productId =
    proProductId || process.env.NEXT_PUBLIC_POLAR_PRO_PRODUCT_ID || "";
  const checkoutHref = productId
    ? `/api/checkout?products=${encodeURIComponent(productId)}`
    : "/api/checkout";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="executive-hero-bg flex items-start justify-between px-6 py-5 text-white">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              ShiftPulse Pro
            </div>
            <h2
              id="upgrade-modal-title"
              className="mt-2 text-xl font-bold text-white"
            >
              Unlock Full Client Automation &amp; Tax Exports
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            aria-label="Close upgrade modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 py-5">
          {reason && (
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
              {reason}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Monthly
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="tabular-mono text-2xl font-bold text-slate-900">
                  $9
                </span>
                <span className="text-xs text-slate-500">/ month</span>
              </div>
            </div>
            <div className="border-l border-slate-200 pl-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
                Annual
                <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                  Save 27%
                </span>
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="tabular-mono text-2xl font-bold text-slate-900">
                  $79
                </span>
                <span className="text-xs text-slate-500">/ year</span>
              </div>
            </div>
          </div>

          <ul className="mt-5 space-y-2.5">
            {PRO_BENEFITS.map((benefit) => (
              <li
                key={benefit}
                className="flex items-start gap-2.5 text-sm text-slate-800"
              >
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-200 pt-5">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Billed securely via Polar.sh</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Not now
              </button>
              <a
                href={checkoutHref}
                className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
              >
                Upgrade to Pro
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
