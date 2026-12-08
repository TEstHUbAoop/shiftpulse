"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Maximize2,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { getPaymentConfig, submitPaymentRequest } from "@/actions/payments";
import {
  DEFAULT_MAINTENANCE_NOTE,
  type PaymentConfig,
  type PaymentRequestRow,
} from "@/types/support";

interface UpgradeModalProps {
  open: boolean;
  onClose: () => void;
  reason?: string;
  proProductId?: string;
}

const PRO_BENEFITS = [
  "Unlimited international clients (Hourly, Daily, 15-Day, or Monthly)",
  "Automatic weekly, 15-day, or monthly consolidated client email digests",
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
  const [config, setConfig] = useState<PaymentConfig>({
    polarLive: false,
    instructions: "",
    paymentLink: "",
    qrUrl: "",
    maintenanceNote: DEFAULT_MAINTENANCE_NOTE,
  });
  const [latestRequest, setLatestRequest] = useState<PaymentRequestRow | null>(
    null
  );
  const [plan, setPlan] = useState<"monthly" | "yearly">("monthly");
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [method, setMethod] = useState("GCash / Bank / Wise");
  const [reference, setReference] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [qrExpanded, setQrExpanded] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    setStatusMsg(null);
    getPaymentConfig().then((res) => {
      if (res.success && res.data) {
        setConfig(res.data.config);
        setLatestRequest(res.data.latest);
      }
    });
  }, [open]);

  if (!open) return null;

  const productId =
    proProductId || process.env.NEXT_PUBLIC_POLAR_PRO_PRODUCT_ID || "";
  const checkoutHref = productId
    ? `/api/checkout?products=${encodeURIComponent(productId)}`
    : "/api/checkout";

  function handleSubmitManualPayment(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);

    if (!agreedTerms) {
      setStatusMsg({
        type: "error",
        text: "Please check the privacy & security agreement box before submitting.",
      });
      return;
    }

    startTransition(async () => {
      const res = await submitPaymentRequest({
        plan,
        method,
        reference,
        proofUrl,
        agreed: true,
      });

      if (!res.success) {
        setStatusMsg({
          type: "error",
          text: res.error ?? "Could not submit payment request.",
        });
        return;
      }

      setReference("");
      setProofUrl("");
      setStatusMsg({
        type: "success",
        text: "Thank you! Your payment reference has been sent to the founder for verification. Your Pro access activates immediately upon approval.",
      });
      const updated = await getPaymentConfig();
      if (updated.success && updated.data) {
        setLatestRequest(updated.data.latest);
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="executive-hero-bg flex shrink-0 items-start justify-between px-6 py-5 text-white">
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

        <div className="space-y-4 overflow-y-auto px-6 py-5">
          {reason && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
              {reason}
            </div>
          )}

          {/* Plan Selector */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setPlan("monthly")}
              className={`rounded-xl border p-3.5 text-left transition ${
                plan === "monthly"
                  ? "border-slate-900 bg-slate-50 ring-1 ring-slate-900"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Monthly
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="tabular-mono text-2xl font-bold text-slate-900">
                  $9
                </span>
                <span className="text-xs text-slate-500">/ month</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setPlan("yearly")}
              className={`rounded-xl border p-3.5 text-left transition ${
                plan === "yearly"
                  ? "border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-600"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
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
            </button>
          </div>

          <ul className="space-y-2">
            {PRO_BENEFITS.map((benefit) => (
              <li
                key={benefit}
                className="flex items-start gap-2 text-xs text-slate-700"
              >
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>

          {/* Mandatory Privacy & Security Agreement */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={agreedTerms}
                onChange={(e) => setAgreedTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600"
              />
              <span>
                I confirm I have reviewed ShiftPulse&apos;s{" "}
                <Link
                  href="/privacy"
                  target="_blank"
                  className="font-semibold text-slate-900 underline"
                >
                  Privacy &amp; Security Policy
                </Link>{" "}
                and{" "}
                <Link
                  href="/terms"
                  target="_blank"
                  className="font-semibold text-slate-900 underline"
                >
                  Terms of Service
                </Link>
                . I understand my workspace is protected by Supabase Row-Level
                Security and encrypted HTTPS transport.
              </span>
            </label>
          </div>

          {config.polarLive ? (
            <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>Billed securely via Polar.sh</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Not now
                </button>
                <a
                  href={agreedTerms ? checkoutHref : undefined}
                  onClick={(e) => {
                    if (!agreedTerms) {
                      e.preventDefault();
                      setStatusMsg({
                        type: "error",
                        text: "Please agree to the Privacy & Security terms above to continue to checkout.",
                      });
                    }
                  }}
                  className={`inline-flex items-center justify-center rounded-lg px-4 py-2 text-xs font-semibold text-white shadow-sm transition ${
                    agreedTerms
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "cursor-not-allowed bg-slate-400"
                  }`}
                >
                  Continue to Checkout
                </a>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5 rounded-xl border border-sky-200 bg-sky-50/50 p-4">
              <div className="flex items-start gap-2.5 text-xs text-slate-700">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div>
                  <div className="font-bold text-slate-900">
                    Temporary Direct Payment (Platform Upgrade Notice)
                  </div>
                  <p className="mt-1 leading-relaxed text-slate-600">
                    {config.maintenanceNote}
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline"
                  >
                    <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                    Have a question? Use the &ldquo;Message us&rdquo; button at
                    the bottom-right anytime.
                  </button>
                </div>
              </div>

              {latestRequest?.status === "pending" ? (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <div className="font-bold">Payment awaiting approval</div>
                    <p className="mt-0.5">
                      Reference{" "}
                      <span className="font-mono font-semibold">
                        {latestRequest.reference}
                      </span>{" "}
                      ({latestRequest.plan} plan) is in review. Your Pro access
                      activates automatically as soon as the founder approves it.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {(config.instructions || config.paymentLink || config.qrUrl) && (
                    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Step 1: Send Payment ({plan === "yearly" ? "$79/yr" : "$9/mo"})
                      </div>
                      {config.instructions && (
                        <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-slate-800">
                          {config.instructions}
                        </pre>
                      )}
                      {config.paymentLink && (
                        <a
                          href={config.paymentLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          Open Payment Link
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        </a>
                      )}
                      {config.qrUrl && (
                        <div className="pt-1">
                          <div className="mb-1.5 flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                              <QrCode className="h-3.5 w-3.5 shrink-0" />
                              Scan QR to pay (click to enlarge)
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setQrExpanded(true)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                <Maximize2 className="h-3 w-3 shrink-0" />
                                Expand
                              </button>
                              <a
                                href={config.qrUrl}
                                download="shiftpulse-payment-qr.png"
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                <Download className="h-3 w-3 shrink-0" />
                                Save QR
                              </a>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setQrExpanded(true)}
                            className="group relative inline-block overflow-hidden rounded-xl border border-slate-200 bg-white p-1 transition hover:border-slate-400 hover:shadow-md"
                            aria-label="Expand payment QR code"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={config.qrUrl}
                              alt="Temporary payment QR code"
                              className="max-h-48 rounded-lg object-contain transition group-hover:scale-[1.02]"
                            />
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  <form onSubmit={handleSubmitManualPayment} className="space-y-2.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      Step 2: Submit Reference for Instant Approval
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        required
                        value={method}
                        onChange={(e) => setMethod(e.target.value)}
                        placeholder="Method (GCash, Wise, Bank)"
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-slate-900"
                      />
                      <input
                        type="text"
                        required
                        value={reference}
                        onChange={(e) => setReference(e.target.value)}
                        placeholder="Transaction / Reference #"
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-slate-900"
                      />
                    </div>
                    <input
                      type="url"
                      value={proofUrl}
                      onChange={(e) => setProofUrl(e.target.value)}
                      placeholder="Optional receipt screenshot link (Google Drive, Imgur, etc.)"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-slate-900"
                    />

                    {statusMsg && (
                      <div
                        className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
                          statusMsg.type === "success"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-red-200 bg-red-50 text-red-700"
                        }`}
                      >
                        {statusMsg.type === "success" && (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>{statusMsg.text}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Close
                      </button>
                      <button
                        type="submit"
                        disabled={isPending || !agreedTerms}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                        {isPending
                          ? "Submitting..."
                          : "Submit for Pro Activation"}
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          )}

          {statusMsg && config.polarLive && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {statusMsg.text}
            </div>
          )}
        </div>
      </div>

      {/* Full-Screen QR Code Lightbox */}
      {qrExpanded && config.qrUrl && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Expanded payment QR code"
          onClick={(e) => {
            e.stopPropagation();
            setQrExpanded(false);
          }}
        >
          <div
            className="relative flex max-w-md flex-col items-center rounded-2xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex w-full items-center justify-between gap-4">
              <span className="text-xs font-bold text-slate-900">
                Scan Payment QR ({plan === "yearly" ? "$79/yr" : "$9/mo"})
              </span>
              <button
                type="button"
                onClick={() => setQrExpanded(false)}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                aria-label="Close expanded QR"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={config.qrUrl}
              alt="Expanded payment QR code"
              className="max-h-[72vh] w-auto rounded-xl object-contain"
            />
            <a
              href={config.qrUrl}
              download="shiftpulse-payment-qr.png"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              Download QR to Phone / PC
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
