import type { SupabaseClient } from "@supabase/supabase-js";
import { calculateShiftBillable, formatDurationMinutes } from "@/lib/fx";
import type { SendPeriodDigestEmailParams } from "@/lib/email";
import type {
  Client,
  CompletedTask,
  RateType,
  ShiftCheckin,
} from "@/types/database";

export type DigestFrequency = "weekly" | "biweekly" | "monthly";

export function getDigestMeta(freq: DigestFrequency) {
  if (freq === "monthly") return { daysBack: 30, label: "Monthly" };
  if (freq === "biweekly") return { daysBack: 15, label: "15-Day" };
  return { daysBack: 7, label: "Weekly" };
}

interface ShiftRow {
  id: string;
  started_at: string;
  ended_at: string | null;
  duration_minutes: number | null;
  completed_tasks: unknown;
  handoff_note: string | null;
  checkins: unknown;
  presence_score: number | null;
  public_standup_token: string;
}

export type BuildDigestResult =
  | { ok: true; params: SendPeriodDigestEmailParams; shiftCount: number }
  | { ok: false; error: string };

export async function buildClientDigest(
  db: SupabaseClient,
  opts: {
    userId: string;
    client: Client;
    freq: DigestFrequency;
    workerName: string;
  }
): Promise<BuildDigestResult> {
  const { userId, client, freq, workerName } = opts;
  const { daysBack, label } = getDigestMeta(freq);
  const sinceIso = new Date(
    Date.now() - daysBack * 24 * 60 * 60 * 1000
  ).toISOString();

  const { data, error } = await db
    .from("shifts")
    .select(
      "id, started_at, ended_at, duration_minutes, completed_tasks, handoff_note, checkins, presence_score, public_standup_token"
    )
    .eq("user_id", userId)
    .eq("client_id", client.id)
    .not("ended_at", "is", null)
    .gte("ended_at", sinceIso)
    .order("ended_at", { ascending: true });

  if (error) {
    return { ok: false, error: error.message };
  }

  const shifts = (data ?? []) as ShiftRow[];
  if (shifts.length === 0) {
    return {
      ok: false,
      error: `No completed shifts found in the last ${daysBack} days for ${client.company_name || client.client_name}.`,
    };
  }

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "https://shiftpulse-drab.vercel.app"
  ).replace(/\/$/, "");

  const rateType = (client.rate_type as RateType) || "hourly";
  const totalMinutes = shifts.reduce(
    (sum, s) => sum + (s.duration_minutes || 0),
    0
  );
  const avgPresenceScore = Math.round(
    shifts.reduce((sum, s) => sum + (s.presence_score ?? 100), 0) /
      shifts.length
  );
  const totalCheckins = shifts.reduce(
    (sum, s) =>
      sum + (Array.isArray(s.checkins) ? (s.checkins as ShiftCheckin[]).length : 0),
    0
  );
  const totalBillable = shifts.reduce(
    (sum, s) =>
      sum +
      calculateShiftBillable(
        s.duration_minutes || 0,
        Number(client.hourly_rate),
        rateType
      ),
    0
  );

  const deliverables: string[] = [];
  const dayMap = new Map<
    string,
    {
      minutes: number;
      presenceSum: number;
      shifts: number;
      tasks: string[];
      notes: string[];
    }
  >();

  const dateFormatter = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: client.client_timezone || "UTC",
  });

  for (const s of shifts) {
    const dayKey = dateFormatter.format(new Date(s.ended_at || s.started_at));
    const entry = dayMap.get(dayKey) ?? {
      minutes: 0,
      presenceSum: 0,
      shifts: 0,
      tasks: [],
      notes: [],
    };
    entry.minutes += s.duration_minutes || 0;
    entry.presenceSum += s.presence_score ?? 100;
    entry.shifts += 1;

    const tasks = Array.isArray(s.completed_tasks)
      ? (s.completed_tasks as CompletedTask[])
      : [];
    for (const t of tasks) {
      if (!t.done) continue;
      if (!entry.tasks.includes(t.label)) entry.tasks.push(t.label);
      if (!deliverables.includes(t.label)) deliverables.push(t.label);
    }
    const note = s.handoff_note?.trim();
    if (note) entry.notes.push(note);
    dayMap.set(dayKey, entry);
  }

  const dailyNotes = Array.from(dayMap.entries()).map(([date, e]) => ({
    date,
    duration: formatDurationMinutes(e.minutes),
    presence: Math.round(e.presenceSum / e.shifts),
    tasks: e.tasks,
    note: e.notes.join("\n"),
  }));

  return {
    ok: true,
    shiftCount: shifts.length,
    params: {
      to: client.contact_email,
      workerName,
      clientName: client.client_name,
      companyName: client.company_name,
      periodLabel: label,
      totalShifts: shifts.length,
      totalMinutes,
      avgPresenceScore,
      totalCheckins,
      billingCurrency: client.billing_currency,
      totalBillable,
      deliverables,
      dailyNotes,
      reportLinks: [...shifts].reverse().map((s) => ({
        date: new Date(s.ended_at || s.started_at).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
        url: `${appUrl}/standup/${s.public_standup_token}`,
        duration: formatDurationMinutes(s.duration_minutes || 0),
        presence: s.presence_score ?? 100,
      })),
    },
  };
}
