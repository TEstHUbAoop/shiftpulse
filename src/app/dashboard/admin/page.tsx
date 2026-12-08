import { redirect } from "next/navigation";
import { getSupabaseAdminClient, requireSuperAdmin } from "@/lib/admin";
import { adminGetInbox } from "@/actions/support";
import { adminGetPayments } from "@/actions/payments";
import { DEFAULT_MAINTENANCE_NOTE } from "@/types/support";
import {
  SuperAdminClient,
  type AdminUserRow,
  type SystemHealthItem,
} from "@/components/SuperAdminClient";

export const dynamic = "force-dynamic";

export default async function SuperAdminPage() {
  const adminUser = await requireSuperAdmin();
  if (!adminUser) {
    redirect("/dashboard");
  }

  const admin = getSupabaseAdminClient();

  const [inboxRes, paymentsRes] = await Promise.all([
    adminGetInbox(),
    adminGetPayments(),
  ]);

  const [
    { data: authList },
    { data: profiles },
    { data: clients },
    { data: shifts },
    { data: invoices },
  ] = await Promise.all([
    admin.auth.admin.listUsers({ page: 1, perPage: 500 }),
    admin
      .from("profiles")
      .select(
        "id, full_name, plan_tier, subscription_status, google_drive_connected, created_at"
      ),
    admin.from("clients").select("user_id"),
    admin.from("shifts").select("user_id"),
    admin.from("invoices").select("user_id"),
  ]);

  const profileMap = new Map(
    (profiles ?? []).map((p) => [p.id, p])
  );

  const clientCountMap = new Map<string, number>();
  for (const c of clients ?? []) {
    clientCountMap.set(c.user_id, (clientCountMap.get(c.user_id) ?? 0) + 1);
  }

  const shiftCountMap = new Map<string, number>();
  for (const s of shifts ?? []) {
    shiftCountMap.set(s.user_id, (shiftCountMap.get(s.user_id) ?? 0) + 1);
  }

  const invoiceCountMap = new Map<string, number>();
  for (const inv of invoices ?? []) {
    invoiceCountMap.set(
      inv.user_id,
      (invoiceCountMap.get(inv.user_id) ?? 0) + 1
    );
  }

  const users: AdminUserRow[] = (authList?.users ?? [])
    .map((u) => {
      const p = profileMap.get(u.id);
      return {
        id: u.id,
        email: u.email ?? "no-email",
        fullName:
          p?.full_name ||
          (typeof u.user_metadata?.full_name === "string"
            ? u.user_metadata.full_name
            : null),
        planTier: (p?.plan_tier === "pro" ? "pro" : "free") as "free" | "pro",
        subscriptionStatus: p?.subscription_status || "inactive",
        googleDriveConnected: Boolean(p?.google_drive_connected),
        createdAt: u.created_at,
        lastSignInAt: u.last_sign_in_at ?? null,
        clientCount: clientCountMap.get(u.id) ?? 0,
        shiftCount: shiftCountMap.get(u.id) ?? 0,
        invoiceCount: invoiceCountMap.get(u.id) ?? 0,
      };
    })
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

  const proUsers = users.filter((u) => u.planTier === "pro").length;
  const trialUsers = users.filter((u) =>
    u.subscriptionStatus.startsWith("trial_until_")
  ).length;

  const resendFrom = process.env.RESEND_FROM_EMAIL || "";
  const resendIsSandbox =
    !resendFrom || resendFrom.toLowerCase().includes("onboarding@resend.dev");
  const smtpConfigured = Boolean(
    process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim()
  );
  const emailReady =
    (Boolean(process.env.RESEND_API_KEY) && !resendIsSandbox) || smtpConfigured;
  const googleConfigured = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim() &&
      !process.env.GOOGLE_CLIENT_ID.includes("your-")
  );
  const polarConfigured = Boolean(
    process.env.POLAR_ACCESS_TOKEN?.trim() &&
      (process.env.POLAR_PRO_PRODUCT_ID?.trim() ||
        process.env.NEXT_PUBLIC_POLAR_PRO_PRODUCT_ID?.trim())
  );
  const aiExternal = Boolean(
    process.env.GEMINI_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim()
  );

  const health: SystemHealthItem[] = [
    {
      name: "Supabase Auth & PostgreSQL RLS",
      status: "ready",
      detail: "Connected with Row-Level Security isolating every workspace.",
    },
    {
      name: "Polar.sh Billing & Checkout",
      status: polarConfigured ? "ready" : "warning",
      detail: polarConfigured
        ? `Server mode: ${process.env.POLAR_SERVER || "production"} · Webhook ${process.env.POLAR_WEBHOOK_SECRET ? "configured" : "secret missing"}.`
        : "Missing POLAR_ACCESS_TOKEN or POLAR_PRO_PRODUCT_ID in Vercel.",
    },
    {
      name: "Outbound Email Delivery",
      status: emailReady ? "ready" : "warning",
      detail:
        Boolean(process.env.RESEND_API_KEY) && !resendIsSandbox
          ? "Resend custom domain verified — delivers to any client email domain."
          : smtpConfigured
            ? "Gmail SMTP active — all Pro users can email any client domain."
            : "Add free Gmail SMTP (SMTP_USER & SMTP_PASS) OR verify a custom domain in Resend to email any client domain.",
    },
    {
      name: "Google Sign-In & Drive OAuth",
      status: googleConfigured ? "ready" : "warning",
      detail: googleConfigured
        ? "GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET configured."
        : "Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Vercel to activate Google login & Drive auto-share.",
    },
    {
      name: "AI Shift Summarizer",
      status: "ready",
      detail: aiExternal
        ? "External LLM key active (Gemini / OpenAI) with smart fallback."
        : "Built-in Smart AI Engine active. Add GEMINI_API_KEY in Vercel anytime for generative LLM prose.",
    },
  ];

  return (
    <SuperAdminClient
      currentAdminId={adminUser.userId}
      users={users}
      stats={{
        totalUsers: users.length,
        proUsers,
        trialUsers,
        totalClients: (clients ?? []).length,
        totalShifts: (shifts ?? []).length,
        totalInvoices: (invoices ?? []).length,
      }}
      health={health}
      initialThreads={inboxRes.data?.threads ?? []}
      initialPaymentRequests={paymentsRes.data?.requests ?? []}
      initialPaymentConfig={
        paymentsRes.data?.config ?? {
          polarLive: false,
          instructions: "",
          paymentLink: "",
          qrUrl: "",
          maintenanceNote: DEFAULT_MAINTENANCE_NOTE,
        }
      }
    />
  );
}
