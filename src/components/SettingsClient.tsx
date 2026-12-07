"use client";

import { useState, useTransition } from "react";
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  Save,
  Sparkles,
  Unlink,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { disconnectGoogleDrive, updateProfileSettings } from "@/actions/profile";
import { COMMON_TIMEZONES } from "@/lib/timezones";
import { UpgradeModal } from "@/components/UpgradeModal";
import type { Profile } from "@/types/database";

const GOOGLE_AUTH_ENABLED =
  process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true";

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

  async function handleConnectGoogleDrive() {
    setBanner(null);
    if (!GOOGLE_AUTH_ENABLED) {
      setBanner({
        type: "error",
        text: "Google OAuth is not enabled on this workspace yet. Automated Resend email standups work immediately without Google Drive.",
      });
      return;
    }

    const supabase = createClient();
    const origin = window.location.origin;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        scopes: "https://www.googleapis.com/auth/drive.file",
        queryParams: {
          access_type: "offline",
          prompt: "consent",
        },
        redirectTo: `${origin}/auth/callback?next=/dashboard/settings&drive=1`,
      },
    });

    if (error) {
      setBanner({
        type: "error",
        text: error.message,
      });
    }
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
          <h1 className="text-[22px] font-bold tracking-tight text-[#101828]">
            Settings &amp; Billing
          </h1>
          <p className="mt-1 text-sm text-[#667085]">
            Manage your billing identity, BIR TIN, Wise/SWIFT payout details,
            Google Drive integration, and subscription.
          </p>
        </div>

        {banner && (
          <div
            className={`rounded-lg border px-4 py-2.5 text-sm font-medium ${
              banner.type === "success"
                ? "border-[#ABEFC6] bg-[#ECFDF3] text-[#067647]"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {banner.text}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Profile & Payout Details Form */}
          <form
            onSubmit={handleSaveProfile}
            className="surface-card space-y-5 rounded-xl p-6 lg:col-span-2"
          >
            <h2 className="text-sm font-bold text-[#101828]">
              Contractor Profile &amp; Payout Ledger
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#344054]">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Juan Dela Cruz"
                  className="mt-1.5 w-full rounded-lg border border-[#D0D5DD] px-3 py-2 text-sm outline-none focus:border-[#101828]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#344054]">
                  Tax Identification Number (BIR TIN)
                </label>
                <input
                  type="text"
                  value={tinNumber}
                  onChange={(e) => setTinNumber(e.target.value)}
                  placeholder="123-456-789-000"
                  className="tabular-mono mt-1.5 w-full rounded-lg border border-[#D0D5DD] px-3 py-2 text-sm outline-none focus:border-[#101828]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#344054]">
                  Home Timezone
                </label>
                <select
                  value={homeTimezone}
                  onChange={(e) => setHomeTimezone(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-sm outline-none focus:border-[#101828]"
                >
                  {COMMON_TIMEZONES.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#344054]">
                  Home Currency
                </label>
                <select
                  value={homeCurrency}
                  onChange={(e) => setHomeCurrency(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-sm outline-none focus:border-[#101828]"
                >
                  <option value="PHP">PHP — Philippine Peso</option>
                  <option value="USD">USD — US Dollar</option>
                  <option value="SGD">SGD — Singapore Dollar</option>
                  <option value="INR">INR — Indian Rupee</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054]">
                Wise / SWIFT / Local Bank Payout Details
              </label>
              <p className="mt-0.5 text-xs text-[#667085]">
                Printed automatically at the bottom of your generated client
                invoices.
              </p>
              <textarea
                rows={4}
                value={bankPayoutDetails}
                onChange={(e) => setBankPayoutDetails(e.target.value)}
                placeholder={
                  "Wise Email: juan@example.com\nAccount Name: Juan Dela Cruz\nUSD Routing (ACH): 026073150\nBank SWIFT: BOPIPHMM (BPI)"
                }
                className="mt-1.5 w-full rounded-lg border border-[#D0D5DD] px-3 py-2 font-mono text-xs outline-none focus:border-[#101828]"
              />
            </div>

            <div className="flex justify-end border-t border-[#EAECF0] pt-4">
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#101828] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1D2939] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {isPending ? "Saving..." : "Save Profile Settings"}
              </button>
            </div>
          </form>

          {/* Right Column */}
          <div className="space-y-6">
            {/* Google Drive */}
            <section className="surface-card rounded-xl p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#175CD3]" />
                  <h2 className="text-sm font-bold text-[#101828]">
                    Google Drive Auto-Share
                  </h2>
                </div>
                {driveConnected ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#ABEFC6] bg-[#ECFDF3] px-2 py-0.5 text-[10px] font-bold text-[#067647]">
                    <CheckCircle2 className="h-3 w-3" />
                    Connected
                  </span>
                ) : (
                  <span className="rounded-full border border-[#EAECF0] bg-[#FAFAFB] px-2 py-0.5 text-[10px] font-semibold text-[#667085]">
                    Optional
                  </span>
                )}
              </div>

              <p className="mt-2 text-xs leading-relaxed text-[#475467]">
                Uses least-privilege <span className="font-mono">drive.file</span>{" "}
                scope to create standup docs inside{" "}
                <span className="font-semibold text-[#101828]">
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
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-semibold text-[#475467] hover:bg-[#F9FAFB] hover:text-red-600"
                  >
                    <Unlink className="h-3.5 w-3.5" />
                    Disconnect Google Drive
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleConnectGoogleDrive}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#D1E9FF] bg-[#EFF8FF] px-3.5 py-2 text-xs font-semibold text-[#175CD3] hover:bg-[#D1E9FF]/70"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    {GOOGLE_AUTH_ENABLED
                      ? "Connect Google Drive"
                      : "Google Drive (Setup Pending)"}
                  </button>
                )}
              </div>
            </section>

            {/* Polar Subscription */}
            <section className="surface-card rounded-xl p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-[#067647]" />
                  <h2 className="text-sm font-bold text-[#101828]">
                    Subscription &amp; Billing
                  </h2>
                </div>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                    isPro
                      ? "border-[#ABEFC6] bg-[#ECFDF3] text-[#067647]"
                      : "border-[#EAECF0] bg-[#FAFAFB] text-[#667085]"
                  }`}
                >
                  {isPro ? "Pro Active" : "Starter"}
                </span>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-[#475467]">
                {isPro
                  ? "Your ShiftPulse Pro subscription is active. Manage invoices, payment methods, or cancellation via Polar.sh."
                  : "Upgrade to Pro ($9/mo or $79/yr) for unlimited clients, unlimited shifts & boss emails, Google Drive auto-share, and BIR CSV exports."}
              </p>

              <div className="mt-4">
                {isPro ? (
                  <a
                    href="/api/portal"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-semibold text-[#101828] hover:bg-[#F9FAFB]"
                  >
                    Open Polar Customer Portal
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setUpgradeOpen(true)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#101828] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D2939]"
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
