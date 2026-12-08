"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { FREE_LIMITS } from "@/lib/plans";
import { sendPeriodDigestEmail } from "@/lib/email";
import {
  calculateShiftBillable,
  formatCurrency,
  formatDurationMinutes,
} from "@/lib/fx";
import type { CompletedTask, RateType, ShiftCheckin } from "@/types/database";

const clientInputSchema = z.object({
  client_name: z.string().trim().min(1, "Client name is required.").max(120),
  company_name: z.string().trim().max(120).optional().default(""),
  contact_email: z.string().trim().email("Enter a valid boss/client email."),
  client_timezone: z.string().trim().min(2, "Select a client timezone."),
  billing_currency: z.enum(["USD", "AUD", "GBP", "EUR"]),
  rate_type: z.enum(["hourly", "daily", "biweekly", "monthly"]).default("hourly"),
  report_frequency: z
    .enum(["per_shift", "weekly", "biweekly", "monthly"])
    .default("per_shift"),
  hourly_rate: z.coerce
    .number()
    .min(0, "Rate cannot be negative.")
    .max(1000000, "Rate is out of range."),
  auto_email_standup: z.boolean().default(false),
  auto_drive_share: z.boolean().default(false),
  is_active: z.boolean().optional().default(true),
});

const updateClientSchema = clientInputSchema.extend({
  id: z.string().uuid(),
});

export interface ClientActionResult {
  success: boolean;
  error?: string;
  requiresUpgrade?: boolean;
}

export async function createClientRecord(
  input: z.infer<typeof clientInputSchema>
): Promise<ClientActionResult> {
  const parsed = clientInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message ?? "Invalid client details.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Authentication required." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("plan_tier")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    await supabase.from("profiles").insert({
      id: user.id,
      full_name:
        user.user_metadata?.full_name || user.email?.split("@")[0] || null,
    });
  }

  const isPro = profile?.plan_tier === "pro";

  if (!isPro) {
    const { count } = await supabase
      .from("clients")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);

    if ((count ?? 0) >= FREE_LIMITS.maxClients) {
      return {
        success: false,
        requiresUpgrade: true,
        error: `Starter plan is limited to ${FREE_LIMITS.maxClients} client. Upgrade to ShiftPulse Pro for unlimited international clients.`,
      };
    }

    if (parsed.data.auto_email_standup) {
      return {
        success: false,
        requiresUpgrade: true,
        error:
          "Automated Boss Standup Emails on shift end is a ShiftPulse Pro feature. Free users can copy the public /standup link manually.",
      };
    }

    if (parsed.data.auto_drive_share) {
      return {
        success: false,
        requiresUpgrade: true,
        error: "Auto-Share Google Drive Docs is a ShiftPulse Pro feature.",
      };
    }
  }

  const { error } = await supabase.from("clients").insert({
    user_id: user.id,
    client_name: parsed.data.client_name,
    company_name: parsed.data.company_name || null,
    contact_email: parsed.data.contact_email,
    client_timezone: parsed.data.client_timezone,
    billing_currency: parsed.data.billing_currency,
    rate_type: parsed.data.rate_type,
    report_frequency: parsed.data.report_frequency,
    hourly_rate: parsed.data.hourly_rate,
    auto_email_standup: isPro ? parsed.data.auto_email_standup : false,
    auto_drive_share: isPro ? parsed.data.auto_drive_share : false,
    is_active: true,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/clients");
  revalidatePath("/dashboard/schedule");
  return { success: true };
}

export async function updateClientRecord(
  input: z.infer<typeof updateClientSchema>
): Promise<ClientActionResult> {
  const parsed = updateClientSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message ?? "Invalid client update.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Authentication required." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("plan_tier")
    .eq("id", user.id)
    .single();

  const isPro = profile?.plan_tier === "pro";

  if (!isPro && parsed.data.auto_email_standup) {
    return {
      success: false,
      requiresUpgrade: true,
      error: "Automated Boss Standup Emails requires ShiftPulse Pro.",
    };
  }

  if (!isPro && parsed.data.auto_drive_share) {
    return {
      success: false,
      requiresUpgrade: true,
      error: "Auto-Share Google Drive Docs requires ShiftPulse Pro.",
    };
  }

  const { error } = await supabase
    .from("clients")
    .update({
      client_name: parsed.data.client_name,
      company_name: parsed.data.company_name || null,
      contact_email: parsed.data.contact_email,
      client_timezone: parsed.data.client_timezone,
      billing_currency: parsed.data.billing_currency,
      rate_type: parsed.data.rate_type,
      report_frequency: parsed.data.report_frequency,
      hourly_rate: parsed.data.hourly_rate,
      auto_email_standup: isPro ? parsed.data.auto_email_standup : false,
      auto_drive_share: isPro ? parsed.data.auto_drive_share : false,
      is_active: parsed.data.is_active,
    })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/clients");
  revalidatePath("/dashboard/schedule");
  return { success: true };
}

export async function sendClientPeriodDigest(
  clientId: string,
  overridePeriod?: "weekly" | "biweekly" | "monthly"
): Promise<ClientActionResult> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Authentication required." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, plan_tier")
    .eq("id", user.id)
    .single();

  if (profile?.plan_tier !== "pro") {
    return {
      success: false,
      requiresUpgrade: true,
      error:
        "Sending Weekly, 15-Day, or Monthly Executive Digest emails is a ShiftPulse Pro feature.",
    };
  }

  const { data: client } = await supabase
    .from("clients")
    .select("*")
    .eq("id", clientId)
    .eq("user_id", user.id)
    .single();

  if (!client) {
    return { success: false, error: "Client not found." };
  }

  const freq =
    overridePeriod ||
    (client.report_frequency && client.report_frequency !== "per_shift"
      ? client.report_frequency
      : "weekly");
  const daysBack = freq === "monthly" ? 30 : freq === "biweekly" ? 15 : 7;
  const periodLabel =
    freq === "monthly" ? "Monthly" : freq === "biweekly" ? "15-Day" : "Weekly";
  const sinceIso = new Date(
    Date.now() - daysBack * 24 * 60 * 60 * 1000
  ).toISOString();

  const { data: shifts } = await supabase
    .from("shifts")
    .select("*")
    .eq("user_id", user.id)
    .eq("client_id", client.id)
    .not("ended_at", "is", null)
    .gte("ended_at", sinceIso)
    .order("ended_at", { ascending: false });

  if (!shifts || shifts.length === 0) {
    return {
      success: false,
      error: `No completed shifts found in the last ${daysBack} days for ${client.company_name || client.client_name}.`,
    };
  }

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
      sum +
      (Array.isArray(s.checkins) ? (s.checkins as ShiftCheckin[]).length : 0),
    0
  );
  const totalBillable = shifts.reduce(
    (sum, s) =>
      sum +
      calculateShiftBillable(
        s.duration_minutes || 0,
        Number(client.hourly_rate),
        (client.rate_type as RateType) || "hourly"
      ),
    0
  );

  const deliverables: string[] = [];
  for (const s of shifts) {
    const tasks = Array.isArray(s.completed_tasks)
      ? (s.completed_tasks as CompletedTask[])
      : [];
    for (const t of tasks) {
      if (t.done) deliverables.push(t.label);
    }
  }

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  ).replace(/\/$/, "");

  const res = await sendPeriodDigestEmail({
    to: client.contact_email,
    workerName:
      profile?.full_name || user.email?.split("@")[0] || "ShiftPulse Worker",
    clientName: client.client_name,
    companyName: client.company_name,
    periodLabel,
    totalShifts: shifts.length,
    totalMinutes,
    avgPresenceScore,
    totalCheckins,
    billingCurrency: client.billing_currency,
    totalBillable,
    deliverables,
    reportLinks: shifts.map((s) => ({
      date: new Date(s.ended_at || s.started_at).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      url: `${appUrl}/standup/${s.public_standup_token}`,
      duration: formatDurationMinutes(s.duration_minutes || 0),
      presence: s.presence_score ?? 100,
    })),
  });

  if (!res.success) {
    return {
      success: false,
      error: res.error ?? "Failed to send period digest email.",
    };
  }

  return { success: true };
}

export async function getClientConsolidatedSummary(
  clientId: string,
  overridePeriod?: "weekly" | "biweekly" | "monthly"
): Promise<{
  success: boolean;
  error?: string;
  summaryText?: string;
  shiftCount?: number;
  periodLabel?: string;
}> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Authentication required." };
  }

  const [{ data: profile }, { data: client }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .single(),
    supabase
      .from("clients")
      .select("*")
      .eq("id", clientId)
      .eq("user_id", user.id)
      .single(),
  ]);

  if (!client) {
    return { success: false, error: "Client not found." };
  }

  const freq =
    overridePeriod ||
    (client.report_frequency && client.report_frequency !== "per_shift"
      ? client.report_frequency
      : "weekly");
  const daysBack = freq === "monthly" ? 30 : freq === "biweekly" ? 15 : 7;
  const periodLabel =
    freq === "monthly" ? "Monthly" : freq === "biweekly" ? "15-Day" : "Weekly";
  const sinceIso = new Date(
    Date.now() - daysBack * 24 * 60 * 60 * 1000
  ).toISOString();

  const { data: shifts } = await supabase
    .from("shifts")
    .select("*")
    .eq("user_id", user.id)
    .eq("client_id", client.id)
    .not("ended_at", "is", null)
    .gte("ended_at", sinceIso)
    .order("ended_at", { ascending: false });

  if (!shifts || shifts.length === 0) {
    return {
      success: false,
      error: `No completed shifts found in the last ${daysBack} days for ${client.company_name || client.client_name}.`,
    };
  }

  const totalMinutes = shifts.reduce(
    (sum, s) => sum + (s.duration_minutes || 0),
    0
  );
  const avgPresence = Math.round(
    shifts.reduce((sum, s) => sum + (s.presence_score ?? 100), 0) / shifts.length
  );
  const totalBillable = shifts.reduce(
    (sum, s) =>
      sum +
      calculateShiftBillable(
        s.duration_minutes || 0,
        Number(client.hourly_rate),
        (client.rate_type as RateType) || "hourly"
      ),
    0
  );

  const deliverables: string[] = [];
  for (const s of shifts) {
    const tasks = Array.isArray(s.completed_tasks)
      ? (s.completed_tasks as CompletedTask[])
      : [];
    for (const t of tasks) {
      if (t.done && !deliverables.includes(t.label)) {
        deliverables.push(t.label);
      }
    }
  }

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "https://shiftpulse-drab.vercel.app"
  ).replace(/\/$/, "");
  const workerName =
    profile?.full_name || user.email?.split("@")[0] || "ShiftPulse Worker";

  const lines = [
    `${periodLabel} Consolidated Proof-of-Work Report`,
    `Contractor: ${workerName}`,
    `Client: ${client.company_name || client.client_name} (${client.contact_email})`,
    `Total Logged: ${formatDurationMinutes(totalMinutes)} across ${shifts.length} shift${shifts.length === 1 ? "" : "s"}`,
    `Verified Active Presence: ${avgPresence}%`,
    `Billable Total: ${formatCurrency(totalBillable, client.billing_currency)}`,
    "",
    "Key Deliverables Shipped:",
    ...(deliverables.length > 0
      ? deliverables.slice(0, 15).map((d) => `• ${d}`)
      : ["• Completed scheduled shift responsibilities"]),
    "",
    "Verified Shift Links (Tamper-Locked):",
    ...shifts.map((s) => {
      const dateLabel = new Date(s.ended_at || s.started_at).toLocaleDateString(
        "en-US",
        { month: "short", day: "numeric" }
      );
      return `• ${dateLabel} (${formatDurationMinutes(s.duration_minutes || 0)}, ${s.presence_score ?? 100}% active): ${appUrl}/standup/${s.public_standup_token}`;
    }),
  ];

  return {
    success: true,
    summaryText: lines.join("\n"),
    shiftCount: shifts.length,
    periodLabel,
  };
}

export async function deleteClientRecord(
  clientId: string
): Promise<ClientActionResult> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Authentication required." };
  }

  const { error } = await supabase
    .from("clients")
    .delete()
    .eq("id", clientId)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/clients");
  revalidatePath("/dashboard/schedule");
  revalidatePath("/dashboard/earnings");
  return { success: true };
}
