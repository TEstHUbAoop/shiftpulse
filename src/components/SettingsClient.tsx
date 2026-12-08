"use client";

import { useState, useTransition } from "react";
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  Lock,
  Save,
  Sparkles,
  Unlink,
} from "lucide-react";
import { disconnectGoogleDrive, updateProfileSettings } from "@/actions/profile";
import { COMMON_TIMEZONES } from "@/lib/timezones";
import { UpgradeModal } from "@/components/UpgradeModal";
import type { Profile } from "@/types/database";

interface SettingsClientProps {
  profile: Profile;
  proProductId: string;
  driveConnectedNotice?: boolean;
  statusNotice?: string;
}

export function SettingsClient({
  profile,
  proProductId,
  driveConnectedNotice,
  statusNotice,
}: SettingsClientProps) {
  const [fullName, setFullName] = useState(profile.full_name ?? "");
  const [homeTimezone, setHomeTimezone] = useState(
    profile.home_timezone || "Asia/Manila"
  );
  const [homeCurrency, setHomeCurrency] = useState(
    profile.home_currency || "PHP"
  );
  const [tinNumber, setTinNumber] = useState(profile.tin_number ?? "");
  const [bankPayoutDetails, setBankPayoutDetails] = useState(
    profile.bank_payout_details ?? ""
  );
  const [payoutMethod, setPayoutMethod] = useState("Wise");
  const [payoutAccountName, setPayoutAccountName] = useState(
    profile.full_name ?? ""
  );
  const [payoutEmailOrBank, setPayoutEmailOrBank] = useState("");
  const [payoutAccountNumber, setPayoutAccountNumber] = useState("");
  const [payoutRoutingSwift, setPayoutRoutingSwift] = useState("");

  function applyStructuredPayout(next: {
    method?: string;
    accountName?: string;
    emailOrBank?: string;
    accountNumber?: string;
    routingSwift?: string;
  }) {
    const method = next.method ?? payoutMethod;
    const accName = next.accountName ?? payoutAccountName;
    const emailOrBank = next.emailOrBank ?? payoutEmailOrBank;
    const accNum = next.accountNumber ?? payoutAccountNumber;
    const swift = next.routingSwift ?? payoutRoutingSwift;

    const lines = [
      `Payment Method: ${method}`,
      accName.trim() ? `Account Name: ${accName.trim()}` : null,
      emailOrBank.trim()
        ? `${method === "Local Bank / SWIFT" ? "Bank Name" : `${method} Email`}: ${emailOrBank.trim()}`
        : null,
      accNum.trim() ? `Account Number: ${accNum.trim()}` : null,
      swift.trim() ? `Routing (ACH) / SWIFT: ${swift.trim()}` : null,
    ].filter(Boolean);

    setBankPayoutDetails(lines.join("\n"));
  }
  const [driveConnected, setDriveConnected] = useState(
    profile.google_drive_connected
  );
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(
    driveConnectedNotice
      ? {
          type: "success",
          text: "Google Drive connected. You can now enable Auto-Share Google Docs on your clients.",
        }
      : statusNotice
        ? { type: "error", text: statusNotice }
        : null
  );
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const isPro = profile.plan_tier === "pro";

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);

    startTransition(async () => {
      const res = await updateProfileSettings({
        full_name: fullName,
        home_timezone: homeTimezone,
        home_currency: homeCurrency,
        tin_number: tinNumber,
        bank_payout_details: bankPayoutDetails,
      });

      if (!res.success) {
        setBanner({
          type: "error",
          text: res.error ?? "Failed to update settings.",
        });
        return;
      }

      setBanner({
        type: "success",
        text: "Profile, TIN, and Wise/bank payout details saved.",
      });
    });
  }

  function handleConnectGoogleDrive() {
    setBanner(null);
    if (!isPro) {
      setUpgradeOpen(true);
      return;
    }
    window.location.href = "/api/google/connect";
  }

  function handleDisconnectDrive() {
    setBanner(null);
    startTransition(async () => {
      const res = await disconnectGoogleDrive();
      if (res.success) {
        setDriveConnected(false);
        setBanner({
          type: "success",
          text: "Google Drive disconnected.",
        });
      } else {
        setBanner({
          type: "error",
          text: res.error ?? "Failed to disconnect Google Drive.",
        });
      }
    });
  }

  return (
    <>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Settings &amp; Billing
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage your billing identity, BIR TIN, Wise/SWIFT payout details,
            Google Drive integration, and subscription.
          </p>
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

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleSaveProfile}
            className="surface-card space-y-5 rounded-2xl p-6 lg:col-span-2"
          >
            <h2 className="text-sm font-bold text-slate-900">
              Contractor Profile &amp; Payout Ledger
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Juan Dela Cruz"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Tax Identification Number (BIR TIN)
                </label>
                <input
                  type="text"
                  value={tinNumber}
                  onChange={(e) => setTinNumber(e.target.value)}
                  placeholder="123-456-789-000"
                  className="tabular-mono mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Home Timezone
                </label>
                <select
                  value={homeTimezone}
                  onChange={(e) => setHomeTimezone(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                >
                  {COMMON_TIMEZONES.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Home Currency
                </label>
                <select
                  value={homeCurrency}
                  onChange={(e) => setHomeCurrency(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                >
                  <option value="PHP">PHP (Philippine Peso)</option>
                  <option value="USD">USD (US Dollar)</option>
                  <option value="SGD">SGD (Singapore Dollar)</option>
                  <option value="INR">INR (Indian Rupee)</option>
                </select>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div>
                <div className="text-xs font-bold text-slate-900">
                  Payout Details Builder (Auto-Formatted on Invoices)
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Fill in your account details below and ShiftPulse automatically
                  formats the payment block printed on every client invoice.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Payout Method
                  </label>
                  <select
                    value={payoutMethod}
                    onChange={(e) => {
                      setPayoutMethod(e.target.value);
                      applyStructuredPayout({ method: e.target.value });
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 outline-none focus:border-slate-900"
                  >
                    <option value="Wise">Wise (USD / AUD / GBP / EUR)</option>
                    <option value="Local Bank / SWIFT">Local PH Bank (BPI / BDO / UnionBank)</option>
                    <option value="Payoneer">Payoneer</option>
                    <option value="PayPal">PayPal</option>
                    <option value="GCash / Maya">GCash / Maya</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Account Holder Name
                  </label>
                  <input
                    type="text"
                    value={payoutAccountName}
                    onChange={(e) => {
                      setPayoutAccountName(e.target.value);
                      applyStructuredPayout({ accountName: e.target.value });
                    }}
                    placeholder={fullName || "Juan Dela Cruz"}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    {payoutMethod === "Local Bank / SWIFT"
                      ? "Bank Name (e.g. BPI, BDO, UnionBank)"
                      : `${payoutMethod} Email / Handle`}
                  </label>
                  <input
                    type="text"
                    value={payoutEmailOrBank}
                    onChange={(e) => {
                      setPayoutEmailOrBank(e.target.value);
                      applyStructuredPayout({ emailOrBank: e.target.value });
                    }}
                    placeholder={
                      payoutMethod === "Local Bank / SWIFT"
                        ? "Bank of the Philippine Islands (BPI)"
                        : "you@email.com"
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Account Number / IBAN
                  </label>
                  <input
                    type="text"
                    value={payoutAccountNumber}
                    onChange={(e) => {
                      setPayoutAccountNumber(e.target.value);
                      applyStructuredPayout({ accountNumber: e.target.value });
                    }}
                    placeholder="0000-0000-0000"
                    className="tabular-mono mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Routing (ACH) / SWIFT Code
                </label>
                <input
                  type="text"
                  value={payoutRoutingSwift}
                  onChange={(e) => {
                    setPayoutRoutingSwift(e.target.value);
                    applyStructuredPayout({ routingSwift: e.target.value });
                  }}
                  placeholder="026073150 or BOPIPHMM"
                  className="tabular-mono mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-slate-900"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[
                    { label: "BPI (BOPIPHMM)", val: "BOPIPHMM" },
                    { label: "UnionBank (UBPHPHMM)", val: "UBPHPHMM" },
                    { label: "BDO (BNORPHMM)", val: "BNORPHMM" },
                    { label: "Wise USD ACH", val: "026073150" },
                  ].map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => {
                        setPayoutRoutingSwift(chip.val);
                        applyStructuredPayout({ routingSwift: chip.val });
                      }}
                      className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                    >
                      + {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Formatted Invoice Preview (editable)
                </label>
                <textarea
                  rows={4}
                  value={bankPayoutDetails}
                  onChange={(e) => setBankPayoutDetails(e.target.value)}
                  placeholder="Your formatted payout details appear here automatically as you type above..."
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:border-slate-900"
                />
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-200 pt-4">
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {isPending ? "Saving..." : "Save Profile Settings"}
              </button>
            </div>
          </form>

          <div className="space-y-6">
            <section className="surface-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-sky-600" />
                  <h2 className="text-sm font-bold text-slate-900">
                    Google Drive Auto-Share
                  </h2>
                </div>
                {driveConnected ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                    <CheckCircle2 className="h-3 w-3" />
                    Connected
                  </span>
                ) : isPro ? (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    Pro Ready
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200">
                    <Lock className="h-2.5 w-2.5" />
                    PRO
                  </span>
                )}
              </div>

              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Uses least-privilege <span className="font-mono">drive.file</span>{" "}
                scope to create standup docs inside{" "}
                <span className="font-semibold text-slate-900">
                  ShiftPulse Reports
                </span>{" "}
                and share directly with your boss&apos;s email.
              </p>

              <div className="mt-4">
                {driveConnected ? (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handleDisconnectDrive}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-red-600"
                  >
                    <Unlink className="h-3.5 w-3.5" />
                    Disconnect Google Drive
                  </button>
                ) : isPro ? (
                  <button
                    type="button"
                    onClick={handleConnectGoogleDrive}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-800 transition hover:bg-sky-100"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Connect Google Drive
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setUpgradeOpen(true)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                  >
                    <Lock className="h-3.5 w-3.5 text-amber-600" />
                    Unlock Google Drive with Pro
                  </button>
                )}
              </div>
            </section>

            <section className="surface-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-emerald-600" />
                  <h2 className="text-sm font-bold text-slate-900">
                    Subscription &amp; Billing
                  </h2>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ring-1 ${
                    isPro
                      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                      : "bg-slate-100 text-slate-600 ring-slate-200"
                  }`}
                >
                  {isPro ? "Pro Active" : "Starter"}
                </span>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {isPro
                  ? "Your ShiftPulse Pro subscription is active. Manage invoices, payment methods, or cancellation via Polar.sh."
                  : "Upgrade to Pro ($9/mo or $79/yr) for unlimited clients, automated boss emails, Google Drive auto-share, and BIR CSV exports."}
              </p>

              <div className="mt-4">
                {isPro ? (
                  profile.subscription_status === "super_admin" ||
                  !profile.polar_customer_id ? (
                    <div className="space-y-2.5">
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-center text-xs font-semibold text-emerald-800">
                        {profile.subscription_status === "super_admin"
                          ? "Super Admin · Permanent Pro Access"
                          : "Pro Workspace Active"}
                      </div>
                      {proProductId && (
                        <a
                          href={`/api/checkout?products=${encodeURIComponent(proProductId)}`}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
                        >
                          Preview Polar Pro Checkout
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  ) : (
                    <a
                      href="/api/portal"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      Open Polar Customer Portal
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={() => setUpgradeOpen(true)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Upgrade to ShiftPulse Pro
                  </button>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        proProductId={proProductId}
      />
    </>
  );
}
