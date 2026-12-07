"use client";

import { Check, ShieldCheck, Sparkles, X } from "lucide-react";

interface UpgradeModalProps {
  open: boolean;
  onClose: () => void;
  reason?: string;
  proProductId?: string;
}

const PRO_BENEFITS = [
  "Unlimited international clients (USD, AUD, GBP, EUR)",
  "Unlimited monthly shifts, standup emails & client invoices",
  "Auto-Share formatted Google Drive standup docs directly to your boss",
  "Unlimited permanent standup history & verified client links",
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#11151F] shadow-2xl">
        <div className="flex items-start justify-between border-b border-white/[0.08] px-6 py-5">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              ShiftPulse Pro
            </div>
            <h2
              id="upgrade-modal-title"
              className="mt-2 text-xl font-bold text-white"
            >
              Unlock Unlimited Clients, Standups &amp; Tax Exports
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
            aria-label="Close upgrade modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 py-5">
          {reason && (
            <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-sm text-amber-200">
              {reason}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/[0.08] bg-[#0D1119] p-4">
            <div>
              <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Monthly
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="tabular-mono text-2xl font-bold text-white">
                  $9
                </span>
                <span className="text-xs text-slate-400">/ month</span>
              </div>
            </div>
            <div className="border-l border-white/[0.08] pl-4">
              <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-emerald-400">
                Annual
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                  Save 27%
                </span>
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="tabular-mono text-2xl font-bold text-white">
                  $79
                </span>
                <span className="text-xs text-slate-400">/ year</span>
              </div>
            </div>
          </div>

          <ul className="mt-5 space-y-2.5">
            {PRO_BENEFITS.map((benefit) => (
              <li
                key={benefit}
                className="flex items-start gap-2.5 text-sm text-slate-200"
              >
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-white/[0.08] pt-5">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>Billed securely via Polar.sh MoR</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/[0.08]"
              >
                Not now
              </button>
              <a
                href={checkoutHref}
                className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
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
