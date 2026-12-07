"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Check,
  ClipboardCopy,
  ExternalLink,
  FileText,
  Mail,
  RefreshCw,
} from "lucide-react";
import { resendStandup } from "@/actions/shifts";
import { formatCurrency, formatDurationMinutes } from "@/lib/fx";
import type { ShiftWithClient } from "@/types/database";

interface RecentStandupsTableProps {
  shifts: ShiftWithClient[];
  isPro: boolean;
}

export function RecentStandupsTable({
  shifts,
  isPro,
}: RecentStandupsTableProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  async function copyStandupLink(shift: ShiftWithClient) {
    const url = `${window.location.origin}/standup/${shift.public_standup_token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(shift.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setStatusMessage({
        type: "error",
        text: "Unable to access clipboard.",
      });
    }
  }

  function handleResend(shiftId: string, bossEmail: string) {
    setStatusMessage(null);
    setResendingId(shiftId);
    startTransition(async () => {
      const res = await resendStandup({ shiftId });
      setResendingId(null);
      if (res.success) {
        setStatusMessage({
          type: "success",
          text: `Standup email re-sent to ${bossEmail}.`,
        });
      } else {
        setStatusMessage({
          type: "error",
          text: res.error ?? "Failed to resend standup email.",
        });
      }
    });
  }

  return (
    <section className="surface-card overflow-hidden rounded-xl">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-6 py-4">
        <div>
          <h2 className="text-sm font-bold text-white">
            Recent Proof-of-Work Standups
          </h2>
          <p className="text-xs text-slate-400">
            {isPro
              ? "Full archive of verified client standup dispatches."
              : "Showing your last 14 days of standups (Starter plan)."}
          </p>
        </div>
        <Link
          href="/dashboard/earnings"
          className="text-xs font-semibold text-sky-400 hover:underline"
        >
          View Unbilled &amp; Invoices →
        </Link>
      </div>

      {statusMessage && (
        <div
          className={`mx-6 mt-4 rounded-lg border px-3.5 py-2 text-xs font-medium ${
            statusMessage.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-red-500/30 bg-red-500/10 text-red-300"
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {shifts.length === 0 ? (
        <div className="px-6 py-10 text-center text-sm text-slate-400">
          No completed shifts yet. Clock in above and click{" "}
          <span className="font-semibold text-white">
            End shift &amp; send standup
          </span>{" "}
          to generate your first verified client report.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-white/[0.08] bg-[#0D1119] text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="px-6 py-3">Date &amp; Client</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-4 py-3">Billable</th>
                <th className="px-4 py-3">Delivery</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {shifts.map((shift) => {
                const client = shift.clients;
                const billable = client
                  ? (shift.duration_minutes / 60) * Number(client.hourly_rate)
                  : 0;
                const currency = client?.billing_currency ?? "USD";

                return (
                  <tr key={shift.id} className="hover:bg-white/[0.02]">
                    <td className="px-6 py-3.5">
                      <div className="font-semibold text-white">
                        {client?.company_name || client?.client_name || "Client"}
                      </div>
                      <div className="text-xs text-slate-400">
                        {new Date(shift.started_at).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}{" "}
                        · {shift.completed_tasks?.filter((t) => t.done).length ?? 0}{" "}
                        deliverables
                      </div>
                    </td>

                    <td className="tabular-mono px-4 py-3.5 font-medium text-slate-200">
                      {formatDurationMinutes(shift.duration_minutes)}
                    </td>

                    <td className="tabular-mono px-4 py-3.5 font-semibold text-emerald-400">
                      {formatCurrency(billable, currency)}
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {shift.email_delivery_status === "sent" ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                            <Mail className="h-3 w-3" />
                            Sent
                          </span>
                        ) : shift.email_delivery_status === "failed" ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-[11px] font-semibold text-red-300">
                            Failed
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-slate-400">
                            {shift.email_delivery_status}
                          </span>
                        )}

                        {shift.drive_file_url && (
                          <a
                            href={shift.drive_file_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-semibold text-sky-300 hover:underline"
                          >
                            <FileText className="h-3 w-3" />
                            Drive
                          </a>
                        )}
                      </div>
                    </td>

                    <td className="px-6 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => copyStandupLink(shift)}
                          className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-white/[0.1]"
                        >
                          {copiedId === shift.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-400" />
                              Copied
                            </>
                          ) : (
                            <>
                              <ClipboardCopy className="h-3 w-3" />
                              Link
                            </>
                          )}
                        </button>

                        <Link
                          href={`/standup/${shift.public_standup_token}`}
                          target="_blank"
                          className="inline-flex items-center rounded-md border border-white/10 bg-white/[0.04] p-1.5 text-slate-300 hover:bg-white/[0.1] hover:text-white"
                          title="Open public standup"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>

                        {client?.contact_email && (
                          <button
                            type="button"
                            disabled={isPending && resendingId === shift.id}
                            onClick={() =>
                              handleResend(shift.id, client.contact_email)
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-white/[0.1] hover:text-white disabled:opacity-50"
                            title={`Resend email to ${client.contact_email}`}
                          >
                            <RefreshCw
                              className={`h-3 w-3 ${
                                isPending && resendingId === shift.id
                                  ? "animate-spin"
                                  : ""
                              }`}
                            />
                            Resend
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
  );
}
