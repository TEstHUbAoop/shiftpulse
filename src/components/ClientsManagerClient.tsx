"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  AlertCircle,
  CalendarRange,
  Check,
  ClipboardCopy,
  FileText,
  Globe,
  Lock,
  Mail,
  Pencil,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";
import {
  createClientRecord,
  deleteClientRecord,
  getClientConsolidatedSummary,
  sendClientPeriodDigest,
  updateClientRecord,
} from "@/actions/clients";
import { COMMON_TIMEZONES, getCityLabel } from "@/lib/timezones";
import { formatCurrency, formatRateUnit } from "@/lib/fx";
import { FREE_LIMITS } from "@/lib/plans";
import { UpgradeModal } from "@/components/UpgradeModal";
import type {
  BillingCurrency,
  Client,
  RateType,
  ReportFrequency,
} from "@/types/database";

interface ClientsManagerClientProps {
  clients: Client[];
  isPro: boolean;
  googleDriveConnected: boolean;
  proProductId: string;
}

interface FormState {
  id?: string;
  client_name: string;
  company_name: string;
  contact_email: string;
  client_timezone: string;
  billing_currency: BillingCurrency;
  rate_type: RateType;
  report_frequency: ReportFrequency;
  hourly_rate: string;
  auto_email_standup: boolean;
  auto_drive_share: boolean;
  is_active: boolean;
}

const EMPTY_FORM: FormState = {
  client_name: "",
  company_name: "",
  contact_email: "",
  client_timezone: "America/New_York",
  billing_currency: "USD",
  rate_type: "hourly",
  report_frequency: "weekly",
  hourly_rate: "15.00",
  auto_email_standup: false,
  auto_drive_share: false,
  is_active: true,
};

export function ClientsManagerClient({
  clients,
  isPro,
  googleDriveConnected,
  proProductId,
}: ClientsManagerClientProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<string | undefined>();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [digestPeriodByClient, setDigestPeriodByClient] = useState<
    Record<string, "weekly" | "biweekly" | "monthly">
  >({});
  const [copiedClientId, setCopiedClientId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function getSelectedDigestPeriod(
    client: Client
  ): "weekly" | "biweekly" | "monthly" {
    if (digestPeriodByClient[client.id]) {
      return digestPeriodByClient[client.id];
    }
    if (
      client.report_frequency === "monthly" ||
      client.report_frequency === "biweekly" ||
      client.report_frequency === "weekly"
    ) {
      return client.report_frequency;
    }
    return "weekly";
  }

  function handleCopyConsolidatedReport(client: Client) {
    setBanner(null);
    const period = getSelectedDigestPeriod(client);
    startTransition(async () => {
      const res = await getClientConsolidatedSummary(client.id, period);
      if (!res.success || !res.summaryText) {
        setBanner({
          type: "error",
          text: res.error ?? "Could not build consolidated report.",
        });
        return;
      }
      try {
        await navigator.clipboard.writeText(res.summaryText);
        setCopiedClientId(client.id);
        setTimeout(() => setCopiedClientId(null), 2500);
        setBanner({
          type: "success",
          text: `Copied ${res.periodLabel} consolidated report (${res.shiftCount} shifts) — paste directly into any email or Slack.`,
        });
      } catch {
        setBanner({
          type: "error",
          text: "Clipboard access was blocked by the browser.",
        });
      }
    });
  }

  function handleDeleteClient(clientId: string) {
    setBanner(null);
    startTransition(async () => {
      const res = await deleteClientRecord(clientId);
      setConfirmDeleteId(null);
      if (!res.success) {
        setBanner({
          type: "error",
          text: res.error ?? "Failed to remove client.",
        });
      } else {
        setBanner({
          type: "success",
          text: "Client contract removed from your workspace.",
        });
      }
    });
  }

  function openNewClientForm() {
    setBanner(null);
    if (!isPro && clients.length >= FREE_LIMITS.maxClients) {
      setUpgradeReason(
        `Starter plan is limited to ${FREE_LIMITS.maxClients} client. Upgrade to ShiftPulse Pro for unlimited international clients.`
      );
      setUpgradeOpen(true);
      return;
    }
    setForm(EMPTY_FORM);
    setFormOpen(true);
  }

  function openEditClientForm(client: Client) {
    setBanner(null);
    setForm({
      id: client.id,
      client_name: client.client_name,
      company_name: client.company_name ?? "",
      contact_email: client.contact_email,
      client_timezone: client.client_timezone,
      billing_currency: client.billing_currency,
      rate_type: client.rate_type || "hourly",
      report_frequency: client.report_frequency || "per_shift",
      hourly_rate: String(client.hourly_rate),
      auto_email_standup: client.auto_email_standup,
      auto_drive_share: client.auto_drive_share,
      is_active: client.is_active,
    });
    setFormOpen(true);
  }

  function handleToggleAutoEmail(checked: boolean) {
    if (checked && !isPro) {
      setUpgradeReason(
        "Automated Boss Standup Emails on shift end is a ShiftPulse Pro feature. Free accounts generate a public /standup link you can copy manually."
      );
      setUpgradeOpen(true);
      return;
    }
    setForm((prev) => ({ ...prev, auto_email_standup: checked }));
  }

  function handleToggleDriveShare(checked: boolean) {
    if (checked && !isPro) {
      setUpgradeReason(
        "Auto-Share formatted Google Drive standup docs directly to your boss's email is a ShiftPulse Pro feature."
      );
      setUpgradeOpen(true);
      return;
    }
    setForm((prev) => ({ ...prev, auto_drive_share: checked }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);

    startTransition(async () => {
      const payload = {
        client_name: form.client_name,
        company_name: form.company_name,
        contact_email: form.contact_email,
        client_timezone: form.client_timezone,
        billing_currency: form.billing_currency,
        rate_type: form.rate_type,
        report_frequency: form.report_frequency,
        hourly_rate: Number(form.hourly_rate),
        auto_email_standup: form.auto_email_standup,
        auto_drive_share: form.auto_drive_share,
        is_active: form.is_active,
      };

      const res = form.id
        ? await updateClientRecord({ ...payload, id: form.id })
        : await createClientRecord(payload);

      if (!res.success) {
        if (res.requiresUpgrade) {
          setUpgradeReason(res.error);
          setUpgradeOpen(true);
        } else {
          setBanner({
            type: "error",
            text: res.error ?? "Failed to save client.",
          });
        }
        return;
      }

      setFormOpen(false);
      setBanner({
        type: "success",
        text: form.id
          ? "Client settings updated."
          : "Client added! You can now clock in and log Pulse Check-ins for this client.",
      });
    });
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              International Clients
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Configure your client billing cycle (Hourly, Daily, 15-Day, or
              Monthly), timezone, and standup delivery settings.
            </p>
          </div>

          <button
            type="button"
            onClick={openNewClientForm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Add Client
            {!isPro && (
              <span className="ml-1 rounded bg-white/15 px-1.5 py-0.5 text-[10px]">
                {clients.length}/{FREE_LIMITS.maxClients} Starter
              </span>
            )}
          </button>
        </div>

        {banner && (
          <div
            className={`rounded-xl border px-4 py-3 text-sm font-medium ${
              banner.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {banner.text}
          </div>
        )}

        {clients.length === 0 ? (
          <div className="surface-card rounded-2xl px-6 py-12 text-center">
            <p className="text-sm font-bold text-slate-900">
              No international clients configured yet.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Add your first client with their timezone, billing cycle, and boss
              email.
            </p>
            <button
              type="button"
              onClick={openNewClientForm}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Your First Client
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {clients.map((client) => (
              <div
                key={client.id}
                className="surface-card flex flex-col justify-between rounded-2xl p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F172A] text-xs font-bold tracking-tight text-white">
                        {(client.company_name || client.client_name)
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((w) => w[0]?.toUpperCase() ?? "")
                          .join("")}
                      </div>
                      <div className="min-w-0">
                        <h2 className="truncate text-base font-bold text-slate-900">
                          {client.company_name || client.client_name}
                        </h2>
                        <p className="truncate text-xs text-slate-500">
                          {client.client_name} ·{" "}
                          <span className="font-medium text-slate-700">
                            {client.contact_email}
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditClientForm(client)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                      {confirmDeleteId === client.id ? (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleDeleteClient(client.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                        >
                          Confirm End
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(client.id)}
                          className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                          title="Delete / End client contract"
                          aria-label="Delete client"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Billing Rate
                      </div>
                      <div className="mt-0.5 tabular-mono text-sm font-bold text-emerald-700">
                        {formatCurrency(
                          Number(client.hourly_rate),
                          client.billing_currency
                        )}
                        {formatRateUnit(client.rate_type || "hourly")}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Timezone
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 font-semibold text-slate-900">
                        <Globe className="h-3.5 w-3.5 text-sky-600" />
                        {getCityLabel(client.client_timezone)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-3 border-t border-slate-200 pt-3.5">
                  {/* Status Pills Row (Uniform h-3.5 w-3.5 aligned icons) */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${
                        isPro && client.auto_email_standup
                          ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                          : "bg-slate-100 text-slate-600 ring-slate-200"
                      }`}
                    >
                      <Mail className="h-3.5 w-3.5 shrink-0" />
                      {!isPro || !client.auto_email_standup
                        ? "Manual Link Mode"
                        : client.report_frequency === "monthly"
                          ? "Monthly Consolidated"
                          : client.report_frequency === "biweekly"
                            ? "15-Day Consolidated"
                            : client.report_frequency === "weekly"
                              ? "Weekly Consolidated"
                              : "Per-Shift Auto-Email"}
                    </span>

                    {!isPro ? (
                      <button
                        type="button"
                        onClick={() => {
                          setUpgradeReason(
                            "Google Drive Auto-Share is a ShiftPulse Pro feature."
                          );
                          setUpgradeOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-200/70"
                      >
                        <Lock className="h-3 w-3 shrink-0 text-amber-600" />
                        Drive: Pro Only
                      </button>
                    ) : client.auto_drive_share && !googleDriveConnected ? (
                      <Link
                        href="/dashboard/settings"
                        className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200 transition hover:bg-amber-100"
                      >
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        Drive: Connect in Settings
                      </Link>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${
                          client.auto_drive_share && googleDriveConnected
                            ? "bg-sky-50 text-sky-700 ring-sky-200"
                            : "bg-slate-100 text-slate-600 ring-slate-200"
                        }`}
                      >
                        <FileText className="h-3.5 w-3.5 shrink-0" />
                        Drive:{" "}
                        {client.auto_drive_share && googleDriveConnected
                          ? "Auto-Share On"
                          : "Off"}
                      </span>
                    )}
                  </div>

                  {/* Consolidated Report Dispatch Bar (Weekly / 15-Day / Monthly) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2">
                    <div className="flex items-center gap-1.5">
                      <CalendarRange className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                      <select
                        aria-label="Consolidated report period"
                        value={getSelectedDigestPeriod(client)}
                        onChange={(e) =>
                          setDigestPeriodByClient((prev) => ({
                            ...prev,
                            [client.id]: e.target.value as
                              | "weekly"
                              | "biweekly"
                              | "monthly",
                          }))
                        }
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 outline-none focus:border-slate-900"
                      >
                        <option value="weekly">Weekly (7d)</option>
                        <option value="biweekly">15-Day</option>
                        <option value="monthly">Monthly (30d)</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleCopyConsolidatedReport(client)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                      >
                        {copiedClientId === client.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                            Copied
                          </>
                        ) : (
                          <>
                            <ClipboardCopy className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                            Copy Report
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          setBanner(null);
                          const period = getSelectedDigestPeriod(client);
                          startTransition(async () => {
                            const res = await sendClientPeriodDigest(
                              client.id,
                              period
                            );
                            if (!res.success) {
                              if (res.requiresUpgrade) {
                                setUpgradeReason(res.error);
                                setUpgradeOpen(true);
                              } else {
                                setBanner({
                                  type: "error",
                                  text: res.error ?? "Failed to send digest.",
                                });
                              }
                            } else {
                              setBanner({
                                type: "success",
                                text: `Consolidated ${period === "monthly" ? "Monthly" : period === "biweekly" ? "15-Day" : "Weekly"} digest emailed to ${client.contact_email}.`,
                              });
                            }
                          });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        Email Digest {!isPro && "(Pro)"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Client Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-bold text-slate-900">
                {form.id ? "Edit International Client" : "Add International Client"}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Boss / Contact Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.client_name}
                    onChange={(e) =>
                      setForm({ ...form, client_name: e.target.value })
                    }
                    placeholder="Sarah Jenkins"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Company Name
                  </label>
                  <input
                    type="text"
                    value={form.company_name}
                    onChange={(e) =>
                      setForm({ ...form, company_name: e.target.value })
                    }
                    placeholder="Northstar Commerce LLC"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Boss Email *
                </label>
                <input
                  type="email"
                  required
                  value={form.contact_email}
                  onChange={(e) =>
                    setForm({ ...form, contact_email: e.target.value })
                  }
                  placeholder="sarah@northstarcommerce.com"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Currency
                  </label>
                  <select
                    value={form.billing_currency}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        billing_currency: e.target.value as BillingCurrency,
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="AUD">AUD (A$)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Rate Type *
                  </label>
                  <select
                    value={form.rate_type}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        rate_type: e.target.value as RateType,
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                  >
                    <option value="hourly">Hourly (/hr)</option>
                    <option value="daily">Daily (/day)</option>
                    <option value="biweekly">15-Day / Bi-weekly (/15d)</option>
                    <option value="monthly">Monthly (/mo)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Rate Amount ({formatRateUnit(form.rate_type)}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.hourly_rate}
                    onChange={(e) =>
                      setForm({ ...form, hourly_rate: e.target.value })
                    }
                    className="tabular-mono mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Timezone
                  </label>
                  <select
                    value={form.client_timezone}
                    onChange={(e) =>
                      setForm({ ...form, client_timezone: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                  >
                    {COMMON_TIMEZONES.map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        {tz.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Client Report Schedule
                </label>
                <select
                  value={form.report_frequency}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      report_frequency: e.target.value as ReportFrequency,
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                >
                  <option value="weekly">
                    Weekly Consolidated (Auto-Accumulates Daily · Recommended)
                  </option>
                  <option value="biweekly">
                    15-Day / Bi-Weekly Consolidated Digest
                  </option>
                  <option value="monthly">
                    Monthly Consolidated Retainer Digest
                  </option>
                  <option value="per_shift">
                    Every Shift (Immediate End-of-Day Email)
                  </option>
                </select>
              </div>

              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={form.auto_email_standup}
                    onChange={(e) => handleToggleAutoEmail(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-emerald-600"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <span>
                        {form.report_frequency === "weekly"
                          ? "Auto-Email Weekly Consolidated Report"
                          : form.report_frequency === "biweekly"
                            ? "Auto-Email 15-Day Consolidated Report"
                            : form.report_frequency === "monthly"
                              ? "Auto-Email Monthly Consolidated Report"
                              : "Auto-Email Standup on Shift End"}
                      </span>
                      {!isPro && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                          <Lock className="h-2.5 w-2.5" />
                          PRO
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-600">
                      {form.report_frequency === "per_shift"
                        ? "Automatically emails deliverables & approval link to your client on every clock-out."
                        : "Accumulates every shift automatically without daily inbox spam, then sends one consolidated report with a full day-by-day summary at the bottom."}
                    </div>
                  </div>
                </label>

                <label className="flex cursor-pointer items-start gap-3 border-t border-slate-200 pt-3">
                  <input
                    type="checkbox"
                    checked={form.auto_drive_share}
                    onChange={(e) => handleToggleDriveShare(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-sky-600"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <span>Auto-Share Google Doc to Boss Email</span>
                      {!isPro && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                          <Lock className="h-2.5 w-2.5" />
                          PRO
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-600">
                      Creates a Google Doc in ShiftPulse Reports and shares it
                      directly with your boss.
                      {!googleDriveConnected && isPro && (
                        <span className="ml-1 font-semibold text-amber-700">
                          (Connect Google Drive in Settings first.)
                        </span>
                      )}
                    </div>
                  </div>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {isPending
                    ? "Saving..."
                    : form.id
                      ? "Save Changes"
                      : "Create Client"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        reason={upgradeReason}
        proProductId={proProductId}
      />
    </>
  );
}
