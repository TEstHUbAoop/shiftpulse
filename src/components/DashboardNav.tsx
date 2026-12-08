"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  ArrowUpRight,
  CalendarClock,
  Crown,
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
  isSuperAdmin?: boolean;
  adminUnread?: number;
  proProductId: string;
}

const ADMIN_NAV = [
  { href: "/dashboard/admin", label: "Super Admin Console", icon: Crown },
];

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
  isSuperAdmin = false,
  adminUnread = 0,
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
        <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {title}
        </div>
        <div className="mt-2 space-y-1">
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
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13.5px] font-medium transition ${
                  isActive
                    ? "bg-white/10 font-semibold text-white shadow-sm"
                    : "text-slate-300 hover:bg-white/[0.05] hover:text-white"
                }`}
              >
                <Icon
                  className={`h-[18px] w-[18px] ${
                    isActive ? "text-emerald-400" : "text-slate-400"
                  }`}
                />
                <span className="flex-1">{item.label}</span>
                {item.href === "/dashboard/admin" && adminUnread > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-[11px] font-bold text-slate-950">
                    {adminUnread}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </div>
    );
  }

  const sidebarInner = (
    <div className="flex h-full flex-col justify-between bg-[#0F172A] text-white">
      <div>
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
          <Link href="/dashboard" className="flex items-center gap-3">
            <BrandMark size="md" />
            <div className="leading-none">
              <div className="font-heading text-[17px] font-bold tracking-tight text-white">
                ShiftPulse
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold">
                {planTier === "pro" ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold tracking-wide text-emerald-300 ring-1 ring-emerald-400/30">
                    PRO EXECUTIVE
                  </span>
                ) : (
                  <span className="text-slate-400">Starter Plan</span>
                )}
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-6 px-3.5 py-6">
          {renderNavGroup("Workspace", WORKSPACE_NAV)}
          {renderNavGroup("Finance", FINANCE_NAV)}
          {isSuperAdmin && renderNavGroup("Administration", ADMIN_NAV)}
        </div>
      </div>

      <div className="space-y-3 border-t border-white/10 p-4">
        {planTier === "free" ? (
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white">
                Starter Plan
              </span>
              <span className="tabular-mono text-[11px] text-slate-400">
                10 shifts/mo
              </span>
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-300">
              Upgrade for automated boss standup emails, unlimited clients, and
              BIR CSV tax exports.
            </p>
            <button
              type="button"
              onClick={() => setUpgradeOpen(true)}
              className="mt-3 inline-flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              Upgrade to Pro
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-emerald-300">
              {isSuperAdmin ? "Super Admin · Pro" : "ShiftPulse Pro"}
            </span>
            <Link
              href={isSuperAdmin ? "/dashboard/admin" : "/api/portal"}
              className="font-medium text-emerald-200 underline-offset-2 hover:underline"
            >
              {isSuperAdmin ? "Console" : "Billing"}
            </Link>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 rounded-lg px-1.5 py-1">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-xs font-bold text-white">
              {initials || "U"}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-white">
                {displayName}
              </div>
              <div className="truncate text-[11px] text-slate-400">
                {planTier === "pro" ? "Pro Member" : "Starter Account"}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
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
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 bg-[#0F172A] shadow-lg lg:block">
        {sidebarInner}
      </aside>

      <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-[#0F172A] px-4 py-3 text-white lg:hidden">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <BrandMark size="sm" />
          <span className="font-heading text-base font-bold text-white">
            ShiftPulse
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-lg border border-white/15 p-2 text-slate-200"
          aria-label="Open menu"
        >
          <Menu className="h-4 w-4" />
        </button>
      </header>

      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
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
