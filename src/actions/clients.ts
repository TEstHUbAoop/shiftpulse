"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { FREE_LIMITS } from "@/lib/plans";

const clientInputSchema = z.object({
  client_name: z.string().trim().min(1, "Client name is required.").max(120),
  company_name: z.string().trim().max(120).optional().default(""),
  contact_email: z.string().trim().email("Enter a valid boss/client email."),
  client_timezone: z.string().trim().min(2, "Select a client timezone."),
  billing_currency: z.enum(["USD", "AUD", "GBP", "EUR"]),
  hourly_rate: z.coerce
    .number()
    .min(0, "Hourly rate cannot be negative.")
    .max(10000, "Hourly rate is out of range."),
  auto_email_standup: z.boolean().default(true),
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

  // Ensure profile exists for users created before trigger
  const { data: profile } = await supabase
    .from("profiles")
    .select("plan_tier")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    await supabase.from("profiles").insert({
      id: user.id,
      full_name: user.user_metadata?.full_name || user.email?.split("@")[0] || null,
    });
  }

  const isPro = profile?.plan_tier === "pro";

  if (!isPro) {
    // Enforce strict Free tier limit: 1 total client (prevents cycling clients)
    const { count } = await supabase
      .from("clients")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);

    if ((count ?? 0) >= FREE_LIMITS.maxClients) {
      return {
        success: false,
        requiresUpgrade: true,
        error: `Free plan is limited to ${FREE_LIMITS.maxClients} client. Upgrade to ShiftPulse Pro for unlimited international clients.`,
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
    hourly_rate: parsed.data.hourly_rate,
    auto_email_standup: parsed.data.auto_email_standup,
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
      hourly_rate: parsed.data.hourly_rate,
      auto_email_standup: parsed.data.auto_email_standup,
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
