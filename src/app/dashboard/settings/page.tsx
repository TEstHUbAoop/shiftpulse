import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProProductId } from "@/lib/polar";
import { SettingsClient } from "@/components/SettingsClient";
import type { Profile } from "@/types/database";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{
    drive_connected?: string;
    portal?: string;
    checkout?: string;
    checkout_error?: string;
    status?: string;
  }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profileData } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  const profile: Profile = (profileData as Profile) ?? {
    id: user.id,
    full_name: user.email?.split("@")[0] ?? null,
    home_timezone: "Asia/Manila",
    home_currency: "PHP",
    tin_number: null,
    bank_payout_details: null,
    google_drive_connected: false,
    google_refresh_token: null,
    plan_tier: "free",
    polar_customer_id: null,
    subscription_status: "inactive",
    created_at: new Date().toISOString(),
  };

  let statusNotice: string | undefined;
  if (params.portal === "no_customer") {
    statusNotice =
      "No active Polar billing account found yet. Upgrade to Pro first to access the Customer Portal.";
  } else if (params.checkout === "not_configured") {
    statusNotice =
      "Polar checkout is not configured yet. Set POLAR_ACCESS_TOKEN and POLAR_PRO_PRODUCT_ID in your environment variables.";
  } else if (params.checkout_error) {
    statusNotice = `Checkout error: ${params.checkout_error}`;
  } else if (params.status) {
    statusNotice = params.status;
  }

  return (
    <SettingsClient
      profile={profile}
      proProductId={getProProductId()}
      driveConnectedNotice={params.drive_connected === "true"}
      statusNotice={statusNotice}
    />
  );
}
