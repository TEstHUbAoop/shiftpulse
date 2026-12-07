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
    <section className="rounded-lg border border-[#E4E7EC] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] px-6 py-4">
        <div>
          <h2 className="text-base font-bold text-[#101828]">
            Recent Proof-of-Work Standups
          </h2>
          <p className="text-xs text-[#475467]">
            {isPro
              ? "Full archive of verified client standup dispatches."
              : "Showing your last 14 days of standups (Free tier)."}
          </p>
        </div>
        <Link
          href="/dashboard/earnings"
          className="text-xs font-semibold text-[#175CD3] hover:underline"
        >
          View Unbilled &amp; Invoices →
        </Link>
      </div>

      {statusMessage && (
        <div
          className={`mx-6 mt-4 rounded-md border px-3.5 py-2 text-xs font-medium ${
            statusMessage.type === "success"
              ? "border-[#ABEFC6] bg-[#ECFDF3] text-[#067647]"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {shifts.length === 0 ? (
        <div className="px-6 py-10 text-center text-sm text-[#475467]">
          No completed shifts yet. Start a shift above and click{" "}
          <span className="font-semibold text-[#101828]">
            End Shift &amp; Send Report
          </span>{" "}
          to generate your first verified boss standup.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E4E7EC] bg-[#F8F9FA] text-[11px] font-semibold uppercase tracking-wider text-[#475467]">
                <th className="px-6 py-3">Date &amp; Client</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-4 py-3">Billable</th>
                <th className="px-4 py-3">Boss Delivery</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {shifts.map((shift) => {
                const client = shift.clients;
                const billable = client
                  ? (shift.duration_minutes / 60) * Number(client.hourly_rate)
                  : 0;
                const currency = client?.billing_currency ?? "USD";

                return (
                  <tr key={shift.id} className="hover:bg-[#F8F9FA]/60">
                    <td className="px-6 py-3.5">
                      <div className="font-semibold text-[#101828]">
                        {client?.company_name || client?.client_name || "Client"}
                      </div>
                      <div className="text-xs text-[#475467]">
                        {new Date(shift.started_at).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}{" "}
                        · {shift.completed_tasks?.filter((t) => t.done).length ?? 0}{" "}
                        deliverables
                      </div>
                    </td>

                    <td className="tabular-mono px-4 py-3.5 font-medium text-[#101828]">
                      {formatDurationMinutes(shift.duration_minutes)}
                    </td>

                    <td className="tabular-mono px-4 py-3.5 font-semibold text-[#067647]">
                      {formatCurrency(billable, currency)}
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {shift.email_delivery_status === "sent" ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#ABEFC6] bg-[#ECFDF3] px-2 py-0.5 text-[11px] font-semibold text-[#067647]">
                            <Mail className="h-3 w-3" />
                            Sent
                          </span>
                        ) : shift.email_delivery_status === "failed" ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                            Failed
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#E4E7EC] bg-[#F8F9FA] px-2 py-0.5 text-[11px] font-medium text-[#475467]">
                            {shift.email_delivery_status}
                          </span>
                        )}

                        {shift.drive_file_url && (
                          <a
                            href={shift.drive_file_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border border-[#B2DDFF] bg-[#EFF8FF] px-2 py-0.5 text-[11px] font-semibold text-[#175CD3] hover:underline"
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
                          className="inline-flex items-center gap-1 rounded-md border border-[#E4E7EC] bg-white px-2.5 py-1 text-xs font-medium text-[#101828] hover:bg-[#F8F9FA]"
                        >
                          {copiedId === shift.id ? (
                            <>
                              <Check className="h-3 w-3 text-[#067647]" />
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
                          className="inline-flex items-center rounded-md border border-[#E4E7EC] bg-white p-1.5 text-[#475467] hover:bg-[#F8F9FA] hover:text-[#101828]"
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
                            className="inline-flex items-center gap-1 rounded-md border border-[#E4E7EC] bg-white px-2.5 py-1 text-xs font-medium text-[#475467] hover:bg-[#F8F9FA] hover:text-[#101828] disabled:opacity-50"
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
