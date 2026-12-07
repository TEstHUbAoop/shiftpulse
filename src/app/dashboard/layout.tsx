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
    .select("full_name, plan_tier")
    .eq("id", user.id)
    .single();

  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100">
      <DashboardNav
        userEmail={user.email ?? ""}
        fullName={profile?.full_name ?? null}
        planTier={profile?.plan_tier === "pro" ? "pro" : "free"}
        proProductId={getProProductId()}
      />
      <div className="lg:pl-60">
        <main className="mx-auto max-w-5xl px-4 py-7 sm:px-8 lg:py-9">
          {children}
        </main>
      </div>
    </div>
  );
}
