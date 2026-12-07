"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  ClipboardCopy,
  ExternalLink,
  FileText,
  Mail,
  RefreshCw,
} from "lucide-react";
import { resendStandup } from "@/actions/shifts";
import {
  calculateShiftBillable,
  formatCurrency,
  formatDurationMinutes,
} from "@/lib/fx";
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
    <section className="surface-card overflow-hidden rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-6 py-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Recent Proof-of-Work Standups
          </h2>
          <p className="text-xs text-slate-500">
            {isPro
              ? "Full archive of verified client standup reports."
              : "Showing your last 14 days of standups (Starter plan)."}
          </p>
        </div>
        <Link
          href="/dashboard/earnings"
          className="text-xs font-semibold text-sky-600 hover:underline"
        >
          View Unbilled &amp; Invoices →
        </Link>
      </div>

      {statusMessage && (
        <div
          className={`mx-6 mt-4 rounded-lg border px-3.5 py-2 text-xs font-medium ${
            statusMessage.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {shifts.length === 0 ? (
        <div className="px-6 py-10 text-center text-sm text-slate-500">
          No completed shifts yet. Clock in above, log a Pulse Check-in, and
          click{" "}
          <span className="font-semibold text-slate-900">
            End Shift &amp; Publish Report
          </span>{" "}
          to generate your first verified client standup.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-6 py-3">Date &amp; Client</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-4 py-3">Billable</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {shifts.map((shift) => {
                const client = shift.clients;
                const billable = client
                  ? calculateShiftBillable(
                      shift.duration_minutes,
                      Number(client.hourly_rate),
                      client.rate_type || "hourly"
                    )
                  : 0;
                const currency = client?.billing_currency ?? "USD";
                const checkinCount = Array.isArray(shift.checkins)
                  ? shift.checkins.length
                  : 0;

                return (
                  <tr key={shift.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5">
                      <div className="font-semibold text-slate-900">
                        {client?.company_name || client?.client_name || "Client"}
                      </div>
                      <div className="text-xs text-slate-500">
                        {new Date(shift.started_at).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}{" "}
                        · {checkinCount} check-ins ·{" "}
                        {shift.completed_tasks?.filter((t) => t.done).length ??
                          0}{" "}
                        tasks
                      </div>
                    </td>

                    <td className="tabular-mono px-4 py-3.5 font-medium text-slate-900">
                      {formatDurationMinutes(shift.duration_minutes)}
                    </td>

                    <td className="tabular-mono px-4 py-3.5 font-semibold text-emerald-700">
                      {formatCurrency(billable, currency)}
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {shift.client_approved_at && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                            <CheckCircle2 className="h-3 w-3" />
                            Approved
                          </span>
                        )}

                        {shift.email_delivery_status === "sent" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700 ring-1 ring-sky-200">
                            <Mail className="h-3 w-3" />
                            Emailed
                          </span>
                        ) : (
                          !shift.client_approved_at && (
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                              Link ready
                            </span>
                          )
                        )}

                        {shift.drive_file_url && (
                          <a
                            href={shift.drive_file_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700 ring-1 ring-sky-200 hover:underline"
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
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {copiedId === shift.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-600" />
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
                          className="inline-flex items-center rounded-lg border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                          title="Open public standup"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>

                        {isPro && client?.contact_email && (
                          <button
                            type="button"
                            disabled={isPending && resendingId === shift.id}
                            onClick={() =>
                              handleResend(shift.id, client.contact_email)
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                            title={`Resend email to ${client.contact_email}`}
                          >
                            <RefreshCw
                              className={`h-3 w-3 ${
                                isPending && resendingId === shift.id
                                  ? "animate-spin"
                                  : ""
                              }`}
                            />
                            Email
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
