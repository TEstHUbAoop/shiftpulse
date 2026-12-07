import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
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

  // Fetch currently running shift (ended_at IS NULL)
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

  // Fetch recent completed shifts (14-day window on Free tier, unlimited on Pro)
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#101828]">Command Center</h1>
          <p className="mt-1 text-sm text-[#475467]">
            Track live cross-border shifts and automatically dispatch verified
            Proof-of-Work standups to your clients.
          </p>
        </div>

        <Link
          href="/dashboard/clients"
          className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-3.5 py-2 text-xs font-semibold text-[#101828] transition hover:bg-[#F8F9FA]"
        >
          <Plus className="h-3.5 w-3.5" />
          Manage Clients ({clients.length})
        </Link>
      </div>

      {params.upgraded === "true" && (
        <div className="flex items-center gap-2.5 rounded-lg border border-[#ABEFC6] bg-[#ECFDF3] px-4 py-3 text-sm font-medium text-[#067647]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            Welcome to ShiftPulse Pro! Unlimited clients, Google Drive
            auto-share, and BIR CSV exports are now unlocked.
          </span>
        </div>
      )}

      {/* World Clocks */}
      <WorldClockStrip
        homeTimezone={profile?.home_timezone || "Asia/Manila"}
        clients={clients}
      />

      {/* Live Shift Timer & Auto-Dispatch */}
      <ShiftTimerCard
        clients={clients}
        activeShift={activeShift}
        isPro={isPro}
        googleDriveConnected={Boolean(profile?.google_drive_connected)}
      />

      {/* Recent Dispatched Standups */}
      <RecentStandupsTable shifts={recentShifts} isPro={isPro} />
    </div>
  );
}
