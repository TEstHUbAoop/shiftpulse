import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProProductId } from "@/lib/polar";
import { DashboardNav } from "@/components/DashboardNav";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, plan_tier, subscription_status")
    .eq("id", user.id)
    .single();

  const isSuperAdmin = profile?.subscription_status === "super_admin";

  return (
    <div className="min-h-screen bg-[#F3F5F8] text-[#0F172A]">
      <DashboardNav
        userEmail={user.email ?? ""}
        fullName={profile?.full_name ?? null}
        planTier={profile?.plan_tier === "pro" ? "pro" : "free"}
        isSuperAdmin={isSuperAdmin}
        proProductId={getProProductId()}
      />
      <div className="lg:pl-64">
        <main className="mx-auto max-w-5xl px-4 py-7 sm:px-8 lg:py-9">
          {children}
        </main>
      </div>
    </div>
  );
}
