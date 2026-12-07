import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  ShieldCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency, formatDurationMinutes } from "@/lib/fx";
import type { CompletedTask, PublicStandupReport } from "@/types/database";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function PublicStandupPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  if (!UUID_REGEX.test(token)) {
    notFound();
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_standup", {
    p_token: token,
  });

  const report: PublicStandupReport | null =
    !error && Array.isArray(data) && data.length > 0
      ? (data[0] as PublicStandupReport)
      : null;

  if (!report) {
    notFound();
  }

  const tasks: CompletedTask[] = Array.isArray(report.completed_tasks)
    ? report.completed_tasks
    : [];
  const completedTasks = tasks.filter((t) => t.done);
  const billableAmount =
    (report.duration_minutes / 60) * Number(report.hourly_rate);

  const shiftDate = new Date(report.ended_at || report.started_at).toLocaleDateString(
    "en-US",
    {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    }
  );

  return (
    <div className="min-h-screen bg-[#F8F9FA] px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-2xl">
        {/* Top Verification Bar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#101828] text-[11px] font-bold text-white">
              SP
            </div>
            <span className="font-heading text-sm font-bold text-[#101828]">
              ShiftPulse
            </span>
          </Link>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ABEFC6] bg-[#ECFDF3] px-3 py-1 text-xs font-semibold text-[#067647]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Verified ShiftPulse Timestamp
          </span>
        </div>

        {/* Executive Standup Card */}
        <article className="overflow-hidden rounded-lg border border-[#E4E7EC] bg-white shadow-sm">
          {/* Header */}
          <div className="border-b border-[#E4E7EC] px-6 py-6 sm:px-8">
            <div className="text-xs font-bold uppercase tracking-widest text-[#067647]">
              Async Proof-of-Work Standup
            </div>
            <h1 className="mt-1.5 text-2xl font-bold text-[#101828]">
              {report.worker_name}
            </h1>
            <p className="mt-1 text-sm text-[#475467]">
              Prepared for{" "}
              <span className="font-semibold text-[#101828]">
                {report.company_name || report.client_name}
              </span>
              {report.company_name ? ` (${report.client_name})` : ""} · {shiftDate}
            </p>
          </div>

          {/* Metrics Strip */}
          <div className="grid grid-cols-1 divide-y divide-[#E4E7EC] border-b border-[#E4E7EC] bg-[#F8F9FA] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="px-6 py-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#475467]">
                Total Duration
              </div>
              <div className="mt-1 tabular-mono text-xl font-bold text-[#101828]">
                {formatDurationMinutes(report.duration_minutes)}
              </div>
            </div>

            <div className="px-6 py-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#475467]">
                Billable Amount
              </div>
              <div className="mt-1 tabular-mono text-xl font-bold text-[#067647]">
                {formatCurrency(billableAmount, report.billing_currency)}
              </div>
            </div>

            <div className="px-6 py-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#475467]">
                Shift Window (UTC)
              </div>
              <div className="mt-1 flex items-center gap-1.5 tabular-mono text-xs font-semibold text-[#101828]">
                <Clock className="h-3.5 w-3.5 text-[#175CD3]" />
                {new Date(report.started_at).toISOString().slice(11, 16)} –{" "}
                {report.ended_at
                  ? new Date(report.ended_at).toISOString().slice(11, 16)
                  : "Active"}{" "}
                UTC
              </div>
            </div>
          </div>

          {/* Deliverables */}
          <div className="space-y-6 px-6 py-6 sm:px-8">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#475467]">
                Completed Deliverables ({completedTasks.length})
              </h2>
              {completedTasks.length === 0 ? (
                <p className="mt-3 text-sm text-[#475467]">
                  Completed scheduled shift responsibilities.
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {completedTasks.map((task) => (
                    <li
                      key={task.id}
                      className="flex items-start gap-2.5 rounded-md border border-[#E4E7EC] bg-[#F8F9FA]/50 px-3.5 py-2.5 text-sm text-[#101828]"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#067647]" />
                      <span>{task.label}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Handoff Note */}
            {report.handoff_note && (
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#475467]">
                  Handoff Notes &amp; Blockers
                </h2>
                <div className="mt-2.5 whitespace-pre-wrap rounded-md border border-[#E4E7EC] bg-[#F8F9FA] p-4 text-sm leading-relaxed text-[#101828]">
                  {report.handoff_note}
                </div>
              </div>
            )}

            {/* Google Drive Attachment if available */}
            {report.drive_file_url && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#B2DDFF] bg-[#EFF8FF] px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#175CD3]">
                  <FileText className="h-4 w-4" />
                  Formatted Google Drive Standup Document Attached
                </div>
                <a
                  href={report.drive_file_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md bg-[#175CD3] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1849A9]"
                >
                  Open Google Doc
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>

          {/* Footer Stamp */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E7EC] bg-[#F8F9FA] px-6 py-4 text-xs text-[#475467] sm:px-8">
            <span>
              Token:{" "}
              <span className="tabular-mono text-[#101828]">
                {report.public_standup_token.slice(0, 8)}
              </span>
            </span>
            <span>No login required · Logged without screen spyware</span>
          </div>
        </article>
      </div>
    </div>
  );
}
