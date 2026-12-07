"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  ArrowUpRight,
  CalendarClock,
  LogOut,
  Menu,
  Receipt,
  Settings,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { UpgradeModal } from "@/components/UpgradeModal";

interface DashboardNavProps {
  userEmail: string;
  fullName: string | null;
  planTier: "free" | "pro";
  proProductId: string;
}

const WORKSPACE_NAV = [
  { href: "/dashboard", label: "Overview", icon: Activity },
  { href: "/dashboard/schedule", label: "Timezone Matrix", icon: CalendarClock },
  { href: "/dashboard/clients", label: "Clients", icon: Users },
];

const FINANCE_NAV = [
  { href: "/dashboard/earnings", label: "Invoices & Ledger", icon: Receipt },
  { href: "/dashboard/settings", label: "Settings & Billing", icon: Settings },
];

export function DashboardNav({
  userEmail,
  fullName,
  planTier,
  proProductId,
}: DashboardNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const displayName = fullName?.trim() || userEmail.split("@")[0] || "Account";
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("");

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  function renderNavGroup(
    title: string,
    items: { href: string; label: string; icon: typeof Activity }[]
  ) {
    return (
      <div>
        <div className="px-3 text-[11px] font-medium uppercase tracking-wider text-slate-500">
          {title}
        </div>
        <div className="mt-1.5 space-y-0.5">
          {items.map((item) => {
            const isActive =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition ${
                  isActive
                    ? "bg-white/[0.08] font-semibold text-white"
                    : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-100"
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${
                    isActive ? "text-emerald-400" : "text-slate-500"
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    );
  }

  const sidebarInner = (
    <div className="flex h-full flex-col justify-between bg-[#0D1119]">
      <div>
        <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-4">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <BrandMark size="sm" />
            <div className="leading-none">
              <div className="font-heading text-[14px] font-bold tracking-tight text-white">
                ShiftPulse
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                {planTier === "pro" ? "Pro Workspace" : "Starter Plan"}
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1 text-slate-400 hover:bg-white/[0.06] lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-6 px-3 py-5">
          {renderNavGroup("Workspace", WORKSPACE_NAV)}
          {renderNavGroup("Finance", FINANCE_NAV)}
        </div>
      </div>

      <div className="space-y-3 border-t border-white/[0.08] p-3">
        {planTier === "free" ? (
          <div className="rounded-xl border border-white/[0.08] bg-[#131926] p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white">
                Starter Plan
              </span>
              <span className="tabular-mono text-[11px] text-slate-400">
                10 shifts/mo
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              Upgrade for unlimited clients, Google Drive docs, and BIR CSV
              exports.
            </p>
            <button
              type="button"
              onClick={() => setUpgradeOpen(true)}
              className="mt-3 inline-flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              Upgrade to Pro
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs">
            <span className="font-semibold text-emerald-300">ShiftPulse Pro</span>
            <Link
              href="/api/portal"
              className="font-medium text-emerald-300 underline-offset-2 hover:underline"
            >
              Billing
            </Link>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 rounded-lg px-1.5 py-1">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-xs font-semibold text-slate-200">
              {initials || "U"}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-white">
                {displayName}
              </div>
              <div className="truncate text-[11px] text-slate-400">
                {userEmail}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-white/[0.08] bg-[#0D1119] lg:block">
        {sidebarInner}
      </aside>

      <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-white/[0.08] bg-[#0D1119]/95 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/dashboard" className="flex items-center gap-2">
          <BrandMark size="sm" />
          <span className="font-heading text-sm font-bold text-white">
            ShiftPulse
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-md border border-white/10 p-1.5 text-slate-300"
          aria-label="Open menu"
        >
          <Menu className="h-4 w-4" />
        </button>
      </header>

      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 shadow-2xl">{sidebarInner}</div>
        </div>
      )}

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        proProductId={proProductId}
      />
    </>
  );
}
