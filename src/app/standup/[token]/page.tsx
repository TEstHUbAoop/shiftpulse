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
import { BrandMark } from "@/components/BrandMark";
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

  const shiftDate = new Date(
    report.ended_at || report.started_at
  ).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="obsidian-grid-bg min-h-screen bg-[#090B10] px-4 py-12 text-slate-100 sm:px-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2">
            <BrandMark size="sm" />
            <span className="font-heading text-sm font-bold text-white">
              ShiftPulse
            </span>
          </Link>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            Verified timestamp
          </span>
        </div>

        <article className="surface-card overflow-hidden rounded-2xl">
          <div className="border-b border-white/[0.08] px-6 py-6 sm:px-8">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              Shift Standup Report
            </div>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-white">
              {report.worker_name}
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Prepared for{" "}
              <span className="font-semibold text-white">
                {report.company_name || report.client_name}
              </span>
              {report.company_name ? ` (${report.client_name})` : ""} ·{" "}
              {shiftDate}
            </p>
          </div>

          <div className="grid grid-cols-1 divide-y divide-white/[0.08] border-b border-white/[0.08] bg-[#0D1119] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="px-6 py-4">
              <div className="text-[11px] font-medium text-slate-400">
                Duration
              </div>
              <div className="mt-1 tabular-mono text-xl font-semibold text-white">
                {formatDurationMinutes(report.duration_minutes)}
              </div>
            </div>

            <div className="px-6 py-4">
              <div className="text-[11px] font-medium text-slate-400">
                Billable amount
              </div>
              <div className="mt-1 tabular-mono text-xl font-semibold text-emerald-400">
                {formatCurrency(billableAmount, report.billing_currency)}
              </div>
            </div>

            <div className="px-6 py-4">
              <div className="text-[11px] font-medium text-slate-400">
                Session window
              </div>
              <div className="mt-1.5 flex items-center gap-1.5 tabular-mono text-xs font-semibold text-slate-200">
                <Clock className="h-3.5 w-3.5 text-sky-400" />
                {new Date(report.started_at).toISOString().slice(11, 16)} –{" "}
                {report.ended_at
                  ? new Date(report.ended_at).toISOString().slice(11, 16)
                  : "Active"}{" "}
                UTC
              </div>
            </div>
          </div>

          <div className="space-y-6 px-6 py-6 sm:px-8">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Completed deliverables ({completedTasks.length})
              </h2>
              {completedTasks.length === 0 ? (
                <p className="mt-3 text-sm text-slate-400">
                  Completed scheduled shift responsibilities.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {completedTasks.map((task) => (
                    <li
                      key={task.id}
                      className="flex items-start gap-2.5 rounded-lg border border-white/[0.08] bg-[#0D1119] px-3.5 py-2.5 text-sm text-slate-100"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>{task.label}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {report.handoff_note && (
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Handoff notes
                </h2>
                <div className="mt-2.5 whitespace-pre-wrap rounded-lg border border-white/[0.08] bg-[#0D1119] p-4 text-sm leading-relaxed text-slate-200">
                  {report.handoff_note}
                </div>
              </div>
            )}

            {report.drive_file_url && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
                  <FileText className="h-4 w-4" />
                  Google Drive standup document attached
                </div>
                <a
                  href={report.drive_file_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                >
                  Open document
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-[#0D1119] px-6 py-3.5 text-xs text-slate-400 sm:px-8">
            <span>
              Reference{" "}
              <span className="tabular-mono text-slate-200">
                {report.public_standup_token.slice(0, 8)}
              </span>
            </span>
            <span>Generated by ShiftPulse · Zero spyware</span>
          </div>
        </article>
      </div>
    </div>
  );
}
