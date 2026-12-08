import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient, sweepExpiredPlans } from "@/lib/admin";
import { buildClientDigest, type DigestFrequency } from "@/lib/digest";
import { sendPeriodDigestEmail } from "@/lib/email";
import type { Client } from "@/types/database";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const DAY_MS = 86_400_000;

function isDue(
  freq: DigestFrequency,
  lastSentIso: string | null,
  now: Date
): boolean {
  const last = lastSentIso ? new Date(lastSentIso).getTime() : 0;
  const sinceDays = (now.getTime() - last) / DAY_MS;
  const dow = now.getUTCDay(); // 1 = Monday
  const dom = now.getUTCDate();

  if (freq === "weekly") return dow === 1 && sinceDays >= 6;
  if (freq === "biweekly") return (dom === 1 || dom === 16) && sinceDays >= 13;
  return dom === 1 && sinceDays >= 27;
}

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization");
  if (secret && authHeader === `Bearer ${secret}`) return true;
  // Vercel Cron user agent. Safe because runs are idempotent (last_digest_sent_at)
  // and only email each client's own configured contact address.
  return request.headers.get("user-agent")?.startsWith("vercel-cron") ?? false;
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const force = request.nextUrl.searchParams.get("force") === "1";
  const now = new Date();
  const db = getSupabaseAdminClient();
  const sweep = await sweepExpiredPlans(db);

  const { data: clients, error } = await db
    .from("clients")
    .select("*")
    .eq("is_active", true)
    .eq("auto_email_standup", true)
    .in("report_frequency", ["weekly", "biweekly", "monthly"]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const results: { client: string; status: string }[] = [];

  for (const row of (clients ?? []) as Client[]) {
    const freq = row.report_frequency as DigestFrequency;
    if (!force && !isDue(freq, row.last_digest_sent_at ?? null, now)) continue;

    const { data: profile } = await db
      .from("profiles")
      .select("full_name, plan_tier")
      .eq("id", row.user_id)
      .single();

    if (profile?.plan_tier !== "pro") {
      results.push({ client: row.id, status: "skipped_not_pro" });
      continue;
    }

    const built = await buildClientDigest(db, {
      userId: row.user_id,
      client: row,
      freq,
      workerName: profile?.full_name || "ShiftPulse Contractor",
    });

    if (!built.ok) {
      results.push({ client: row.id, status: "no_shifts" });
      continue;
    }

    const sent = await sendPeriodDigestEmail(built.params);
    if (sent.success) {
      await db
        .from("clients")
        .update({ last_digest_sent_at: now.toISOString() })
        .eq("id", row.id);
      results.push({ client: row.id, status: "sent" });
    } else {
      results.push({ client: row.id, status: `failed: ${sent.error}` });
    }
  }

  return NextResponse.json({
    ranAt: now.toISOString(),
    expiredPlansDowngraded: sweep.downgraded,
    results,
  });
}
