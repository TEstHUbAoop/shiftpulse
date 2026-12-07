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
  "Auto-Share formatted Google Drive standup docs directly to your boss",
  "Unlimited standup history & verified client links",
  "1-click Quarterly BIR / Tax CSV ledger exports with live FX",
  "Priority Resend email dispatch & printable Wise/SWIFT invoices",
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
    >
      <div className="w-full max-w-lg rounded-lg border border-[#E4E7EC] bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-[#E4E7EC] px-6 py-5">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#ABEFC6] bg-[#ECFDF3] px-2.5 py-0.5 text-xs font-semibold text-[#067647]">
              <Sparkles className="h-3.5 w-3.5" />
              ShiftPulse Pro
            </div>
            <h2
              id="upgrade-modal-title"
              className="mt-2 text-xl font-bold text-[#101828]"
            >
              Upgrade for Multi-Client Automation &amp; Tax Exports
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-[#475467] transition hover:bg-[#F8F9FA] hover:text-[#101828]"
            aria-label="Close upgrade modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 py-5">
          {reason && (
            <div className="mb-4 rounded-md border border-[#FEDF89] bg-[#FFFAEB] px-3.5 py-2.5 text-sm text-[#B54708]">
              {reason}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 rounded-md border border-[#E4E7EC] bg-[#F8F9FA] p-4">
            <div>
              <div className="text-xs font-medium uppercase tracking-wider text-[#475467]">
                Monthly
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="tabular-mono text-2xl font-bold text-[#101828]">
                  $9
                </span>
                <span className="text-xs text-[#475467]">/ month</span>
              </div>
            </div>
            <div className="border-l border-[#E4E7EC] pl-4">
              <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-[#067647]">
                Annual
                <span className="rounded bg-[#ECFDF3] px-1.5 py-0.5 text-[10px] font-semibold">
                  Save 27%
                </span>
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="tabular-mono text-2xl font-bold text-[#101828]">
                  $79
                </span>
                <span className="text-xs text-[#475467]">/ year</span>
              </div>
            </div>
          </div>

          <ul className="mt-5 space-y-2.5">
            {PRO_BENEFITS.map((benefit) => (
              <li
                key={benefit}
                className="flex items-start gap-2.5 text-sm text-[#101828]"
              >
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#067647]" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#E4E7EC] pt-5">
            <div className="flex items-center gap-1.5 text-xs text-[#475467]">
              <ShieldCheck className="h-4 w-4 text-[#067647]" />
              <span>Billed securely via Polar.sh MoR</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-[#E4E7EC] bg-white px-4 py-2 text-sm font-medium text-[#475467] transition hover:bg-[#F8F9FA]"
              >
                Not now
              </button>
              <a
                href={checkoutHref}
                className="inline-flex items-center justify-center rounded-md bg-[#101828] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1D2939]"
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
