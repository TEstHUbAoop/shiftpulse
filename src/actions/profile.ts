"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const profileSettingsSchema = z.object({
  full_name: z.string().trim().min(1, "Full name is required.").max(120),
  home_timezone: z.string().trim().min(2),
  home_currency: z.string().trim().min(3).max(3).toUpperCase(),
  tin_number: z.string().trim().max(40).optional().default(""),
  bank_payout_details: z.string().trim().max(2000).optional().default(""),
});

export interface ProfileActionResult {
  success: boolean;
  error?: string;
}

export async function updateProfileSettings(
  input: z.infer<typeof profileSettingsSchema>
): Promise<ProfileActionResult> {
  const parsed = profileSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message ?? "Invalid profile data.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Authentication required." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.full_name,
      home_timezone: parsed.data.home_timezone,
      home_currency: parsed.data.home_currency,
      tin_number: parsed.data.tin_number || null,
      bank_payout_details: parsed.data.bank_payout_details || null,
    })
    .eq("id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/earnings");
  revalidatePath("/dashboard/schedule");
  return { success: true };
}

export async function disconnectGoogleDrive(): Promise<ProfileActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Authentication required." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      google_drive_connected: false,
      google_refresh_token: null,
    })
    .eq("id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/clients");
  return { success: true };
}
