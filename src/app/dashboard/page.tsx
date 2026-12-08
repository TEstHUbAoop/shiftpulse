import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Plus,
  Receipt,
  Users,
} from "lucide-react";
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

  // Run all 4 database queries in parallel for near-instant load
  const [
    { data: profile },
    { data: clientsData },
    { data: activeShiftRaw },
    { data: recentRaw },
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase
      .from("clients")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("created_at", { ascending: true }),
    supabase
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
      .maybeSingle(),
    supabase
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
      .limit(20),
  ]);

  const isPro = profile?.plan_tier === "pro";
  const clients = (clientsData ?? []) as Client[];

  const activeShift: ShiftWithClient | null = activeShiftRaw
    ? ({
        ...activeShiftRaw,
        clients: Array.isArray(activeShiftRaw.clients)
          ? activeShiftRaw.clients[0] ?? null
          : activeShiftRaw.clients,
      } as ShiftWithClient)
    : null;

  const fourteenDaysAgoMs = Date.now() - 14 * 24 * 60 * 60 * 1000;
  const recentShifts: ShiftWithClient[] = (recentRaw ?? [])
    .filter((row) =>
      isPro
        ? true
        : row.ended_at
          ? new Date(row.ended_at).getTime() >= fourteenDaysAgoMs
          : true
    )
    .map((row) => ({
      ...row,
      clients: Array.isArray(row.clients) ? row.clients[0] ?? null : row.clients,
    })) as ShiftWithClient[];

  const totalMinutesLogged = recentShifts.reduce(
    (sum, s) => sum + (s.duration_minutes || 0),
    0
  );
  const unbilledCount = recentShifts.filter((s) => !s.is_invoiced).length;
  const approvedCount = recentShifts.filter((s) =>
    Boolean(s.client_approved_at)
  ).length;

  const firstName =
    profile?.full_name?.trim().split(/\s+/)[0] ||
    user.email?.split("@")[0] ||
    "there";

  // Smart greeting: brand-new users, returning users (2+ days away), or a time-of-day greeting
  const accountAgeHours =
    (Date.now() - new Date(user.created_at).getTime()) / 3_600_000;
  const lastActivityIso =
    activeShift?.started_at || recentShifts[0]?.ended_at || null;
  const daysSinceActivity = lastActivityIso
    ? Math.floor((Date.now() - new Date(lastActivityIso).getTime()) / 86_400_000)
    : null;
  const isNewUser = accountAgeHours < 48 && recentShifts.length === 0 && !activeShift;

  const homeTz = profile?.home_timezone || "Asia/Manila";
  let localHour = 9;
  try {
    localHour = Number(
      new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        hour12: false,
        timeZone: homeTz,
      }).format(new Date())
    ) % 24;
  } catch {
    // keep default
  }
  const timeGreeting =
    localHour < 12 ? "Good morning" : localHour < 18 ? "Good afternoon" : "Good evening";

  let greetingTitle = `${timeGreeting}, ${firstName}`;
  let greetingSubtitle =
    "Track live shifts, log verified work check-ins, and send clean standup reports to your clients.";

  if (isNewUser) {
    greetingTitle = `Welcome to ShiftPulse, ${firstName}`;
    greetingSubtitle =
      clients.length === 0
        ? "Let's set up your workspace. Add your first client, then clock in to start building verified proof of work."
        : "You're all set. Clock in below to record your first verified shift for your client.";
  } else if (daysSinceActivity !== null && daysSinceActivity >= 2) {
    greetingTitle = `Welcome back, ${firstName}`;
    greetingSubtitle = `It's been ${daysSinceActivity} days since your last shift. Clock in when you're ready and your client report picks up right where you left off.`;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {greetingTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{greetingSubtitle}</p>
        </div>

        <Link
          href="/dashboard/clients"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Client
        </Link>
      </div>

      {params.upgraded === "true" && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            ShiftPulse Pro is active. Unlimited clients, automated boss emails,
            Google Drive sharing, and BIR CSV exports are unlocked.
          </span>
        </div>
      )}

      {clients.length === 0 && (
        <div className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-600">
              Quick setup (1 minute)
            </div>
            <h2 className="mt-1 text-base font-bold text-slate-900">
              Add your first international client to start tracking shifts
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Set their billing cycle (hourly, daily, 15-day, or monthly),
              timezone, and boss email once.
            </p>
          </div>
          <Link
            href="/dashboard/clients"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            Add First Client
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <div className="surface-card rounded-2xl px-5 py-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Logged ({isPro ? "recent" : "14 days"})
            </span>
            <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          </div>
          <div className="mt-2 tabular-mono text-2xl font-semibold tracking-tight text-slate-900">
            {formatDurationMinutes(totalMinutesLogged)}
          </div>
        </div>
        <div className="surface-card rounded-2xl px-5 py-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Active clients
            </span>
            <Users className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          </div>
          <div className="mt-2 tabular-mono text-2xl font-semibold tracking-tight text-slate-900">
            {clients.length}
            {!isPro && (
              <span className="ml-1 text-xs font-medium text-slate-400">
                / {FREE_LIMITS.maxClients}
              </span>
            )}
          </div>
        </div>
        <div className="surface-card rounded-2xl px-5 py-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Unbilled shifts
            </span>
            <Receipt className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="tabular-mono text-2xl font-semibold tracking-tight text-slate-900">
              {unbilledCount}
            </span>
            {unbilledCount > 0 && (
              <Link
                href="/dashboard/earnings"
                className="text-xs font-semibold text-sky-600 hover:underline"
              >
                Invoice →
              </Link>
            )}
          </div>
        </div>
        <div className="surface-card rounded-2xl px-5 py-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Client approved
            </span>
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
          </div>
          <div className="mt-2 tabular-mono text-2xl font-semibold tracking-tight text-emerald-600">
            {approvedCount}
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
