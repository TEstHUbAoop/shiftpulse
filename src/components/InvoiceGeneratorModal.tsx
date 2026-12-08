"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Printer, X, CheckCircle2, ShieldCheck } from "lucide-react";
import { formatCurrency, formatRateUnit } from "@/lib/fx";
import { BrandMark } from "@/components/BrandMark";
import type { InvoiceWithClient, Profile } from "@/types/database";

interface InvoiceGeneratorModalProps {
  invoice: InvoiceWithClient | null;
  profile: Pick<
    Profile,
    "full_name" | "home_currency" | "tin_number" | "bank_payout_details"
  >;
  onClose: () => void;
}

export function InvoiceGeneratorModal({
  invoice,
  profile,
  onClose,
}: InvoiceGeneratorModalProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!invoice) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    // Flag body so print CSS hides the whole dashboard and prints ONLY this invoice once
    document.body.classList.add("invoice-printing");
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.classList.remove("invoice-printing");
    };
  }, [invoice, onClose]);

  if (!invoice || !mounted) return null;

  const billingCurrency = invoice.clients?.billing_currency ?? "USD";
  const rate = Number(invoice.clients?.hourly_rate ?? 0);
  const rateType = invoice.clients?.rate_type || "hourly";
  const issueDate = new Date(invoice.created_at).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return createPortal(
    <div
      className="print-invoice-root fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-sheet-title"
      onClick={onClose}
    >
      <div
        className="print-only-sheet flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Top Action Bar (hidden when printing) */}
        <div className="no-print flex shrink-0 items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>Commercial Invoice Preview</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              aria-label="Close invoice modal"
            >
              <X className="h-3.5 w-3.5" />
              Close
            </button>
          </div>
        </div>

        {/* Scrollable on screen, full 1-page flow on print */}
        <div className="print-scroll-body overflow-y-auto">
          {/* Executive Navy Top Banner (prints cleanly with print-color-adjust: exact) */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-[#0F172A] px-7 py-6 text-white">
            <div className="flex items-center gap-3">
              <BrandMark size="md" />
              <div>
                <div className="font-heading text-lg font-bold tracking-tight text-white">
                  ShiftPulse
                </div>
                <div className="text-[11px] font-medium text-slate-300">
                  Verified Contractor Billing Ledger
                </div>
              </div>
            </div>

            <div className="text-right">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">
                Commercial Invoice
              </div>
              <h2
                id="invoice-sheet-title"
                className="mt-0.5 tabular-mono text-xl font-bold tracking-tight text-white"
              >
                {invoice.invoice_number}
              </h2>
              <div className="mt-1 flex items-center justify-end gap-2 text-[11px] text-slate-300">
                <span>Issued {issueDate}</span>
                <span>·</span>
                <span className="rounded bg-white/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  {invoice.status}
                </span>
              </div>
            </div>
          </div>

          {/* Tight, Balanced Commercial Invoice Body (fits cleanly on 1 PDF page) */}
          <div className="space-y-6 px-7 py-6">
            {/* 3-Column Parties & Terms Strip */}
            <div className="grid grid-cols-3 gap-5 border-b border-slate-200 pb-5">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  From (Contractor)
                </div>
                <div className="mt-1 text-sm font-bold text-slate-900">
                  {profile.full_name || "Independent Contractor"}
                </div>
                {profile.tin_number && (
                  <div className="mt-0.5 tabular-mono text-[11px] text-slate-600">
                    Tax ID / TIN: {profile.tin_number}
                  </div>
                )}
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Settlement: {profile.home_currency}
                </div>
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Bill To (Client)
                </div>
                <div className="mt-1 text-sm font-bold text-slate-900">
                  {invoice.clients?.company_name || invoice.clients?.client_name}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-600">
                  Attn: {invoice.clients?.client_name}
                </div>
                <div className="text-[11px] text-slate-500">
                  {invoice.clients?.contact_email}
                </div>
              </div>

              <div className="text-right">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Service Period &amp; Terms
                </div>
                <div className="mt-1 tabular-mono text-xs font-semibold text-slate-900">
                  {invoice.period_start || "N/A"} to {invoice.period_end || "N/A"}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-600">
                  Terms: Due Upon Receipt
                </div>
                <div className="text-[11px] font-semibold text-slate-800">
                  Billing Currency: {billingCurrency}
                </div>
              </div>
            </div>

            {/* Clean Executive Line-Items Table */}
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-2.5">Description</th>
                    <th className="px-4 py-2.5 text-right">Logged Time</th>
                    <th className="px-4 py-2.5 text-right">Contract Rate</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="px-4 py-3.5">
                      <div className="text-sm font-semibold text-slate-900">
                        Remote Professional Services &amp; Verified Deliverables
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Verified via ShiftPulse server timestamps ({invoice.period_start} to{" "}
                        {invoice.period_end})
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-mono font-medium text-slate-800">
                      {Number(invoice.total_hours).toFixed(2)} hrs
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-mono text-slate-600">
                      {formatCurrency(rate, billingCurrency)}
                      {formatRateUnit(rateType)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-mono text-sm font-bold text-slate-900">
                      {formatCurrency(
                        Number(invoice.total_foreign_amount),
                        billingCurrency
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Side-by-Side Payment Instructions + Totals (keeps entire invoice on 1 crisp PDF page) */}
            <div className="grid grid-cols-12 items-start gap-5">
              <div className="col-span-7 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Payment Instructions (ACH / Wire / Wise / SWIFT)
                </div>
                <pre className="mt-2 whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-slate-800">
                  {profile.bank_payout_details?.trim() ||
                    "Add your Wise, ACH routing, Payoneer, or SWIFT bank details in Settings so they print automatically on every client invoice."}
                </pre>
              </div>

              <div className="col-span-5 space-y-2">
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>Subtotal</span>
                    <span className="tabular-mono font-semibold text-slate-900">
                      {formatCurrency(
                        Number(invoice.total_foreign_amount),
                        billingCurrency
                      )}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600">
                    <span>Tax / Withholding</span>
                    <span className="tabular-mono font-medium text-slate-700">
                      $0.00 (Export)
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-900">
                      Total Due ({billingCurrency})
                    </span>
                    <span className="tabular-mono text-lg font-bold text-[#0F172A]">
                      {formatCurrency(
                        Number(invoice.total_foreign_amount),
                        billingCurrency
                      )}
                    </span>
                  </div>
                </div>

                <div className="no-print flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-800">
                  <span>
                    Est. Local Net (1 {billingCurrency} ={" "}
                    {Number(invoice.fx_rate_to_home).toFixed(2)}{" "}
                    {profile.home_currency})
                  </span>
                  <span className="tabular-mono font-bold">
                    {formatCurrency(
                      Number(invoice.estimated_home_net),
                      profile.home_currency
                    )}
                  </span>
                </div>
              </div>
            </div>

            {/* Crisp Verification Footer */}
            <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                Verified by ShiftPulse Billing Ledger · Ref {invoice.invoice_number}
              </span>
              <span>Thank you for your business.</span>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
