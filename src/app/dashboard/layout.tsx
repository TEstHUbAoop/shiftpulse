import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProProductId } from "@/lib/polar";
import { DashboardNav } from "@/components/DashboardNav";
import { SupportChatWidget } from "@/components/SupportChatWidget";
import { adminGetUnreadCount } from "@/actions/support";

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
  const adminUnread = isSuperAdmin ? await adminGetUnreadCount() : 0;

  const isPro = profile?.plan_tier === "pro";

  return (
    <div
      className={`min-h-screen text-[#0F172A] ${
        isPro ? "pro-workspace-bg" : "bg-[#F3F5F8]"
      }`}
    >
      {isPro && (
        <div className="no-print fixed inset-x-0 top-0 z-40 h-[2.5px] bg-gradient-to-r from-emerald-500 via-sky-400 to-emerald-400 lg:left-64" />
      )}
      <DashboardNav
        userEmail={user.email ?? ""}
        fullName={profile?.full_name ?? null}
        planTier={isPro ? "pro" : "free"}
        isSuperAdmin={isSuperAdmin}
        adminUnread={adminUnread}
        proProductId={getProProductId()}
      />
      <div className="lg:pl-64">
        <main className="mx-auto max-w-5xl px-4 py-7 sm:px-8 lg:py-9">
          {children}
        </main>
      </div>
      <SupportChatWidget isSuperAdmin={isSuperAdmin} />
    </div>
  );
}
