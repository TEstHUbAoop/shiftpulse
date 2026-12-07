import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAllFxRates } from "@/lib/fx";
import { getProProductId } from "@/lib/polar";
import { EarningsLedgerClient } from "@/components/EarningsLedgerClient";
import type { InvoiceWithClient, Profile, ShiftWithClient } from "@/types/database";

export default async function EarningsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: profileData }, { data: unbilledRaw }, { data: invoicesRaw }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(
          "full_name, home_currency, tin_number, bank_payout_details, plan_tier"
        )
        .eq("id", user.id)
        .single(),
      supabase
        .from("shifts")
        .select(
          `
          *,
          clients (
            id,
            client_name,
            company_name,
            contact_email,
            client_timezone,
            billing_currency,
            hourly_rate,
            rate_type,
            auto_email_standup,
            auto_drive_share
          )
        `
        )
        .eq("user_id", user.id)
        .eq("is_invoiced", false)
        .not("ended_at", "is", null)
        .order("ended_at", { ascending: false }),
      supabase
        .from("invoices")
        .select(
          `
          *,
          clients (
            id,
            client_name,
            company_name,
            contact_email,
            billing_currency,
            hourly_rate,
            rate_type
          )
        `
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
    ]);

  const homeCurrency = profileData?.home_currency || "PHP";
  const fxRates = await getAllFxRates(homeCurrency);

  const unbilledShifts: ShiftWithClient[] = (unbilledRaw ?? []).map((s) => ({
    ...s,
    clients: Array.isArray(s.clients) ? s.clients[0] ?? null : s.clients,
  })) as ShiftWithClient[];

  const invoices: InvoiceWithClient[] = (invoicesRaw ?? []).map((inv) => ({
    ...inv,
    clients: Array.isArray(inv.clients) ? inv.clients[0] ?? null : inv.clients,
  })) as InvoiceWithClient[];

  const profile: Pick<
    Profile,
    "full_name" | "home_currency" | "tin_number" | "bank_payout_details" | "plan_tier"
  > = {
    full_name: profileData?.full_name ?? null,
    home_currency: homeCurrency,
    tin_number: profileData?.tin_number ?? null,
    bank_payout_details: profileData?.bank_payout_details ?? null,
    plan_tier: profileData?.plan_tier === "pro" ? "pro" : "free",
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Cross-Border Invoices &amp; Tax Ledger
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Generate printable international invoices from unbilled shifts and
          maintain a quarterly BIR and tax-ready income ledger.
        </p>
      </div>

      <EarningsLedgerClient
        unbilledShifts={unbilledShifts}
        invoices={invoices}
        profile={profile}
        fxRates={fxRates}
        proProductId={getProProductId()}
      />
    </div>
  );
}
