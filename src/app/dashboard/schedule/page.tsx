import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { TimezoneOverlapMatrix } from "@/components/TimezoneOverlapMatrix";

export default async function SchedulePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: profile }, { data: clients }] = await Promise.all([
    supabase
      .from("profiles")
      .select("home_timezone")
      .eq("id", user.id)
      .single(),
    supabase
      .from("clients")
      .select("id, client_name, company_name, client_timezone")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("created_at", { ascending: true }),
  ]);

  const clientTimezones = (clients ?? []).map((c) => ({
    id: c.id,
    label: c.company_name || c.client_name,
    timeZone: c.client_timezone,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          24-Hour Timezone Overlap Matrix
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Compare your home workday against up to 4 international client
          timezones. Click any hour column to copy a formatted multi-timezone
          meeting proposal.
        </p>
      </div>

      <TimezoneOverlapMatrix
        homeTimezone={profile?.home_timezone || "Asia/Manila"}
        clientTimezones={clientTimezones}
      />
    </div>
  );
}
