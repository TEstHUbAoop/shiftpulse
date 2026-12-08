"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSupabaseAdminClient, requireSuperAdmin } from "@/lib/admin";

export interface AdminActionResult {
  success: boolean;
  message?: string;
  error?: string;
}

const grantSchema = z.object({
  targetUserId: z.string().uuid(),
  mode: z.enum(["permanent", "trial_7", "trial_12", "trial_30", "super_admin"]),
});

export async function adminGrantProPlan(
  input: z.infer<typeof grantSchema>
): Promise<AdminActionResult> {
  const adminUser = await requireSuperAdmin();
  if (!adminUser) {
    return { success: false, error: "Super Admin access required." };
  }

  const parsed = grantSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Invalid request parameters." };
  }

  const { targetUserId, mode } = parsed.data;
  if (targetUserId === adminUser.userId && mode !== "super_admin") {
    return {
      success: false,
      error: "You cannot remove your own Super Admin role from this panel.",
    };
  }

  let subscriptionStatus = "admin_comp";
  let label = "Permanent Pro";

  if (mode === "super_admin") {
    subscriptionStatus = "super_admin";
    label = "Super Admin (Permanent Pro)";
  } else if (mode.startsWith("trial_")) {
    const days = Number(mode.replace("trial_", ""));
    const until = new Date(Date.now() + days * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    subscriptionStatus = `trial_until_${until}`;
    label = `${days}-Day Pro Trial (until ${until})`;
  }

  try {
    const admin = getSupabaseAdminClient();
    const { error } = await admin
      .from("profiles")
      .update({
        plan_tier: "pro",
        subscription_status: subscriptionStatus,
      })
      .eq("id", targetUserId);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/dashboard/admin");
    return { success: true, message: `Updated user to ${label}.` };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update user plan.",
    };
  }
}

export async function adminDowngradeToFree(
  targetUserId: string
): Promise<AdminActionResult> {
  const adminUser = await requireSuperAdmin();
  if (!adminUser) {
    return { success: false, error: "Super Admin access required." };
  }

  if (targetUserId === adminUser.userId) {
    return {
      success: false,
      error: "You cannot downgrade your own Super Admin account.",
    };
  }

  try {
    const admin = getSupabaseAdminClient();
    const { error } = await admin
      .from("profiles")
      .update({
        plan_tier: "free",
        subscription_status: "inactive",
      })
      .eq("id", targetUserId);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/dashboard/admin");
    return { success: true, message: "User downgraded to Starter (Free) plan." };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to downgrade user.",
    };
  }
}

export async function adminDeleteUser(
  targetUserId: string
): Promise<AdminActionResult> {
  const adminUser = await requireSuperAdmin();
  if (!adminUser) {
    return { success: false, error: "Super Admin access required." };
  }

  if (targetUserId === adminUser.userId) {
    return {
      success: false,
      error: "You cannot delete your own Super Admin account.",
    };
  }

  try {
    const admin = getSupabaseAdminClient();
    const { error } = await admin.auth.admin.deleteUser(targetUserId);
    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/dashboard/admin");
    return {
      success: true,
      message: "User account and associated workspace records deleted.",
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to delete user.",
    };
  }
}

export async function adminEnforceExpiredTrials(): Promise<AdminActionResult> {
  const adminUser = await requireSuperAdmin();
  if (!adminUser) {
    return { success: false, error: "Super Admin access required." };
  }

  try {
    const admin = getSupabaseAdminClient();
    const { data: trials, error } = await admin
      .from("profiles")
      .select("id, subscription_status")
      .eq("plan_tier", "pro")
      .like("subscription_status", "trial_until_%");

    if (error) {
      return { success: false, error: error.message };
    }

    const today = new Date().toISOString().slice(0, 10);
    const expiredIds = (trials ?? [])
      .filter((row) => {
        const dateStr = (row.subscription_status || "").replace("trial_until_", "");
        return /^\d{4}-\d{2}-\d{2}$/.test(dateStr) && dateStr < today;
      })
      .map((row) => row.id);

    if (expiredIds.length === 0) {
      return {
        success: true,
        message: "No expired Pro trials found today.",
      };
    }

    const { error: updateErr } = await admin
      .from("profiles")
      .update({ plan_tier: "free", subscription_status: "trial_expired" })
      .in("id", expiredIds);

    if (updateErr) {
      return { success: false, error: updateErr.message };
    }

    revalidatePath("/dashboard/admin");
    return {
      success: true,
      message: `Downgraded ${expiredIds.length} expired trial account${expiredIds.length === 1 ? "" : "s"} back to Free.`,
    };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "Failed to check expired trials.",
    };
  }
}
