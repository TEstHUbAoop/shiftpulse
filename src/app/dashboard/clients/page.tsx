import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProProductId } from "@/lib/polar";
import { ClientsManagerClient } from "@/components/ClientsManagerClient";
import type { Client } from "@/types/database";

export default async function ClientsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: profile }, { data: clientsData }] = await Promise.all([
    supabase
      .from("profiles")
      .select("plan_tier, google_drive_connected")
      .eq("id", user.id)
      .single(),
    supabase
      .from("clients")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  return (
    <ClientsManagerClient
      clients={(clientsData ?? []) as Client[]}
      isPro={profile?.plan_tier === "pro"}
      googleDriveConnected={Boolean(profile?.google_drive_connected)}
      proProductId={getProProductId()}
    />
  );
}
