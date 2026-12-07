"use client";

import { useState, useTransition } from "react";
import {
  FileText,
  Globe,
  Lock,
  Mail,
  Pencil,
  Plus,
  X,
} from "lucide-react";
import { createClientRecord, updateClientRecord } from "@/actions/clients";
import { COMMON_TIMEZONES, getCityLabel } from "@/lib/timezones";
import { formatCurrency } from "@/lib/fx";
import { UpgradeModal } from "@/components/UpgradeModal";
import type { BillingCurrency, Client } from "@/types/database";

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
  hourly_rate: "15.00",
  auto_email_standup: true,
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
  const [isPending, startTransition] = useTransition();

  const activeCount = clients.filter((c) => c.is_active).length;

  function openNewClientForm() {
    setBanner(null);
    if (!isPro && activeCount >= 1) {
      setUpgradeReason(
        "Free plan includes 1 active international client. Upgrade to ShiftPulse Pro to add unlimited clients."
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
      hourly_rate: String(client.hourly_rate),
      auto_email_standup: client.auto_email_standup,
      auto_drive_share: client.auto_drive_share,
      is_active: client.is_active,
    });
    setFormOpen(true);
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
          : "Client added! Standups will automatically target this boss email.",
      });
    });
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#101828]">
              International Clients
            </h1>
            <p className="mt-1 text-sm text-[#475467]">
              Configure boss emails once to automate shift-end standup delivery
              and multi-currency billing.
            </p>
          </div>

          <button
            type="button"
            onClick={openNewClientForm}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#101828] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1D2939]"
          >
            <Plus className="h-4 w-4" />
            Add Client
            {!isPro && (
              <span className="ml-1 rounded bg-white/15 px-1.5 py-0.5 text-[10px]">
                {activeCount}/1 Free
              </span>
            )}
          </button>
        </div>

        {banner && (
          <div
            className={`rounded-md border px-4 py-2.5 text-sm font-medium ${
              banner.type === "success"
                ? "border-[#ABEFC6] bg-[#ECFDF3] text-[#067647]"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {banner.text}
          </div>
        )}

        {/* Client Cards Grid */}
        {clients.length === 0 ? (
          <div className="rounded-lg border border-[#E4E7EC] bg-white px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#101828]">
              No international clients configured yet.
            </p>
            <p className="mt-1 text-xs text-[#475467]">
              Add your first client with their timezone, hourly rate, and boss
              email for automated standups.
            </p>
            <button
              type="button"
              onClick={openNewClientForm}
              className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#101828] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D2939]"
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
                className="flex flex-col justify-between rounded-lg border border-[#E4E7EC] bg-white p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-[#101828]">
                        {client.company_name || client.client_name}
                      </h2>
                      <p className="text-xs text-[#475467]">
                        Boss / Contact: {client.client_name} ·{" "}
                        <span className="font-medium text-[#101828]">
                          {client.contact_email}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditClientForm(client)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E4E7EC] bg-white px-2.5 py-1 text-xs font-semibold text-[#475467] hover:bg-[#F8F9FA] hover:text-[#101828]"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </button>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 rounded-md border border-[#E4E7EC] bg-[#F8F9FA] p-3 text-xs">
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-[#475467]">
                        Hourly Rate
                      </div>
                      <div className="mt-0.5 tabular-mono text-sm font-bold text-[#067647]">
                        {formatCurrency(
                          Number(client.hourly_rate),
                          client.billing_currency
                        )}
                        /hr
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-[#475467]">
                        Timezone
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 font-semibold text-[#101828]">
                        <Globe className="h-3 w-3 text-[#175CD3]" />
                        {getCityLabel(client.client_timezone)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E4E7EC] pt-3.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      client.auto_email_standup
                        ? "border-[#ABEFC6] bg-[#ECFDF3] text-[#067647]"
                        : "border-[#E4E7EC] bg-[#F8F9FA] text-[#475467]"
                    }`}
                  >
                    <Mail className="h-3 w-3" />
                    Auto-Email: {client.auto_email_standup ? "On" : "Off"}
                  </span>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      client.auto_drive_share
                        ? "border-[#B2DDFF] bg-[#EFF8FF] text-[#175CD3]"
                        : "border-[#E4E7EC] bg-[#F8F9FA] text-[#475467]"
                    }`}
                  >
                    <FileText className="h-3 w-3" />
                    Google Drive: {client.auto_drive_share ? "On" : "Off"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Client Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#101828]/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-lg border border-[#E4E7EC] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E4E7EC] px-6 py-4">
              <h2 className="text-base font-bold text-[#101828]">
                {form.id ? "Edit International Client" : "Add International Client"}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-md p-1 text-[#475467] hover:bg-[#F8F9FA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#101828]">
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
                    className="mt-1 w-full rounded-md border border-[#E4E7EC] px-3 py-2 text-sm outline-none focus:border-[#101828]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#101828]">
                    Company Name
                  </label>
                  <input
                    type="text"
                    value={form.company_name}
                    onChange={(e) =>
                      setForm({ ...form, company_name: e.target.value })
                    }
                    placeholder="Northstar Commerce LLC"
                    className="mt-1 w-full rounded-md border border-[#E4E7EC] px-3 py-2 text-sm outline-none focus:border-[#101828]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#101828]">
                  Boss Email (Auto-Standup Recipient) *
                </label>
                <input
                  type="email"
                  required
                  value={form.contact_email}
                  onChange={(e) =>
                    setForm({ ...form, contact_email: e.target.value })
                  }
                  placeholder="sarah@northstarcommerce.com"
                  className="mt-1 w-full rounded-md border border-[#E4E7EC] px-3 py-2 text-sm outline-none focus:border-[#101828]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-[#101828]">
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
                    className="mt-1 w-full rounded-md border border-[#E4E7EC] bg-white px-3 py-2 text-sm outline-none focus:border-[#101828]"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="AUD">AUD (A$)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </div>

                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-[#101828]">
                    Hourly Rate *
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
                    className="tabular-mono mt-1 w-full rounded-md border border-[#E4E7EC] px-3 py-2 text-sm outline-none focus:border-[#101828]"
                  />
                </div>

                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-[#101828]">
                    Timezone
                  </label>
                  <select
                    value={form.client_timezone}
                    onChange={(e) =>
                      setForm({ ...form, client_timezone: e.target.value })
                    }
                    className="mt-1 w-full rounded-md border border-[#E4E7EC] bg-white px-2.5 py-2 text-sm outline-none focus:border-[#101828]"
                  >
                    {COMMON_TIMEZONES.map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        {tz.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Automation Toggles */}
              <div className="space-y-3 rounded-md border border-[#E4E7EC] bg-[#F8F9FA] p-4">
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={form.auto_email_standup}
                    onChange={(e) =>
                      setForm({ ...form, auto_email_standup: e.target.checked })
                    }
                    className="mt-0.5 h-4 w-4 accent-[#067647]"
                  />
                  <div>
                    <div className="text-xs font-semibold text-[#101828]">
                      Auto-Email Standup on Shift End (Free &amp; Pro)
                    </div>
                    <div className="text-xs text-[#475467]">
                      Automatically dispatches the formatted deliverables &amp;
                      public verification link to the boss&apos;s email via Resend.
                    </div>
                  </div>
                </label>

                <label className="flex cursor-pointer items-start gap-3 border-t border-[#E4E7EC] pt-3">
                  <input
                    type="checkbox"
                    checked={form.auto_drive_share}
                    onChange={(e) => handleToggleDriveShare(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#175CD3]"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#101828]">
                      <span>Auto-Share Google Doc to Boss Email</span>
                      {!isPro && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-[#FFFAEB] px-1.5 py-0.5 text-[10px] font-bold text-[#B54708]">
                          <Lock className="h-2.5 w-2.5" />
                          PRO
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#475467]">
                      Creates a Google Doc in your{" "}
                      <span className="font-mono">ShiftPulse Reports</span>{" "}
                      folder and shares it as Commenter with your boss.
                      {!googleDriveConnected && isPro && (
                        <span className="ml-1 font-medium text-[#B54708]">
                          (Connect Google Drive in Settings to activate.)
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
                  className="rounded-md border border-[#E4E7EC] bg-white px-4 py-2 text-xs font-semibold text-[#475467] hover:bg-[#F8F9FA]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-md bg-[#101828] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D2939] disabled:opacity-50"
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
