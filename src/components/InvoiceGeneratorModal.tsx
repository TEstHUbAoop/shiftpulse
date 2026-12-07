"use client";

import { Printer, X, CheckCircle2 } from "lucide-react";
import { formatCurrency } from "@/lib/fx";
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
  if (!invoice) return null;

  const billingCurrency = invoice.clients?.billing_currency ?? "USD";
  const hourlyRate = Number(invoice.clients?.hourly_rate ?? 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#101828]/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-sheet-title"
    >
      <div className="print-only-sheet w-full max-w-2xl rounded-lg border border-[#E4E7EC] bg-white shadow-xl">
        {/* Top Action Bar (hidden when printing) */}
        <div className="no-print flex items-center justify-between border-b border-[#E4E7EC] px-6 py-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#101828]">
            <CheckCircle2 className="h-4 w-4 text-[#067647]" />
            <span>Client Invoice Sheet</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#101828] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1D2939]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-[#475467] transition hover:bg-[#F8F9FA] hover:text-[#101828]"
              aria-label="Close invoice modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Body */}
        <div className="p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4E7EC] pb-6">
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-[#067647]">
                INVOICE
              </div>
              <h2
                id="invoice-sheet-title"
                className="mt-1 tabular-mono text-2xl font-bold text-[#101828]"
              >
                {invoice.invoice_number}
              </h2>
              <p className="mt-1 text-xs text-[#475467]">
                Issued {new Date(invoice.created_at).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
            </div>
            <div className="text-right">
              <div className="text-sm font-bold text-[#101828]">
                {profile.full_name || "Independent Contractor"}
              </div>
              {profile.tin_number && (
                <div className="mt-1 tabular-mono text-xs text-[#475467]">
                  TIN: {profile.tin_number}
                </div>
              )}
              <div className="mt-1 inline-block rounded-full border border-[#E4E7EC] bg-[#F8F9FA] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#475467]">
                Status: {invoice.status}
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#475467]">
                Bill To
              </div>
              <div className="mt-1.5 text-sm font-semibold text-[#101828]">
                {invoice.clients?.company_name || invoice.clients?.client_name}
              </div>
              <div className="text-sm text-[#475467]">
                Attn: {invoice.clients?.client_name}
              </div>
              <div className="text-xs text-[#475467]">
                {invoice.clients?.contact_email}
              </div>
            </div>
            <div className="sm:text-right">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#475467]">
                Billing Period
              </div>
              <div className="mt-1.5 tabular-mono text-sm font-medium text-[#101828]">
                {invoice.period_start || "—"} to {invoice.period_end || "—"}
              </div>
              <div className="mt-1 text-xs text-[#475467]">
                Currency: {billingCurrency}
              </div>
            </div>
          </div>

          {/* Line Item Table */}
          <div className="mt-8 overflow-hidden rounded-md border border-[#E4E7EC]">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F8F9FA] text-[11px] font-semibold uppercase tracking-wider text-[#475467]">
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right">Hours</th>
                  <th className="px-4 py-3 text-right">Rate</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-[#E4E7EC]">
                  <td className="px-4 py-4">
                    <div className="font-medium text-[#101828]">
                      Remote Professional Services &amp; Verified Shift Deliverables
                    </div>
                    <div className="mt-0.5 text-xs text-[#475467]">
                      Logged via ShiftPulse Async Proof-of-Work ({invoice.period_start} – {invoice.period_end})
                    </div>
                  </td>
                  <td className="px-4 py-4 text-right tabular-mono font-medium text-[#101828]">
                    {Number(invoice.total_hours).toFixed(2)}h
                  </td>
                  <td className="px-4 py-4 text-right tabular-mono text-[#475467]">
                    {formatCurrency(hourlyRate, billingCurrency)}/hr
                  </td>
                  <td className="px-4 py-4 text-right tabular-mono font-semibold text-[#101828]">
                    {formatCurrency(
                      Number(invoice.total_foreign_amount),
                      billingCurrency
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Totals & Cross-Border FX Reference */}
          <div className="mt-6 flex flex-col items-end gap-2">
            <div className="flex w-full max-w-xs items-center justify-between text-sm">
              <span className="font-medium text-[#475467]">Total Due</span>
              <span className="tabular-mono text-xl font-bold text-[#101828]">
                {formatCurrency(
                  Number(invoice.total_foreign_amount),
                  billingCurrency
                )}
              </span>
            </div>
            <div className="no-print flex w-full max-w-xs items-center justify-between rounded-md border border-[#ABEFC6] bg-[#ECFDF3] px-3 py-2 text-xs text-[#067647]">
              <span>
                Est. Local Net (1 {billingCurrency} ={" "}
                {Number(invoice.fx_rate_to_home).toFixed(2)} {profile.home_currency})
              </span>
              <span className="tabular-mono font-bold">
                {formatCurrency(
                  Number(invoice.estimated_home_net),
                  profile.home_currency
                )}
              </span>
            </div>
          </div>

          {/* Wise / SWIFT Payout Details */}
          <div className="mt-8 rounded-md border border-[#E4E7EC] bg-[#F8F9FA] p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#475467]">
              Payment Instructions (Wise / SWIFT / Bank Transfer)
            </div>
            <pre className="mt-2 whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#101828]">
              {profile.bank_payout_details?.trim() ||
                "Add your Wise, Payoneer, or local bank SWIFT details in Settings so they appear automatically on client invoices."}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
