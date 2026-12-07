"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type DayStatusType = "day_off" | "holiday" | "half_day" | "pto";

const upsertSchema = z.object({
  dayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format."),
  status: z.enum(["day_off", "holiday", "half_day", "pto"]),
  note: z.string().trim().max(120).optional().default(""),
});

export async function upsertDayStatus(input: z.infer<typeof upsertSchema>) {
  const parsed = upsertSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message ?? "Invalid day status.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Authentication required." };
  }

  const { error } = await supabase.from("day_statuses").upsert(
    {
      user_id: user.id,
      day_date: parsed.data.dayDate,
      status: parsed.data.status,
      note: parsed.data.note || null,
    },
    { onConflict: "user_id,day_date" }
  );

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/schedule");
  return { success: true };
}

export async function deleteDayStatus(dayDate: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dayDate)) {
    return { success: false, error: "Invalid date." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Authentication required." };
  }

  const { error } = await supabase
    .from("day_statuses")
    .delete()
    .eq("user_id", user.id)
    .eq("day_date", dayDate);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/schedule");
  return { success: true };
}
