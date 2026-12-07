import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CheckCircle2, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatDurationMinutes } from "@/lib/fx";
import { FREE_LIMITS } from "@/lib/plans";
import { WorldClockStrip } from "@/components/WorldClockStrip";
import { ShiftTimerCard } from "@/components/ShiftTimerCard";
import { RecentStandupsTable } from "@/components/RecentStandupsTable";
import type { Client, ShiftWithClient } from "@/types/database";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ upgraded?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  const isPro = profile?.plan_tier === "pro";

  const { data: clientsData } = await supabase
    .from("clients")
    .select("*")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .order("created_at", { ascending: true });

  const clients = (clientsData ?? []) as Client[];

  const { data: activeShiftRaw } = await supabase
    .from("shifts")
    .select(
      `
      *,
      clients (
        id,
        client_name,
        company_name,
        contact_email,
        client_timezone,
        billing_currency,
        hourly_rate,
        rate_type,
        auto_email_standup,
        auto_drive_share
      )
    `
    )
    .eq("user_id", user.id)
    .is("ended_at", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const activeShift: ShiftWithClient | null = activeShiftRaw
    ? ({
        ...activeShiftRaw,
        clients: Array.isArray(activeShiftRaw.clients)
          ? activeShiftRaw.clients[0] ?? null
          : activeShiftRaw.clients,
      } as ShiftWithClient)
    : null;

  let recentQuery = supabase
    .from("shifts")
    .select(
      `
      *,
      clients (
        id,
        client_name,
        company_name,
        contact_email,
        client_timezone,
        billing_currency,
        hourly_rate,
        rate_type,
        auto_email_standup,
        auto_drive_share
      )
    `
    )
    .eq("user_id", user.id)
    .not("ended_at", "is", null)
    .order("ended_at", { ascending: false })
    .limit(20);

  if (!isPro) {
    const fourteenDaysAgo = new Date(
      Date.now() - 14 * 24 * 60 * 60 * 1000
    ).toISOString();
    recentQuery = recentQuery.gte("ended_at", fourteenDaysAgo);
  }

  const { data: recentRaw } = await recentQuery;
  const recentShifts: ShiftWithClient[] = (recentRaw ?? []).map((row) => ({
    ...row,
    clients: Array.isArray(row.clients) ? row.clients[0] ?? null : row.clients,
  })) as ShiftWithClient[];

  const totalMinutesLogged = recentShifts.reduce(
    (sum, s) => sum + (s.duration_minutes || 0),
    0
  );
  const unbilledCount = recentShifts.filter((s) => !s.is_invoiced).length;
  const dispatchedCount = recentShifts.filter(
    (s) => s.email_delivery_status === "sent"
  ).length;

  const firstName =
    profile?.full_name?.trim().split(/\s+/)[0] ||
    user.email?.split("@")[0] ||
    "there";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-white">
            Good day, {firstName}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Log your shift, verify deliverables, and dispatch client standups
            automatically.
          </p>
        </div>

        <Link
          href="/dashboard/clients"
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/[0.1]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Client
        </Link>
      </div>

      {params.upgraded === "true" && (
        <div className="flex items-center gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            ShiftPulse Pro is active. Unlimited clients, Google Drive
            auto-share, and BIR CSV exports are unlocked.
          </span>
        </div>
      )}

      {clients.length === 0 && (
        <div className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-xl p-5">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Quick setup · 1 minute
            </div>
            <h2 className="mt-1 text-sm font-bold text-white">
              Add your first international client to start tracking shifts
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Enter their hourly rate, timezone, and email once. Every shift you
              complete will dispatch a verified proof-of-work report
              automatically.
            </p>
          </div>
          <Link
            href="/dashboard/clients"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            Add First Client
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="surface-card rounded-xl px-4 py-3.5">
          <div className="text-[11px] font-medium text-slate-400">
            Logged ({isPro ? "recent" : "14d"})
          </div>
          <div className="mt-1 tabular-mono text-xl font-semibold text-white">
            {formatDurationMinutes(totalMinutesLogged)}
          </div>
        </div>
        <div className="surface-card rounded-xl px-4 py-3.5">
          <div className="text-[11px] font-medium text-slate-400">
            Active clients
          </div>
          <div className="mt-1 tabular-mono text-xl font-semibold text-white">
            {clients.length}
            {!isPro && (
              <span className="ml-1 text-xs font-normal text-slate-500">
                / {FREE_LIMITS.maxClients}
              </span>
            )}
          </div>
        </div>
        <div className="surface-card rounded-xl px-4 py-3.5">
          <div className="text-[11px] font-medium text-slate-400">
            Unbilled shifts
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="tabular-mono text-xl font-semibold text-white">
              {unbilledCount}
            </span>
            {unbilledCount > 0 && (
              <Link
                href="/dashboard/earnings"
                className="text-[11px] font-semibold text-sky-400 hover:underline"
              >
                Invoice →
              </Link>
            )}
          </div>
        </div>
        <div className="surface-card rounded-xl px-4 py-3.5">
          <div className="text-[11px] font-medium text-slate-400">
            Standups emailed
          </div>
          <div className="mt-1 tabular-mono text-xl font-semibold text-emerald-400">
            {isPro ? (
              dispatchedCount
            ) : (
              <span className="text-xs font-semibold text-amber-300">
                Pro feature
              </span>
            )}
          </div>
        </div>
      </div>

      <WorldClockStrip
        homeTimezone={profile?.home_timezone || "Asia/Manila"}
        clients={clients}
      />

      <ShiftTimerCard
        clients={clients}
        activeShift={activeShift}
        isPro={isPro}
        googleDriveConnected={Boolean(profile?.google_drive_connected)}
      />

      <RecentStandupsTable shifts={recentShifts} isPro={isPro} />
    </div>
  );
}
