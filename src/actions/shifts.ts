"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { sendStandupEmail } from "@/lib/email";
import { createAndShareStandupDoc } from "@/lib/google-drive";
import { FREE_LIMITS, getStartOfCurrentMonthISO } from "@/lib/plans";
import type { CompletedTask, EmailDeliveryStatus } from "@/types/database";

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
      public_standup_token,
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

  if (
    isPro &&
    client.auto_drive_share &&
    profile?.google_drive_connected &&
    profile?.google_refresh_token
  ) {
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

  // 2. Automated Boss Email via Resend (Free: 5/month cap to prevent quota abuse; Pro: unlimited)
  let emailDeliveryStatus: EmailDeliveryStatus = "skipped";
  let emailError: string | undefined;

  if (client.auto_email_standup) {
    let canSendEmail = true;
    if (!isPro) {
      const monthStart = getStartOfCurrentMonthISO();
      const { count: sentCount } = await supabase
        .from("shifts")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("email_delivery_status", "sent")
        .gte("ended_at", monthStart);

      if ((sentCount ?? 0) >= FREE_LIMITS.maxStandupEmailsPerMonth) {
        canSendEmail = false;
        emailDeliveryStatus = "skipped";
        emailError = `Monthly Free limit of ${FREE_LIMITS.maxStandupEmailsPerMonth} auto-emails reached. Copy the public link below or upgrade to Pro for unlimited emails.`;
      }
    }

    if (canSendEmail) {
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

  // 3. Persist completed shift record
  const { error: updateErr } = await supabase
    .from("shifts")
    .update({
      ended_at: endedAt,
      duration_minutes: durationMinutes,
      completed_tasks: parsed.data.completedTasks,
      handoff_note: parsed.data.handoffNote || null,
      email_delivery_status: emailDeliveryStatus,
      drive_file_url: driveFileUrl,
    })
    .eq("id", shift.id)
    .eq("user_id", user.id);

  if (updateErr) {
    return {
      success: false,
      error: updateErr.message || "Failed to save ended shift.",
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/earnings");

  const billableAmount = (durationMinutes / 60) * Number(client.hourly_rate);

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
    const monthStart = getStartOfCurrentMonthISO();
    const { count: sentCount } = await supabase
      .from("shifts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("email_delivery_status", "sent")
      .gte("ended_at", monthStart);

    if ((sentCount ?? 0) >= FREE_LIMITS.maxStandupEmailsPerMonth) {
      return {
        success: false,
        requiresUpgrade: true,
        error: `Free plan includes ${FREE_LIMITS.maxStandupEmailsPerMonth} standup emails per month. Upgrade to Pro for unlimited email dispatches.`,
      };
    }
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
