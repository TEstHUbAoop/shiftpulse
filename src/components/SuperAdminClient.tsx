"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import {
  Activity,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  Database,
  FileText,
  Inbox,
  Mail,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  AlertTriangle,
} from "lucide-react";
import {
  adminDeleteUser,
  adminDowngradeToFree,
  adminEnforceExpiredTrials,
  adminGrantProPlan,
} from "@/actions/admin";
import {
  AdminInboxPanel,
  AdminPaymentsPanel,
} from "@/components/AdminOperationsPanels";
import type {
  AdminPaymentRow,
  AdminThread,
  PaymentConfig,
} from "@/types/support";

export interface AdminUserRow {
  id: string;
  email: string;
  fullName: string | null;
  planTier: "free" | "pro";
  subscriptionStatus: string;
  googleDriveConnected: boolean;
  createdAt: string;
  lastSignInAt: string | null;
  clientCount: number;
  shiftCount: number;
  invoiceCount: number;
}

export interface SystemHealthItem {
  name: string;
  status: "ready" | "warning";
  detail: string;
}

interface SuperAdminClientProps {
  currentAdminId: string;
  users: AdminUserRow[];
  stats: {
    totalUsers: number;
    proUsers: number;
    trialUsers: number;
    totalClients: number;
    totalShifts: number;
    totalInvoices: number;
  };
  health: SystemHealthItem[];
  initialThreads: AdminThread[];
  initialPaymentRequests: AdminPaymentRow[];
  initialPaymentConfig: PaymentConfig;
}

type PlanActionOption =
  | "trial_7"
  | "trial_12"
  | "trial_30"
  | "permanent"
  | "super_admin"
  | "free";

type AdminTab = "users" | "inbox" | "payments" | "health";

export function SuperAdminClient({
  currentAdminId,
  users,
  stats,
  health,
  initialThreads,
  initialPaymentRequests,
  initialPaymentConfig,
}: SuperAdminClientProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>("users");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<
    "all" | "pro" | "trial" | "free" | "super_admin"
  >("all");
  const [selectedActionByUser, setSelectedActionByUser] = useState<
    Record<string, PlanActionOption>
  >({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    function syncFromHash() {
      const h = window.location.hash.replace("#", "");
      if (h === "inbox" || h === "payments" || h === "health" || h === "users") {
        setActiveTab(h);
      }
    }
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  const unreadInboxCount = initialThreads.reduce((s, t) => s + t.unread, 0);
  const pendingPaymentsCount = initialPaymentRequests.filter(
    (r) => r.status === "pending"
  ).length;
  const healthWarningsCount = health.filter((h) => h.status !== "ready").length;

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (filter === "super_admin" && u.subscriptionStatus !== "super_admin") {
        return false;
      }
      if (
        filter === "trial" &&
        !u.subscriptionStatus.startsWith("trial_until_")
      ) {
        return false;
      }
      if (filter === "pro" && u.planTier !== "pro") return false;
      if (filter === "free" && u.planTier !== "free") return false;

      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        (u.fullName || "").toLowerCase().includes(q) ||
        u.subscriptionStatus.toLowerCase().includes(q)
      );
    });
  }, [users, search, filter]);

  function handleApplyPlan(userId: string) {
    const action = selectedActionByUser[userId] || "trial_12";
    setBanner(null);

    startTransition(async () => {
      const res =
        action === "free"
          ? await adminDowngradeToFree(userId)
          : await adminGrantProPlan({ targetUserId: userId, mode: action });

      if (!res.success) {
        setBanner({
          type: "error",
          text: res.error ?? "Failed to update user access.",
        });
      } else {
        setBanner({
          type: "success",
          text: res.message ?? "User plan updated.",
        });
      }
    });
  }

  function handleDeleteUser(userId: string) {
    setBanner(null);
    startTransition(async () => {
      const res = await adminDeleteUser(userId);
      setConfirmDeleteId(null);
      if (!res.success) {
        setBanner({
          type: "error",
          text: res.error ?? "Failed to delete user.",
        });
      } else {
        setBanner({
          type: "success",
          text: res.message ?? "User deleted.",
        });
      }
    });
  }

  function handleSweepExpiredTrials() {
    setBanner(null);
    startTransition(async () => {
      const res = await adminEnforceExpiredTrials();
      if (!res.success) {
        setBanner({
          type: "error",
          text: res.error ?? "Failed to check expired trials.",
        });
      } else {
        setBanner({
          type: "success",
          text: res.message ?? "Trial check complete.",
        });
      }
    });
  }

  function renderPlanBadge(u: AdminUserRow) {
    if (u.subscriptionStatus === "super_admin") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#0F172A] px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
          <Crown className="h-3 w-3 shrink-0" />
          Super Admin
        </span>
      );
    }
    if (u.subscriptionStatus.startsWith("trial_until_")) {
      const until = u.subscriptionStatus.replace("trial_until_", "");
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800 ring-1 ring-sky-200">
          <Clock className="h-3 w-3 shrink-0" />
          Trial · {until}
        </span>
      );
    }
    if (u.planTier === "pro") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200">
          <Sparkles className="h-3 w-3 shrink-0" />
          Pro ({u.subscriptionStatus})
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
        Starter (Free)
      </span>
    );
  }

  return (
    <div className="space-y-6">
      {/* Executive Navy Super Admin Header */}
      <section className="executive-hero-bg overflow-hidden rounded-2xl p-6 text-white sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <Crown className="h-3.5 w-3.5 shrink-0" />
              Founder Super Admin Console
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-white">
              Platform Operations &amp; User Access
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-300">
              Manage user plans, grant Pro trials, sweep expired trials, monitor
              live integrations, and moderate spam accounts directly from your
              browser with zero IDE needed.
            </p>
          </div>

          <button
            type="button"
            disabled={isPending}
            onClick={handleSweepExpiredTrials}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            Sweep Expired Trials
          </button>
        </div>

        <div className="mt-5 flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-[11px] text-slate-300">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            Privacy &amp; Security Isolation active: user passwords, OAuth
            tokens, bank payout details, BIR TINs, and private shift notes are
            never exposed in this console.
          </span>
        </div>
      </section>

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

      {/* Platform KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="surface-card rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Users className="h-4 w-4 text-slate-700" />
            Total Users
          </div>
          <div className="mt-2 tabular-mono text-2xl font-bold text-slate-900">
            {stats.totalUsers}
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Sparkles className="h-4 w-4 text-emerald-600" />
            Active Pro &amp; Trials
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="tabular-mono text-2xl font-bold text-emerald-700">
              {stats.proUsers}
            </span>
            <span className="text-[11px] font-medium text-slate-500">
              ({stats.trialUsers} trial)
            </span>
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Activity className="h-4 w-4 text-sky-600" />
            Tracked Shifts
          </div>
          <div className="mt-2 tabular-mono text-2xl font-bold text-slate-900">
            {stats.totalShifts}
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Receipt className="h-4 w-4 text-amber-600" />
            Clients &amp; Invoices
          </div>
          <div className="mt-2 tabular-mono text-2xl font-bold text-slate-900">
            {stats.totalClients}{" "}
            <span className="text-sm font-medium text-slate-400">/</span>{" "}
            {stats.totalInvoices}
          </div>
        </div>
      </div>

      {/* Dedicated Super Admin Section Tabs */}
      <div className="surface-card flex flex-wrap items-center gap-1.5 rounded-2xl p-1.5">
        {(
          [
            {
              id: "users",
              label: "Users & Access",
              icon: Users,
              badge: stats.totalUsers,
              badgeStyle: "bg-slate-200 text-slate-700",
            },
            {
              id: "inbox",
              label: "Support Inbox",
              icon: Inbox,
              badge: unreadInboxCount,
              badgeStyle: "bg-emerald-500 text-slate-950",
            },
            {
              id: "payments",
              label: "Payments & Portal",
              icon: CreditCard,
              badge: pendingPaymentsCount,
              badgeStyle: "bg-amber-400 text-slate-950",
            },
            {
              id: "health",
              label: "System Health",
              icon: Database,
              badge: healthWarningsCount,
              badgeStyle: "bg-amber-100 text-amber-800",
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                window.history.replaceState(null, "", `#${tab.id}`);
              }}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition sm:flex-initial ${
                isActive
                  ? "bg-[#0F172A] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon
                className={`h-3.5 w-3.5 shrink-0 ${
                  isActive ? "text-emerald-400" : "text-slate-500"
                }`}
              />
              <span>{tab.label}</span>
              {tab.badge > 0 && (
                <span
                  className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold ${
                    isActive && tab.id === "users"
                      ? "bg-white/20 text-white"
                      : tab.badgeStyle
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB: System Health */}
      {activeTab === "health" && (
        <section className="surface-card rounded-2xl p-5">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-slate-700" />
            <h2 className="text-sm font-bold text-slate-900">
              Live Platform &amp; Integration Health
            </h2>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {health.map((item) => (
              <div
                key={item.name}
                className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
              >
                {item.status === "ready" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900">
                    {item.name}
                  </div>
                  <div className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                    {item.detail}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB: Support Inbox */}
      {activeTab === "inbox" && (
        <AdminInboxPanel initialThreads={initialThreads} />
      )}

      {/* TAB: Payments & Manual Activation */}
      {activeTab === "payments" && (
        <AdminPaymentsPanel
          initialRequests={initialPaymentRequests}
          initialConfig={initialPaymentConfig}
        />
      )}

      {/* TAB: User Directory & Plan Control */}
      {activeTab === "users" && (
      <section className="surface-card overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-slate-700" />
            <h2 className="text-sm font-bold text-slate-900">
              Registered Users ({filteredUsers.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or email..."
                className="rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-slate-900"
              />
            </div>

            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "pro", label: "Pro" },
                  { id: "trial", label: "Trials" },
                  { id: "free", label: "Free" },
                  { id: "super_admin", label: "Admin" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-md px-2.5 py-1 transition ${
                    filter === tab.id
                      ? "bg-[#0F172A] text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">User</th>
                <th className="px-4 py-3">Plan &amp; Status</th>
                <th className="px-4 py-3">Usage</th>
                <th className="px-4 py-3">Joined / Active</th>
                <th className="px-5 py-3 text-right">Manual Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredUsers.map((u) => {
                const isSelf = u.id === currentAdminId;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-slate-900">
                        {u.fullName || "Unnamed User"}
                        {isSelf && (
                          <span className="ml-1.5 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                            You
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                        <Mail className="h-3 w-3 shrink-0" />
                        <span>{u.email}</span>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex flex-col items-start gap-1">
                        {renderPlanBadge(u)}
                        {u.googleDriveConnected && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-sky-700">
                            <FileText className="h-3 w-3 shrink-0" />
                            Drive linked
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 tabular-mono text-[11px] text-slate-700">
                      {u.clientCount} client{u.clientCount === 1 ? "" : "s"} ·{" "}
                      {u.shiftCount} shift{u.shiftCount === 1 ? "" : "s"} ·{" "}
                      {u.invoiceCount} inv
                    </td>

                    <td className="px-4 py-3.5 text-[11px] text-slate-500">
                      <div>
                        Joined{" "}
                        {new Date(u.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </div>
                      {u.lastSignInAt && (
                        <div className="text-[10px] text-slate-400">
                          Last login{" "}
                          {new Date(u.lastSignInAt).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })}
                        </div>
                      )}
                    </td>

                    <td className="px-5 py-3.5">
                      {isSelf ? (
                        <div className="text-right text-[11px] font-semibold text-slate-400">
                          Protected Founder Account
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-1.5">
                          <select
                            aria-label={`Select plan action for ${u.email}`}
                            value={selectedActionByUser[u.id] || "trial_12"}
                            onChange={(e) =>
                              setSelectedActionByUser((prev) => ({
                                ...prev,
                                [u.id]: e.target.value as PlanActionOption,
                              }))
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 outline-none"
                          >
                            <option value="trial_7">Grant 7-Day Pro Trial</option>
                            <option value="trial_12">
                              Grant 12-Day Pro Trial
                            </option>
                            <option value="trial_30">
                              Grant 30-Day Pro Trial
                            </option>
                            <option value="permanent">
                              Grant Permanent Pro
                            </option>
                            <option value="super_admin">
                              Promote to Super Admin
                            </option>
                            <option value="free">Downgrade to Free</option>
                          </select>

                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleApplyPlan(u.id)}
                            className="rounded-lg bg-[#0F172A] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
                          >
                            Apply
                          </button>

                          {confirmDeleteId === u.id ? (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleDeleteUser(u.id)}
                              className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                            >
                              Confirm Delete
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(u.id)}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                              title="Delete spam/test user"
                              aria-label="Delete user"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredUsers.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-10 text-center text-xs text-slate-500"
                  >
                    No users match your current search or filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      )}
    </div>
  );
}
