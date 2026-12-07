"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  CalendarClock,
  LogOut,
  Receipt,
  Settings,
  Sparkles,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { UpgradeModal } from "@/components/UpgradeModal";

interface DashboardNavProps {
  userEmail: string;
  fullName: string | null;
  planTier: "free" | "pro";
  proProductId: string;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Command Center", icon: Activity },
  { href: "/dashboard/schedule", label: "Overlap Matrix", icon: CalendarClock },
  { href: "/dashboard/earnings", label: "Invoices & Ledger", icon: Receipt },
  { href: "/dashboard/clients", label: "Clients", icon: Users },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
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

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <>
      <header className="no-print sticky top-0 z-30 border-b border-[#E4E7EC] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#101828] text-xs font-bold text-white">
                SP
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-heading text-sm font-bold tracking-tight text-[#101828]">
                    ShiftPulse
                  </span>
                  {planTier === "pro" ? (
                    <span className="rounded-full border border-[#ABEFC6] bg-[#ECFDF3] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#067647]">
                      Pro
                    </span>
                  ) : (
                    <span className="rounded-full border border-[#E4E7EC] bg-[#F8F9FA] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#475467]">
                      Free
                    </span>
                  )}
                </div>
              </div>
            </Link>

            {/* Primary Nav */}
            <nav
              aria-label="Dashboard navigation"
              className="hidden items-center gap-1 md:flex"
            >
              {NAV_ITEMS.map((item) => {
                const isActive =
                  item.href === "/dashboard"
                    ? pathname === "/dashboard"
                    : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${
                      isActive
                        ? "bg-[#101828] text-white"
                        : "text-[#475467] hover:bg-[#F8F9FA] hover:text-[#101828]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2.5">
            {planTier === "free" && (
              <button
                type="button"
                onClick={() => setUpgradeOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#ABEFC6] bg-[#ECFDF3] px-3 py-1.5 text-xs font-semibold text-[#067647] transition hover:bg-[#D1FADF]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Upgrade Pro
              </button>
            )}

            <div className="hidden text-right sm:block">
              <div className="text-xs font-semibold text-[#101828]">
                {fullName || userEmail.split("@")[0]}
              </div>
              <div className="text-[11px] text-[#475467]">{userEmail}</div>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#475467] transition hover:bg-[#F8F9FA] hover:text-[#101828]"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        <nav className="flex overflow-x-auto border-t border-[#E4E7EC] px-4 py-2 md:hidden">
          <div className="flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium ${
                    isActive
                      ? "bg-[#101828] text-white"
                      : "text-[#475467] hover:bg-[#F8F9FA]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        proProductId={proProductId}
      />
    </>
  );
}
