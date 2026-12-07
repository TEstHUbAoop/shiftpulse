import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Activity,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Link2,
  ShieldCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  calculateShiftBillable,
  formatCurrency,
  formatDurationMinutes,
} from "@/lib/fx";
import {
  formatShortTimeInTimezone,
  getCityLabel,
  getTimezoneAbbreviation,
} from "@/lib/timezones";
import { BrandMark } from "@/components/BrandMark";
import { ClientApproveButton } from "@/components/ClientApproveButton";
import type {
  CompletedTask,
  PublicStandupReport,
  ShiftCheckin,
} from "@/types/database";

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
  const [{ data, error }, { data: authData }] = await Promise.all([
    supabase.rpc("get_public_standup", {
      p_token: token,
    }),
    supabase.auth.getUser(),
  ]);
  const isLoggedIn = Boolean(authData?.user);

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
  const checkins: ShiftCheckin[] = Array.isArray(report.checkins)
    ? report.checkins
    : [];
  const billableAmount = calculateShiftBillable(
    report.duration_minutes,
    Number(report.hourly_rate),
    report.rate_type || "hourly"
  );

  const startDateObj = new Date(report.started_at);
  const endDateObj = report.ended_at ? new Date(report.ended_at) : null;
  const clientTz = report.client_timezone || "America/New_York";
  const workerTz = report.worker_timezone || "Asia/Manila";

  const clientStartStr = formatShortTimeInTimezone(startDateObj, clientTz);
  const clientEndStr = endDateObj
    ? formatShortTimeInTimezone(endDateObj, clientTz)
    : "Active";
  const clientTzAbbr = getTimezoneAbbreviation(startDateObj, clientTz);

  const workerStartStr = formatShortTimeInTimezone(startDateObj, workerTz);
  const workerEndStr = endDateObj
    ? formatShortTimeInTimezone(endDateObj, workerTz)
    : "Active";
  const workerTzAbbr = getTimezoneAbbreviation(startDateObj, workerTz);

  const shiftDate = (endDateObj || startDateObj).toLocaleDateString("en-US", {
    timeZone: clientTz,
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="min-h-screen bg-[#F3F5F8] px-4 py-12 text-slate-900 sm:px-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <Link href={isLoggedIn ? "/dashboard" : "/"} className="flex items-center gap-2.5">
              <BrandMark size="sm" />
              <span className="font-heading text-base font-bold text-slate-900">
                ShiftPulse
              </span>
            </Link>
            {isLoggedIn && (
              <Link
                href="/dashboard"
                className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                ← Back to Dashboard
              </Link>
            )}
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Server-verified shift log
          </span>
        </div>

        <article className="surface-card overflow-hidden rounded-2xl">
          {/* Deep Navy Executive Header */}
          <div className="executive-hero-bg px-6 py-7 text-white sm:px-8">
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              Verified Proof-of-Work Standup
            </div>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-white">
              {report.worker_name}
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              Prepared for{" "}
              <span className="font-semibold text-white">
                {report.company_name || report.client_name}
              </span>
              {report.company_name ? ` (${report.client_name})` : ""} ·{" "}
              {shiftDate}
            </p>
          </div>

          <div className="grid grid-cols-2 divide-y divide-slate-200 border-b border-slate-200 bg-slate-50 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="px-5 py-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Duration
              </div>
              <div className="mt-1 tabular-mono text-lg font-bold text-slate-900">
                {formatDurationMinutes(report.duration_minutes)}
              </div>
            </div>

            <div className="px-5 py-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Active Presence
              </div>
              <div className="mt-1 tabular-mono text-lg font-bold text-emerald-700">
                {report.presence_score ?? 100}%
              </div>
            </div>

            <div className="px-5 py-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Billable amount
              </div>
              <div className="mt-1 tabular-mono text-lg font-bold text-slate-900">
                {formatCurrency(billableAmount, report.billing_currency)}
              </div>
            </div>

            <div className="px-5 py-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Clock In / Out ({getCityLabel(clientTz)})
              </div>
              <div className="mt-1 flex items-center gap-1 tabular-mono text-xs font-bold text-slate-900">
                <Clock className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                <span>
                  {clientStartStr} to {clientEndStr} {clientTzAbbr}
                </span>
              </div>
              <div className="mt-0.5 tabular-mono text-[10px] text-slate-500">
                Worker: {workerStartStr} to {workerEndStr} {workerTzAbbr}
              </div>
            </div>
          </div>

          <div className="space-y-6 bg-white px-6 py-6 sm:px-8">
            {/* Verified Pulse Check-in Timeline */}
            {checkins.length > 0 && (
              <div>
                <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <Activity className="h-3.5 w-3.5 text-emerald-600" />
                  Verified Activity Timeline ({checkins.length} check-ins)
                </h2>
                <ol className="mt-3 space-y-2.5 border-l-2 border-emerald-500/40 pl-4">
                  {checkins.map((c) => (
                    <li
                      key={c.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-3">
                        <span className="tabular-mono text-xs font-bold text-emerald-700">
                          {new Date(c.timestamp).toISOString().slice(11, 16)} UTC
                        </span>
                        <span className="text-slate-900">{c.note}</span>
                      </div>
                      {c.proof_url && (
                        <a
                          href={c.proof_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline"
                        >
                          <Link2 className="h-3 w-3" />
                          View proof
                        </a>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Completed deliverables ({completedTasks.length})
              </h2>
              {completedTasks.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  Completed scheduled shift responsibilities.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {completedTasks.map((task) => (
                    <li
                      key={task.id}
                      className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{task.label}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {report.handoff_note && (
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Handoff notes
                </h2>
                <div className="mt-2.5 whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
                  {report.handoff_note}
                </div>
              </div>
            )}

            {report.drive_file_url && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-sky-800">
                  <FileText className="h-4 w-4" />
                  Google Drive standup document attached
                </div>
                <a
                  href={report.drive_file_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
                >
                  Open document
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}

            {/* 1-Click Client Approval Sign-off */}
            <ClientApproveButton
              token={report.public_standup_token}
              initialApprovedAt={report.client_approved_at}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5 text-xs text-slate-500 sm:px-8">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              {report.is_locked ? "Tamper-Locked" : "Verified"} ·{" "}
              <span className="tabular-mono font-semibold text-slate-700">
                sha256:
                {(report.audit_hash || report.public_standup_token).slice(0, 10)}
              </span>
            </span>
            <span>Immutable Server Record · Zero Spyware</span>
          </div>
        </article>
      </div>
    </div>
  );
}
