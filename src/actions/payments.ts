"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient, requireSuperAdmin } from "@/lib/admin";
import { sendNotificationEmail } from "@/lib/email";
import {
  DEFAULT_MAINTENANCE_NOTE,
  type AdminPaymentRow,
  type PaymentConfig,
  type PaymentRequestRow,
} from "@/types/support";

const APP_URL = (
  process.env.NEXT_PUBLIC_APP_URL || "https://shiftpulse-drab.vercel.app"
).replace(/\/$/, "");

const PLAN_PRICES = { monthly: 9, yearly: 79 } as const;
const DAY_MS = 86_400_000;

interface Result<T = undefined> {
  success: boolean;
  error?: string;
  data?: T;
}

function rowsToConfig(
  rows: { key: string; value: string | null }[] | null
): PaymentConfig {
  const map = new Map((rows ?? []).map((r) => [r.key, r.value ?? ""]));
  return {
    polarLive: map.get("polar_live") === "true",
    instructions: map.get("manual_instructions") ?? "",
    paymentLink: map.get("manual_payment_link") ?? "",
    qrUrl: map.get("manual_qr_url") ?? "",
    maintenanceNote: map.get("maintenance_note") || DEFAULT_MAINTENANCE_NOTE,
  };
}

export async function getPaymentConfig(): Promise<
  Result<{ config: PaymentConfig; latest: PaymentRequestRow | null }>
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Authentication required." };

  const [{ data: settings }, { data: latest }] = await Promise.all([
    supabase.from("platform_settings").select("key, value"),
    supabase
      .from("payment_requests")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return {
    success: true,
    data: {
      config: rowsToConfig(settings),
      latest: (latest as PaymentRequestRow | null) ?? null,
    },
  };
}

const submitSchema = z.object({
  plan: z.enum(["monthly", "yearly"]),
  method: z.string().trim().min(2, "Enter the payment method you used.").max(60),
  reference: z
    .string()
    .trim()
    .min(2, "Enter your payment reference or transaction number.")
    .max(200),
  proofUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default("")
    .refine((v) => v === "" || /^https?:\/\//i.test(v), "Proof link must start with http(s)://"),
  agreed: z.literal(true, {
    errorMap: () => ({ message: "You must agree to the privacy and security terms first." }),
  }),
});

export async function submitPaymentRequest(
  input: z.infer<typeof submitSchema>
): Promise<Result> {
  const parsed = submitSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0]?.message ?? "Invalid details." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Please sign in first." };

  const { data: pending } = await supabase
    .from("payment_requests")
    .select("id")
    .eq("user_id", user.id)
    .eq("status", "pending")
    .limit(1)
    .maybeSingle();
  if (pending) {
    return {
      success: false,
      error: "You already have a payment waiting for approval. We'll activate your plan shortly.",
    };
  }

  const { plan, method, reference, proofUrl } = parsed.data;
  const { error } = await supabase.from("payment_requests").insert({
    user_id: user.id,
    plan,
    amount: PLAN_PRICES[plan],
    currency: "USD",
    method,
    reference,
    proof_url: proofUrl || null,
    status: "pending",
    agreed_terms_at: new Date().toISOString(),
  });
  if (error) return { success: false, error: error.message };

  // Alert the founder inside the support inbox (and by email when possible)
  const note = `Payment submitted: ${plan} plan (USD ${PLAN_PRICES[plan]}) via ${method}. Reference: ${reference}${proofUrl ? `\nProof: ${proofUrl}` : ""}\nAgreed to privacy & security terms.`;
  await supabase.from("support_messages").insert({
    user_id: user.id,
    sender_role: "user",
    category: "payment",
    body: note,
    read_by_user: true,
  });

  try {
    const envTo = process.env.ADMIN_NOTIFY_EMAIL?.trim();
    if (envTo) {
      await sendNotificationEmail({
        to: envTo,
        subject: `[ShiftPulse payment] ${user.email} submitted a ${plan} payment`,
        heading: "Payment awaiting approval",
        body: `${user.email}\n\n${note}`,
        ctaLabel: "Review payment",
        ctaUrl: `${APP_URL}/dashboard/admin#payments`,
      });
    }
  } catch {
    // ignore
  }

  revalidatePath("/dashboard/admin");
  return { success: true };
}

// ---------- Super Admin ----------

export async function adminGetPayments(): Promise<
  Result<{ requests: AdminPaymentRow[]; config: PaymentConfig }>
> {
  const adminUser = await requireSuperAdmin();
  if (!adminUser) return { success: false, error: "Super Admin access required." };

  const admin = getSupabaseAdminClient();
  const [{ data: reqs }, { data: settings }, { data: authList }, { data: profiles }] =
    await Promise.all([
      admin
        .from("payment_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),
      admin.from("platform_settings").select("key, value"),
      admin.auth.admin.listUsers({ page: 1, perPage: 500 }),
      admin.from("profiles").select("id, full_name"),
    ]);

  const emailMap = new Map(
    (authList?.users ?? []).map((u) => [u.id, u.email ?? "unknown"])
  );
  const nameMap = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));

  const requests = ((reqs ?? []) as PaymentRequestRow[]).map((r) => ({
    ...r,
    email: emailMap.get(r.user_id) ?? "unknown",
    fullName: nameMap.get(r.user_id) ?? null,
  }));

  return { success: true, data: { requests, config: rowsToConfig(settings) } };
}

const settingsSchema = z.object({
  polarLive: z.boolean(),
  instructions: z.string().trim().max(2000),
  paymentLink: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || /^https?:\/\//i.test(v), "Payment link must start with http(s)://"),
  qrUrl: z
    .string()
    .trim()
    .max(450_000)
    .refine(
      (v) => v === "" || /^https:\/\//i.test(v) || /^data:image\/(png|jpeg|webp);base64,/i.test(v),
      "QR must be an https image URL or an uploaded PNG/JPG."
    ),
  maintenanceNote: z.string().trim().max(1000),
});

export async function adminSavePaymentSettings(
  input: z.infer<typeof settingsSchema>
): Promise<Result> {
  const adminUser = await requireSuperAdmin();
  if (!adminUser) return { success: false, error: "Super Admin access required." };

  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0]?.message ?? "Invalid settings." };
  }

  const s = parsed.data;
  const now = new Date().toISOString();
  const admin = getSupabaseAdminClient();
  const { error } = await admin.from("platform_settings").upsert(
    [
      { key: "polar_live", value: s.polarLive ? "true" : "false", updated_at: now },
      { key: "manual_instructions", value: s.instructions, updated_at: now },
      { key: "manual_payment_link", value: s.paymentLink, updated_at: now },
      { key: "manual_qr_url", value: s.qrUrl, updated_at: now },
      { key: "maintenance_note", value: s.maintenanceNote, updated_at: now },
    ],
    { onConflict: "key" }
  );
  if (error) return { success: false, error: error.message };

  revalidatePath("/dashboard/admin");
  return { success: true };
}

export async function adminReviewPayment(input: {
  id: string;
  decision: "approved" | "rejected";
  note?: string;
}): Promise<Result<{ message: string }>> {
  const adminUser = await requireSuperAdmin();
  if (!adminUser) return { success: false, error: "Super Admin access required." };

  const parsed = z
    .object({
      id: z.string().uuid(),
      decision: z.enum(["approved", "rejected"]),
      note: z.string().trim().max(500).optional().default(""),
    })
    .safeParse(input);
  if (!parsed.success) return { success: false, error: "Invalid review request." };

  const admin = getSupabaseAdminClient();
  const { data: req } = await admin
    .from("payment_requests")
    .select("*")
    .eq("id", parsed.data.id)
    .single();
  if (!req) return { success: false, error: "Payment request not found." };
  if (req.status !== "pending") {
    return { success: false, error: `This request was already ${req.status}.` };
  }

  let message = "Payment rejected.";
  let userNote = parsed.data.note
    ? `Your payment could not be verified: ${parsed.data.note}`
    : "Your payment could not be verified. Please message us so we can sort it out.";

  if (parsed.data.decision === "approved") {
    const { data: profile } = await admin
      .from("profiles")
      .select("subscription_status")
      .eq("id", req.user_id)
      .single();

    let startMs = Date.now();
    const existing = profile?.subscription_status ?? "";
    if (existing.startsWith("manual_until_")) {
      const existingMs = new Date(existing.replace("manual_until_", "")).getTime();
      if (!Number.isNaN(existingMs) && existingMs > startMs) startMs = existingMs;
    }

    const days = req.plan === "yearly" ? 366 : 31;
    const until = new Date(startMs + days * DAY_MS).toISOString().slice(0, 10);

    const { error: upErr } = await admin
      .from("profiles")
      .update({ plan_tier: "pro", subscription_status: `manual_until_${until}` })
      .eq("id", req.user_id);
    if (upErr) return { success: false, error: upErr.message };

    message = `Approved. Pro is active until ${until}.`;
    userNote = `Your payment was approved. ShiftPulse Pro is now active until ${until}. Thank you for supporting us!`;
  }

  const { error: revErr } = await admin
    .from("payment_requests")
    .update({
      status: parsed.data.decision,
      admin_note: parsed.data.note || null,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", req.id);
  if (revErr) return { success: false, error: revErr.message };

  await admin.from("support_messages").insert({
    user_id: req.user_id,
    sender_role: "admin",
    category: "payment",
    body: userNote,
    read_by_admin: true,
    read_by_user: false,
  });

  try {
    const { data: u } = await admin.auth.admin.getUserById(req.user_id);
    if (u.user?.email) {
      await sendNotificationEmail({
        to: u.user.email,
        subject:
          parsed.data.decision === "approved"
            ? "Your ShiftPulse Pro is active"
            : "About your ShiftPulse payment",
        heading:
          parsed.data.decision === "approved"
            ? "Pro activated"
            : "Payment update",
        body: userNote,
        ctaLabel: "Open ShiftPulse",
        ctaUrl: `${APP_URL}/dashboard`,
      });
    }
  } catch {
    // ignore
  }

  revalidatePath("/dashboard/admin");
  revalidatePath("/dashboard");
  return { success: true, data: { message } };
}
