import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export function getSupabaseAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Supabase Admin credentials are not configured.");
  }

  return createSupabaseAdmin(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function requireSuperAdmin(): Promise<{
  userId: string;
  email: string;
} | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("subscription_status")
    .eq("id", user.id)
    .single();

  if (profile?.subscription_status !== "super_admin") {
    return null;
  }

  return {
    userId: user.id,
    email: user.email ?? "",
  };
}

/** Downgrade expired trial / manual-paid plans back to Free. Idempotent. */
export async function sweepExpiredPlans(
  db: ReturnType<typeof getSupabaseAdminClient>
): Promise<{ downgraded: number; error?: string }> {
  const { data, error } = await db
    .from("profiles")
    .select("id, subscription_status")
    .eq("plan_tier", "pro")
    .or("subscription_status.like.trial_until_%,subscription_status.like.manual_until_%");

  if (error) return { downgraded: 0, error: error.message };

  const today = new Date().toISOString().slice(0, 10);
  const expiredIds = (data ?? [])
    .filter((row) => {
      const dateStr = (row.subscription_status || "")
        .replace("trial_until_", "")
        .replace("manual_until_", "");
      return /^\d{4}-\d{2}-\d{2}$/.test(dateStr) && dateStr < today;
    })
    .map((row) => row.id);

  if (expiredIds.length === 0) return { downgraded: 0 };

  const { error: updateErr } = await db
    .from("profiles")
    .update({ plan_tier: "free", subscription_status: "plan_expired" })
    .in("id", expiredIds);

  if (updateErr) return { downgraded: 0, error: updateErr.message };
  return { downgraded: expiredIds.length };
}
