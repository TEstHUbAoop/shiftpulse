"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { calculateShiftBillable, getFxRate } from "@/lib/fx";
import { FREE_LIMITS, getStartOfCurrentMonthISO } from "@/lib/plans";
import type { BillingCurrency, InvoiceWithClient, RateType } from "@/types/database";

const generateInvoiceSchema = z.object({
  clientId: z.string().uuid(),
  shiftIds: z.array(z.string().uuid()).min(1, "Select at least one shift."),
});

const markPaidSchema = z.object({
  invoiceId: z.string().uuid(),
  status: z.enum(["draft", "sent", "paid"]),
});

export interface InvoiceActionResult<T = undefined> {
  success: boolean;
  error?: string;
  requiresUpgrade?: boolean;
  data?: T;
}

export async function generateInvoiceFromShifts(
  input: z.infer<typeof generateInvoiceSchema>
): Promise<InvoiceActionResult<{ invoice: InvoiceWithClient }>> {
  const parsed = generateInvoiceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message ?? "Invalid invoice request.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Authentication required." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("home_currency, plan_tier")
    .eq("id", user.id)
    .single();

  if (profile?.plan_tier !== "pro") {
    const monthStart = getStartOfCurrentMonthISO();
    const { count } = await supabase
      .from("invoices")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", monthStart);

    if ((count ?? 0) >= FREE_LIMITS.maxInvoicesPerMonth) {
      return {
        success: false,
        requiresUpgrade: true,
        error: `Free plan includes ${FREE_LIMITS.maxInvoicesPerMonth} invoices per month. Upgrade to ShiftPulse Pro for unlimited invoicing.`,
      };
    }
  }

  const { data: client } = await supabase
    .from("clients")
    .select(
      "id, client_name, company_name, contact_email, billing_currency, hourly_rate, rate_type"
    )
    .eq("id", parsed.data.clientId)
    .eq("user_id", user.id)
    .single();

  if (!client) {
    return { success: false, error: "Client not found." };
  }

  const homeCurrency = profile?.home_currency || "PHP";

  const { data: shifts, error: shiftsErr } = await supabase
    .from("shifts")
    .select("id, started_at, ended_at, duration_minutes")
    .eq("user_id", user.id)
    .eq("client_id", client.id)
    .eq("is_invoiced", false)
    .not("ended_at", "is", null)
    .in("id", parsed.data.shiftIds);

  if (shiftsErr || !shifts || shifts.length === 0) {
    return {
      success: false,
      error: "No eligible unbilled completed shifts found.",
    };
  }

  const totalMinutes = shifts.reduce(
    (sum, s) => sum + (s.duration_minutes || 0),
    0
  );
  const totalHours = Number((totalMinutes / 60).toFixed(2));
  const rateType = (client.rate_type as RateType) || "hourly";
  const totalForeignAmount = Number(
    shifts
      .reduce(
        (sum, s) =>
          sum +
          calculateShiftBillable(
            s.duration_minutes || 0,
            Number(client.hourly_rate),
            rateType
          ),
        0
      )
      .toFixed(2)
  );

  const fx = await getFxRate(
    client.billing_currency as BillingCurrency,
    homeCurrency
  );
  const estimatedHomeNet = Number((totalForeignAmount * fx.rate).toFixed(2));

  const sortedStarts = shifts
    .map((s) => s.started_at)
    .sort((a, b) => a.localeCompare(b));
  const periodStart = sortedStarts[0]?.slice(0, 10) ?? null;
  const periodEnd =
    sortedStarts[sortedStarts.length - 1]?.slice(0, 10) ?? null;

  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = Math.floor(100 + Math.random() * 900);
  const invoiceNumber = `SP-${stamp}-${suffix}`;

  const { data: invoice, error: insertErr } = await supabase
    .from("invoices")
    .insert({
      user_id: user.id,
      client_id: client.id,
      invoice_number: invoiceNumber,
      period_start: periodStart,
      period_end: periodEnd,
      total_hours: totalHours,
      total_foreign_amount: totalForeignAmount,
      fx_rate_to_home: fx.rate,
      estimated_home_net: estimatedHomeNet,
      status: "sent",
    })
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
    .single();

  if (insertErr || !invoice) {
    return {
      success: false,
      error: insertErr?.message ?? "Failed to create invoice.",
    };
  }

  await supabase
    .from("shifts")
    .update({ is_invoiced: true })
    .eq("user_id", user.id)
    .in(
      "id",
      shifts.map((s) => s.id)
    );

  revalidatePath("/dashboard/earnings");
  revalidatePath("/dashboard");

  return {
    success: true,
    data: {
      invoice: {
        ...invoice,
        clients: Array.isArray(invoice.clients)
          ? invoice.clients[0] ?? null
          : invoice.clients,
      } as InvoiceWithClient,
    },
  };
}

export async function markInvoicePaid(
  input: z.infer<typeof markPaidSchema>
): Promise<InvoiceActionResult> {
  const parsed = markPaidSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Invalid invoice status update." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Authentication required." };
  }

  const { error } = await supabase
    .from("invoices")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.invoiceId)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/earnings");
  return { success: true };
}
