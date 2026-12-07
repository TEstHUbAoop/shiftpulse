"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Lock,
  Receipt,
  RefreshCw,
} from "lucide-react";
import {
  generateInvoiceFromShifts,
  markInvoicePaid,
} from "@/actions/invoices";
import { formatCurrency, formatDurationMinutes, type FxRateResult } from "@/lib/fx";
import { InvoiceGeneratorModal } from "@/components/InvoiceGeneratorModal";
import { UpgradeModal } from "@/components/UpgradeModal";
import type {
  BillingCurrency,
  InvoiceWithClient,
  Profile,
  ShiftWithClient,
} from "@/types/database";

interface EarningsLedgerClientProps {
  unbilledShifts: ShiftWithClient[];
  invoices: InvoiceWithClient[];
  profile: Pick<
    Profile,
    "full_name" | "home_currency" | "tin_number" | "bank_payout_details" | "plan_tier"
  >;
  fxRates: Record<BillingCurrency, FxRateResult>;
  proProductId: string;
}

export function EarningsLedgerClient({
  unbilledShifts,
  invoices: initialInvoices,
  profile,
  fxRates,
  proProductId,
}: EarningsLedgerClientProps) {
  const router = useRouter();
  const [invoices, setInvoices] = useState<InvoiceWithClient[]>(initialInvoices);
  const [activeInvoice, setActiveInvoice] = useState<InvoiceWithClient | null>(
    null
  );
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<string | undefined>();
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const isPro = profile.plan_tier === "pro";

  // Group unbilled shifts by client
  const groupedUnbilled = useMemo(() => {
    const map = new Map<
      string,
      {
        clientId: string;
        clientName: string;
        companyName: string | null;
        currency: BillingCurrency;
        hourlyRate: number;
        shifts: ShiftWithClient[];
        totalMinutes: number;
      }
    >();

    for (const shift of unbilledShifts) {
      if (!shift.clients) continue;
      const key = shift.client_id;
      const existing = map.get(key);
      if (existing) {
        existing.shifts.push(shift);
        existing.totalMinutes += shift.duration_minutes || 0;
      } else {
        map.set(key, {
          clientId: shift.client_id,
          clientName: shift.clients.client_name,
          companyName: shift.clients.company_name,
          currency: shift.clients.billing_currency,
          hourlyRate: Number(shift.clients.hourly_rate),
          shifts: [shift],
          totalMinutes: shift.duration_minutes || 0,
        });
      }
    }

    return Array.from(map.values());
  }, [unbilledShifts]);

  const totalHomeNetPaid = useMemo(
    () =>
      invoices
        .filter((inv) => inv.status === "paid")
        .reduce((sum, inv) => sum + Number(inv.estimated_home_net), 0),
    [invoices]
  );

  const totalHomeNetAll = useMemo(
    () =>
      invoices.reduce((sum, inv) => sum + Number(inv.estimated_home_net), 0),
    [invoices]
  );

  function handleGenerateInvoice(clientId: string, shiftIds: string[]) {
    setBanner(null);
    startTransition(async () => {
      const res = await generateInvoiceFromShifts({ clientId, shiftIds });
      if (!res.success || !res.data) {
        if (res.requiresUpgrade) {
          setUpgradeReason(res.error);
          setUpgradeOpen(true);
        } else {
          setBanner({
            type: "error",
            text: res.error ?? "Could not generate invoice.",
          });
        }
        return;
      }
      setInvoices((prev) => [res.data!.invoice, ...prev]);
      setActiveInvoice(res.data.invoice);
      setBanner({
        type: "success",
        text: `Invoice ${res.data.invoice.invoice_number} generated with live FX rate.`,
      });
      router.refresh();
    });
  }

  function handleMarkStatus(invoiceId: string, status: "sent" | "paid") {
    setBanner(null);
    startTransition(async () => {
      const res = await markInvoicePaid({ invoiceId, status });
      if (!res.success) {
        setBanner({
          type: "error",
          text: res.error ?? "Unable to update invoice status.",
        });
        return;
      }
      setInvoices((prev) =>
        prev.map((inv) => (inv.id === invoiceId ? { ...inv, status } : inv))
      );
      setBanner({
        type: "success",
        text: `Invoice marked as ${status.toUpperCase()}.`,
      });
    });
  }

  function handleExportCsv() {
    if (!isPro) {
      setUpgradeReason(
        "1-Click Quarterly BIR / Tax CSV Ledger exports are available on ShiftPulse Pro."
      );
      setUpgradeOpen(true);
      return;
    }

    const headers = [
      "Invoice Number",
      "Date Issued",
      "Client",
      "Company",
      "Period Start",
      "Period End",
      "Total Hours",
      "Currency",
      "Foreign Gross",
      `FX Rate to ${profile.home_currency}`,
      `Converted ${profile.home_currency} Income`,
      "Status",
      "Worker TIN",
    ];

    const rows = invoices.map((inv) => [
      inv.invoice_number,
      inv.created_at.slice(0, 10),
      inv.clients?.client_name ?? "",
      inv.clients?.company_name ?? "",
      inv.period_start ?? "",
      inv.period_end ?? "",
      Number(inv.total_hours).toFixed(2),
      inv.clients?.billing_currency ?? "USD",
      Number(inv.total_foreign_amount).toFixed(2),
      Number(inv.fx_rate_to_home).toFixed(4),
      Number(inv.estimated_home_net).toFixed(2),
      inv.status,
      profile.tin_number ?? "",
    ]);

    const csvContent = [headers, ...rows]
      .map((line) =>
        line
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `shiftpulse-bir-tax-ledger-${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <div className="space-y-6">
        {/* Live FX Ticker & Summary Metrics */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-[#E4E7EC] bg-white p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#475467]">
              Total Invoiced ({profile.home_currency})
            </div>
            <div className="mt-2 tabular-mono text-2xl font-bold text-[#101828]">
              {formatCurrency(totalHomeNetAll, profile.home_currency)}
            </div>
            <div className="mt-1 text-xs text-[#475467]">
              Across {invoices.length} cross-border invoice
              {invoices.length === 1 ? "" : "s"}
            </div>
          </div>

          <div className="rounded-lg border border-[#E4E7EC] bg-white p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#067647]">
              Settled / Paid ({profile.home_currency})
            </div>
            <div className="mt-2 tabular-mono text-2xl font-bold text-[#067647]">
              {formatCurrency(totalHomeNetPaid, profile.home_currency)}
            </div>
            <div className="mt-1 text-xs text-[#475467]">
              Ready for Quarterly BIR 1701Q / Tax Ledger
            </div>
          </div>

          <div className="rounded-lg border border-[#E4E7EC] bg-white p-5">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#475467]">
              <span>Live FX → {profile.home_currency}</span>
              <span className="text-[10px] font-medium text-[#067647]">
                Frankfurter API
              </span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 tabular-mono text-xs">
              {(["USD", "AUD", "GBP", "EUR"] as BillingCurrency[]).map((cur) => (
                <div key={cur} className="flex items-center justify-between">
                  <span className="font-semibold text-[#475467]">{cur}</span>
                  <span className="font-bold text-[#101828]">
                    {fxRates[cur].rate.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {banner && (
          <div
            className={`rounded-md border px-4 py-2.5 text-sm font-medium ${
              banner.type === "success"
                ? "border-[#ABEFC6] bg-[#ECFDF3] text-[#067647]"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {banner.text}
          </div>
        )}

        {/* Unbilled Shifts Grouped by Client */}
        <section className="rounded-lg border border-[#E4E7EC] bg-white">
          <div className="border-b border-[#E4E7EC] px-6 py-4">
            <h2 className="text-base font-bold text-[#101828]">
              Unbilled Completed Shifts
            </h2>
            <p className="text-xs text-[#475467]">
              Convert verified shift logs into printable client invoices with
              locked-in cross-border FX conversion.
            </p>
          </div>

          {groupedUnbilled.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-[#475467]">
              All completed shifts have been invoiced. Complete a shift from the
              Command Center to see billable hours here.
            </div>
          ) : (
            <div className="divide-y divide-[#E4E7EC]">
              {groupedUnbilled.map((group) => {
                const hours = group.totalMinutes / 60;
                const foreignAmount = hours * group.hourlyRate;
                const rate = fxRates[group.currency]?.rate ?? 1;
                const estimatedHome = foreignAmount * rate;

                return (
                  <div
                    key={group.clientId}
                    className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"
                  >
                    <div>
                      <div className="font-semibold text-[#101828]">
                        {group.companyName || group.clientName}
                      </div>
                      <div className="mt-0.5 text-xs text-[#475467]">
                        {group.shifts.length} unbilled shift
                        {group.shifts.length === 1 ? "" : "s"} ·{" "}
                        <span className="tabular-mono font-semibold text-[#101828]">
                          {formatDurationMinutes(group.totalMinutes)}
                        </span>{" "}
                        @ {formatCurrency(group.hourlyRate, group.currency)}/hr
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-5">
                      <div className="text-right">
                        <div className="tabular-mono text-base font-bold text-[#101828]">
                          {formatCurrency(foreignAmount, group.currency)}
                        </div>
                        <div className="tabular-mono text-xs font-semibold text-[#067647]">
                          ≈ {formatCurrency(estimatedHome, profile.home_currency)}{" "}
                          (1 {group.currency} = {rate.toFixed(2)})
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          handleGenerateInvoice(
                            group.clientId,
                            group.shifts.map((s) => s.id)
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#101828] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1D2939] disabled:opacity-50"
                      >
                        <Receipt className="h-3.5 w-3.5" />
                        {isPending ? "Generating..." : "Generate Client Invoice"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Quarterly Income & Tax Ledger */}
        <section className="rounded-lg border border-[#E4E7EC] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] px-6 py-4">
            <div>
              <h2 className="text-base font-bold text-[#101828]">
                Quarterly Income &amp; BIR Tax Ledger
              </h2>
              <p className="text-xs text-[#475467]">
                Audit-ready record of foreign gross billings, applied FX rates,
                and converted local income.
              </p>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-3.5 py-2 text-xs font-semibold text-[#101828] transition hover:bg-[#F8F9FA]"
            >
              {isPro ? (
                <Download className="h-3.5 w-3.5 text-[#067647]" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-[#B54708]" />
              )}
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Export CSV for BIR / Tax Filing
              {!isPro && (
                <span className="ml-1 rounded bg-[#FFFAEB] px-1.5 py-0.5 text-[10px] font-bold text-[#B54708]">
                  PRO
                </span>
              )}
            </button>
          </div>

          {invoices.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-[#475467]">
              No invoices generated yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E4E7EC] bg-[#F8F9FA] text-[11px] font-semibold uppercase tracking-wider text-[#475467]">
                    <th className="px-6 py-3">Invoice #</th>
                    <th className="px-4 py-3">Client</th>
                    <th className="px-4 py-3 text-right">Foreign Gross</th>
                    <th className="px-4 py-3 text-right">FX Rate Applied</th>
                    <th className="px-4 py-3 text-right">
                      Converted {profile.home_currency}
                    </th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7EC]">
                  {invoices.map((inv) => {
                    const cur = inv.clients?.billing_currency ?? "USD";
                    return (
                      <tr key={inv.id} className="hover:bg-[#F8F9FA]/60">
                        <td className="px-6 py-3.5">
                          <div className="tabular-mono font-semibold text-[#101828]">
                            {inv.invoice_number}
                          </div>
                          <div className="text-xs text-[#475467]">
                            {inv.period_start || inv.created_at.slice(0, 10)}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-[#101828]">
                            {inv.clients?.company_name ||
                              inv.clients?.client_name ||
                              "Client"}
                          </div>
                          <div className="tabular-mono text-xs text-[#475467]">
                            {Number(inv.total_hours).toFixed(2)}h
                          </div>
                        </td>
                        <td className="tabular-mono px-4 py-3.5 text-right font-semibold text-[#101828]">
                          {formatCurrency(Number(inv.total_foreign_amount), cur)}
                        </td>
                        <td className="tabular-mono px-4 py-3.5 text-right text-xs text-[#475467]">
                          1 {cur} = {Number(inv.fx_rate_to_home).toFixed(2)}
                        </td>
                        <td className="tabular-mono px-4 py-3.5 text-right font-bold text-[#067647]">
                          {formatCurrency(
                            Number(inv.estimated_home_net),
                            profile.home_currency
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {inv.status === "paid" ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#ABEFC6] bg-[#ECFDF3] px-2.5 py-0.5 text-[11px] font-semibold text-[#067647]">
                              <CheckCircle2 className="h-3 w-3" />
                              Paid
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full border border-[#FEDF89] bg-[#FFFAEB] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#B54708]">
                              {inv.status}
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setActiveInvoice(inv)}
                              className="rounded-md border border-[#E4E7EC] bg-white px-2.5 py-1 text-xs font-semibold text-[#101828] hover:bg-[#F8F9FA]"
                            >
                              View Sheet
                            </button>
                            {inv.status !== "paid" && (
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleMarkStatus(inv.id, "paid")}
                                className="inline-flex items-center gap-1 rounded-md border border-[#ABEFC6] bg-[#ECFDF3] px-2.5 py-1 text-xs font-semibold text-[#067647] hover:bg-[#D1FADF] disabled:opacity-50"
                              >
                                <RefreshCw className="h-3 w-3" />
                                Mark Paid
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <InvoiceGeneratorModal
        invoice={activeInvoice}
        profile={profile}
        onClose={() => setActiveInvoice(null)}
      />

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        reason={upgradeReason}
        proProductId={proProductId}
      />
    </>
  );
}
