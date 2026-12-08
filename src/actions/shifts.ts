"use server";

import { createHash } from "crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { sendStandupEmail } from "@/lib/email";
import { createAndShareStandupDoc } from "@/lib/google-drive";
import { calculateShiftBillable } from "@/lib/fx";
import { FREE_LIMITS, getStartOfCurrentMonthISO } from "@/lib/plans";
import type {
  CompletedTask,
  EmailDeliveryStatus,
  PresencePing,
  RateType,
  ShiftCheckin,
} from "@/types/database";

const startShiftSchema = z.object({
  clientId: z.string().uuid("Select a valid client."),
});

const taskSchema = z.object({
  id: z.string().min(1),
  label: z.string().trim().min(1).max(300),
  done: z.boolean(),
});

const endShiftSchema = z.object({
  shiftId: z.string().uuid(),
  completedTasks: z.array(taskSchema),
  handoffNote: z.string().max(4000).optional().default(""),
});

const resendStandupSchema = z.object({
  shiftId: z.string().uuid(),
});

export interface ActionResult<T = undefined> {
  success: boolean;
  error?: string;
  requiresUpgrade?: boolean;
  data?: T;
}

export async function startShift(
  input: z.infer<typeof startShiftSchema>
): Promise<ActionResult<{ shiftId: string; startedAt: string }>> {
  const parsed = startShiftSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message ?? "Invalid client selected.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "You must be signed in to start a shift." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("plan_tier")
    .eq("id", user.id)
    .maybeSingle();

  const isPro = profile?.plan_tier === "pro";

  if (!isPro) {
    const monthStart = getStartOfCurrentMonthISO();
    const { count } = await supabase
      .from("shifts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("started_at", monthStart);

    if ((count ?? 0) >= FREE_LIMITS.maxShiftsPerMonth) {
      return {
        success: false,
        requiresUpgrade: true,
        error: `You've used all ${FREE_LIMITS.maxShiftsPerMonth} free shifts for this month. Upgrade to ShiftPulse Pro for unlimited shifts.`,
      };
    }
  }

  // Ensure no shift is currently running
  const { data: existing } = await supabase
    .from("shifts")
    .select("id")
    .eq("user_id", user.id)
    .is("ended_at", null)
    .limit(1)
    .maybeSingle();

  if (existing) {
    return {
      success: false,
      error: "You already have an active shift running. End it before starting another.",
    };
  }

  const startedAt = new Date().toISOString();
  const { data: shift, error } = await supabase
    .from("shifts")
    .insert({
      user_id: user.id,
      client_id: parsed.data.clientId,
      started_at: startedAt,
      completed_tasks: [],
      email_delivery_status: "pending",
    })
    .select("id, started_at")
    .single();

  if (error || !shift) {
    return {
      success: false,
      error: error?.message ?? "Failed to start shift.",
    };
  }

  revalidatePath("/dashboard");
  return {
    success: true,
    data: { shiftId: shift.id, startedAt: shift.started_at },
  };
}

export interface EndShiftDispatchResult {
  shiftId: string;
  durationMinutes: number;
  publicStandupToken: string;
  publicStandupUrl: string;
  emailDeliveryStatus: EmailDeliveryStatus;
  emailError?: string;
  driveFileUrl: string | null;
  driveError?: string;
  bossEmail: string;
  clientName: string;
  companyName: string | null;
  billingCurrency: "USD" | "AUD" | "GBP" | "EUR";
  billableAmount: number;
  completedTasks: CompletedTask[];
  handoffNote: string;
}

export async function endShiftAndDispatchStandup(
  input: z.infer<typeof endShiftSchema>
): Promise<ActionResult<EndShiftDispatchResult>> {
  const parsed = endShiftSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message ?? "Invalid shift submission.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Authentication required." };
  }

  const { data: shift, error: shiftErr } = await supabase
    .from("shifts")
    .select(
      `
      id,
      user_id,
      client_id,
      started_at,
      ended_at,
      checkins,
      presence_pings,
      presence_score,
      public_standup_token,
      clients (
        id,
        client_name,
        company_name,
        contact_email,
        client_timezone,
        billing_currency,
        hourly_rate,
        rate_type,
        report_frequency,
        auto_email_standup,
        auto_drive_share
      )
    `
    )
    .eq("id", parsed.data.shiftId)
    .eq("user_id", user.id)
    .single();

  if (shiftErr || !shift) {
    return { success: false, error: "Active shift not found." };
  }

  if (shift.ended_at) {
    return { success: false, error: "This shift has already been ended." };
  }

  const client = Array.isArray(shift.clients) ? shift.clients[0] : shift.clients;
  if (!client) {
    return { success: false, error: "Associated client record not found." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, plan_tier, google_drive_connected, google_refresh_token")
    .eq("id", user.id)
    .single();

  const isPro = profile?.plan_tier === "pro";

  const endedAtDate = new Date();
  const endedAt = endedAtDate.toISOString();
  const elapsedMs = Math.max(
    60_000,
    endedAtDate.getTime() - new Date(shift.started_at).getTime()
  );
  const durationMinutes = Math.max(1, Math.round(elapsedMs / 60_000));
  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  ).replace(/\/$/, "");
  const publicStandupUrl = `${appUrl}/standup/${shift.public_standup_token}`;
  const workerName =
    profile?.full_name ||
    user.user_metadata?.full_name ||
    user.email?.split("@")[0] ||
    "ShiftPulse Worker";

  // 1. Optional Pro-tier Google Drive Auto-Share
  let driveFileUrl: string | null = null;
  let driveError: string | undefined;

  if (isPro && client.auto_drive_share) {
    if (!profile?.google_drive_connected || !profile?.google_refresh_token) {
      driveError =
        "Google Drive Auto-Share is enabled for this client, but Google Drive is not connected yet. Connect it in Settings → Google Drive Auto-Share.";
    } else {
      const driveRes = await createAndShareStandupDoc({
        refreshToken: profile.google_refresh_token,
        bossEmail: client.contact_email,
        workerName,
        clientName: client.client_name,
        companyName: client.company_name,
        startedAt: shift.started_at,
        endedAt,
        durationMinutes,
        billingCurrency: client.billing_currency,
        hourlyRate: Number(client.hourly_rate),
        completedTasks: parsed.data.completedTasks,
        handoffNote: parsed.data.handoffNote || null,
        publicStandupUrl,
      });

      if (driveRes.success) {
        driveFileUrl = driveRes.fileUrl;
      } else {
        driveError = driveRes.error;
      }
    }
  }

  // 2. Automated Boss Email via Resend (Pro-only feature; respects Weekly / 15-Day / Monthly consolidation)
  let emailDeliveryStatus: EmailDeliveryStatus = "skipped";
  let emailError: string | undefined;
  const reportFreq = client.report_frequency || "per_shift";

  if (client.auto_email_standup) {
    if (!isPro) {
      emailDeliveryStatus = "skipped";
      emailError =
        "Automated boss email dispatch is a ShiftPulse Pro feature. Copy your verified public link below or upgrade to Pro.";
    } else if (reportFreq !== "per_shift") {
      const freqLabel =
        reportFreq === "monthly"
          ? "Monthly"
          : reportFreq === "biweekly"
            ? "15-Day"
            : "Weekly";
      emailDeliveryStatus = "skipped";
      emailError = `Consolidated ${freqLabel} mode: shift logged & queued for your ${freqLabel} digest (no daily email sent). Send or copy the consolidated report anytime from Clients.`;
    } else {
      const emailRes = await sendStandupEmail({
        to: client.contact_email,
        workerName,
        clientName: client.client_name,
        companyName: client.company_name,
        startedAt: shift.started_at,
        endedAt,
        durationMinutes,
        billingCurrency: client.billing_currency,
        hourlyRate: Number(client.hourly_rate),
        completedTasks: parsed.data.completedTasks,
        handoffNote: parsed.data.handoffNote || null,
        publicStandupUrl,
        driveFileUrl,
      });
      emailDeliveryStatus = emailRes.status;
      emailError = emailRes.error;
    }
  }

  // 3. Compute tamper-proof SHA-256 audit hash & lock shift record permanently
  const auditPayload = JSON.stringify({
    shiftId: shift.id,
    userId: user.id,
    clientId: shift.client_id,
    startedAt: shift.started_at,
    endedAt,
    durationMinutes,
    presenceScore: shift.presence_score ?? 100,
    presencePings: shift.presence_pings ?? [],
    checkins: shift.checkins ?? [],
    completedTasks: parsed.data.completedTasks,
  });
  const auditHash = createHash("sha256").update(auditPayload).digest("hex");

  const { error: updateErr } = await supabase
    .from("shifts")
    .update({
      ended_at: endedAt,
      duration_minutes: durationMinutes,
      completed_tasks: parsed.data.completedTasks,
      handoff_note: parsed.data.handoffNote || null,
      email_delivery_status: emailDeliveryStatus,
      drive_file_url: driveFileUrl,
      audit_hash: auditHash,
      is_locked: true,
    })
    .eq("id", shift.id)
    .eq("user_id", user.id)
    .eq("is_locked", false);

  if (updateErr) {
    return {
      success: false,
      error: updateErr.message || "Failed to save ended shift.",
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/earnings");

  const billableAmount = calculateShiftBillable(
    durationMinutes,
    Number(client.hourly_rate),
    (client.rate_type as RateType) || "hourly"
  );

  return {
    success: true,
    data: {
      shiftId: shift.id,
      durationMinutes,
      publicStandupToken: shift.public_standup_token,
      publicStandupUrl,
      emailDeliveryStatus,
      emailError,
      driveFileUrl,
      driveError,
      bossEmail: client.contact_email,
      clientName: client.client_name,
      companyName: client.company_name,
      billingCurrency: client.billing_currency,
      billableAmount,
      completedTasks: parsed.data.completedTasks,
      handoffNote: parsed.data.handoffNote || "",
    },
  };
}

export async function resendStandup(
  input: z.infer<typeof resendStandupSchema>
): Promise<ActionResult<{ emailDeliveryStatus: EmailDeliveryStatus }>> {
  const parsed = resendStandupSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Invalid shift ID." };
  }

  const supabase = await createClient();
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
        "Automated boss standup emails are a ShiftPulse Pro feature. Upgrade to Pro to email standups directly to your client.",
    };
  }

  const { data: shift } = await supabase
    .from("shifts")
    .select(
      `
      id,
      started_at,
      ended_at,
      duration_minutes,
      completed_tasks,
      handoff_note,
      public_standup_token,
      drive_file_url,
      clients (
        client_name,
        company_name,
        contact_email,
        billing_currency,
        hourly_rate
      )
    `
    )
    .eq("id", parsed.data.shiftId)
    .eq("user_id", user.id)
    .single();

  if (!shift || !shift.ended_at) {
    return { success: false, error: "Completed shift not found." };
  }

  const client = Array.isArray(shift.clients) ? shift.clients[0] : shift.clients;
  if (!client) {
    return { success: false, error: "Client not found." };
  }

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  ).replace(/\/$/, "");
  const publicStandupUrl = `${appUrl}/standup/${shift.public_standup_token}`;
  const workerName =
    profile?.full_name || user.email?.split("@")[0] || "ShiftPulse Worker";

  const emailRes = await sendStandupEmail({
    to: client.contact_email,
    workerName,
    clientName: client.client_name,
    companyName: client.company_name,
    startedAt: shift.started_at,
    endedAt: shift.ended_at,
    durationMinutes: shift.duration_minutes,
    billingCurrency: client.billing_currency,
    hourlyRate: Number(client.hourly_rate),
    completedTasks: (shift.completed_tasks as CompletedTask[]) ?? [],
    handoffNote: shift.handoff_note,
    publicStandupUrl,
    driveFileUrl: shift.drive_file_url,
  });

  await supabase
    .from("shifts")
    .update({ email_delivery_status: emailRes.status })
    .eq("id", shift.id)
    .eq("user_id", user.id);

  revalidatePath("/dashboard");

  if (!emailRes.success) {
    return {
      success: false,
      error: emailRes.error ?? "Email resend failed.",
      data: { emailDeliveryStatus: emailRes.status },
    };
  }

  return {
    success: true,
    data: { emailDeliveryStatus: emailRes.status },
  };
}

const checkinSchema = z.object({
  shiftId: z.string().uuid(),
  note: z.string().trim().min(3, "Describe what you just worked on.").max(400),
  proofUrl: z
    .string()
    .trim()
    .url("Enter a valid https:// proof link (Google Doc, Loom, Figma, PR).")
    .optional()
    .or(z.literal("")),
});

export async function logShiftCheckin(
  input: z.infer<typeof checkinSchema>
): Promise<ActionResult<{ checkins: ShiftCheckin[] }>> {
  const parsed = checkinSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message ?? "Invalid check-in entry.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Authentication required." };
  }

  const { data: shift } = await supabase
    .from("shifts")
    .select("id, checkins, ended_at")
    .eq("id", parsed.data.shiftId)
    .eq("user_id", user.id)
    .single();

  if (!shift || shift.ended_at) {
    return { success: false, error: "Active shift not found." };
  }

  const existing: ShiftCheckin[] = Array.isArray(shift.checkins)
    ? (shift.checkins as ShiftCheckin[])
    : [];

  const nextCheckin: ShiftCheckin = {
    id: `chk-${Date.now()}`,
    timestamp: new Date().toISOString(),
    note: parsed.data.note,
    proof_url: parsed.data.proofUrl ? parsed.data.proofUrl : null,
  };

  const updated = [...existing, nextCheckin];

  const { error } = await supabase
    .from("shifts")
    .update({ checkins: updated })
    .eq("id", shift.id)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard");
  return { success: true, data: { checkins: updated } };
}

export async function approvePublicStandup(
  token: string
): Promise<ActionResult<{ approvedAt: string }>> {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      token
    )
  ) {
    return { success: false, error: "Invalid report token." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("approve_public_standup", {
    p_token: token,
  });

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Unable to record approval.",
    };
  }

  revalidatePath(`/standup/${token}`);
  revalidatePath("/dashboard");
  return { success: true, data: { approvedAt: String(data) } };
}

const presencePingSchema = z.object({
  shiftId: z.string().uuid(),
  status: z.enum(["confirmed", "missed"]),
  source: z.enum(["prompt", "auto_activity"]).default("prompt"),
});

export async function recordPresencePing(
  input: z.infer<typeof presencePingSchema>
): Promise<ActionResult<{ presencePings: PresencePing[]; presenceScore: number }>> {
  const parsed = presencePingSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Invalid presence ping." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Authentication required." };
  }

  const { data: shift } = await supabase
    .from("shifts")
    .select("id, presence_pings, ended_at, is_locked")
    .eq("id", parsed.data.shiftId)
    .eq("user_id", user.id)
    .single();

  if (!shift || shift.ended_at || shift.is_locked) {
    return { success: false, error: "Active shift not found." };
  }

  const existing: PresencePing[] = Array.isArray(shift.presence_pings)
    ? (shift.presence_pings as PresencePing[])
    : [];

  const nextPing: PresencePing = {
    id: `ping-${Date.now()}`,
    timestamp: new Date().toISOString(),
    status: parsed.data.status,
    source: parsed.data.source,
  };

  const updated = [...existing, nextPing];
  const confirmedCount = updated.filter((p) => p.status === "confirmed").length;
  const presenceScore = Math.round((confirmedCount / updated.length) * 100);

  const { error } = await supabase
    .from("shifts")
    .update({
      presence_pings: updated,
      presence_score: presenceScore,
    })
    .eq("id", shift.id)
    .eq("user_id", user.id)
    .eq("is_locked", false);

  if (error) {
    return { success: false, error: error.message };
  }

  return {
    success: true,
    data: { presencePings: updated, presenceScore },
  };
}

export async function switchClientShift(input: {
  currentShiftId: string;
  nextClientId: string;
  completedTasks: CompletedTask[];
  handoffNote: string;
}): Promise<ActionResult<{ newShiftId: string; newStartedAt: string }>> {
  const supabase = await createClient();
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

  if (profile?.plan_tier !== "pro") {
    return {
      success: false,
      requiresUpgrade: true,
      error:
        "1-Click Switch Client is a ShiftPulse Pro feature for multi-client contractors.",
    };
  }

  const endRes = await endShiftAndDispatchStandup({
    shiftId: input.currentShiftId,
    completedTasks: input.completedTasks,
    handoffNote: input.handoffNote,
  });

  if (!endRes.success) {
    return { success: false, error: endRes.error };
  }

  const startRes = await startShift({ clientId: input.nextClientId });
  if (!startRes.success || !startRes.data) {
    return { success: false, error: startRes.error };
  }

  return {
    success: true,
    data: {
      newShiftId: startRes.data.shiftId,
      newStartedAt: startRes.data.startedAt,
    },
  };
}

const draftSchema = z.object({
  shiftId: z.string().uuid(),
  completedTasks: z.array(taskSchema),
  handoffNote: z.string().max(4000).optional().default(""),
});

export async function saveActiveShiftDraft(
  input: z.infer<typeof draftSchema>
): Promise<ActionResult> {
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Invalid draft payload." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Authentication required." };
  }

  const { error } = await supabase
    .from("shifts")
    .update({
      completed_tasks: parsed.data.completedTasks,
      handoff_note: parsed.data.handoffNote || null,
    })
    .eq("id", parsed.data.shiftId)
    .eq("user_id", user.id)
    .eq("is_locked", false)
    .is("ended_at", null);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}
