import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { TimezoneOverlapMatrix } from "@/components/TimezoneOverlapMatrix";
import { AttendanceCalendar } from "@/components/AttendanceCalendar";

export default async function SchedulePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const startOfMonth = new Date(
    Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)
  ).toISOString();

  const [{ data: profile }, { data: clients }, { data: monthShifts }] =
    await Promise.all([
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
      supabase
        .from("shifts")
        .select("id, started_at, ended_at, duration_minutes, client_approved_at")
        .eq("user_id", user.id)
        .gte("started_at", startOfMonth)
        .order("started_at", { ascending: false }),
    ]);

  const clientTimezones = (clients ?? []).map((c) => ({
    id: c.id,
    label: c.company_name || c.client_name,
    timeZone: c.client_timezone,
  }));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Timezone Matrix &amp; Attendance Calendar
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Compare your home workday against up to 4 international client
          timezones and track every day you logged in this month.
        </p>
      </div>

      <TimezoneOverlapMatrix
        homeTimezone={profile?.home_timezone || "Asia/Manila"}
        clientTimezones={clientTimezones}
      />

      <AttendanceCalendar shifts={monthShifts ?? []} />
    </div>
  );
}
