"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import {
  Check,
  CreditCard,
  ExternalLink,
  Inbox,
  QrCode,
  Send,
  Upload,
  X,
} from "lucide-react";
import {
  adminGetInbox,
  adminMarkThreadRead,
  adminReplyToUser,
} from "@/actions/support";
import {
  adminGetPayments,
  adminReviewPayment,
  adminSavePaymentSettings,
} from "@/actions/payments";
import type {
  AdminPaymentRow,
  AdminThread,
  PaymentConfig,
} from "@/types/support";

interface Banner {
  type: "success" | "error";
  text: string;
}

function BannerView({ banner }: { banner: Banner | null }) {
  if (!banner) return null;
  return (
    <div
      className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
        banner.type === "success"
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-red-200 bg-red-50 text-red-700"
      }`}
    >
      {banner.text}
    </div>
  );
}

/* ----------------------------- INBOX ----------------------------- */

export function AdminInboxPanel({
  initialThreads,
}: {
  initialThreads: AdminThread[];
}) {
  const [threads, setThreads] = useState<AdminThread[]>(initialThreads);
  const [activeId, setActiveId] = useState<string | null>(
    initialThreads[0]?.userId ?? null
  );
  const [reply, setReply] = useState("");
  const [banner, setBanner] = useState<Banner | null>(null);
  const [isPending, startTransition] = useTransition();
  const bottomRef = useRef<HTMLDivElement>(null);

  const reload = useCallback(async () => {
    const res = await adminGetInbox();
    if (res.success && res.data) setThreads(res.data.threads);
  }, []);

  useEffect(() => {
    const interval = setInterval(reload, 20_000);
    return () => clearInterval(interval);
  }, [reload]);

  const active = threads.find((t) => t.userId === activeId) ?? null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [active?.messages.length, activeId]);

  function openThread(userId: string) {
    setActiveId(userId);
    setBanner(null);
    startTransition(async () => {
      await adminMarkThreadRead(userId);
      await reload();
    });
  }

  function handleReply(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !reply.trim()) return;
    setBanner(null);
    startTransition(async () => {
      const res = await adminReplyToUser({ userId: active.userId, body: reply });
      if (!res.success) {
        setBanner({ type: "error", text: res.error ?? "Could not send reply." });
        return;
      }
      setReply("");
      setBanner({ type: "success", text: "Reply sent. The user sees it in their chat and by email." });
      await reload();
    });
  }

  const unreadTotal = threads.reduce((s, t) => s + t.unread, 0);

  return (
    <section id="inbox" className="surface-card scroll-mt-6 overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <div className="flex items-center gap-2">
          <Inbox className="h-4 w-4 text-slate-700" />
          <h2 className="text-sm font-bold text-slate-900">
            Support &amp; Feedback Inbox
          </h2>
          {unreadTotal > 0 && (
            <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[11px] font-bold text-slate-950">
              {unreadTotal} new
            </span>
          )}
        </div>
        <span className="text-[11px] text-slate-500">Updates every 20s</span>
      </div>

      {threads.length === 0 ? (
        <div className="px-5 py-10 text-center text-xs text-slate-500">
          No messages yet. User questions, suggestions, and payment notes will
          appear here.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="max-h-96 overflow-y-auto border-b border-slate-200 md:col-span-4 md:border-b-0 md:border-r">
            {threads.map((t) => (
              <button
                key={t.userId}
                type="button"
                onClick={() => openThread(t.userId)}
                className={`block w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                  t.userId === activeId ? "bg-slate-50" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-bold text-slate-900">
                    {t.fullName || t.email}
                  </span>
                  {t.unread > 0 && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-[10px] font-bold text-slate-950">
                      {t.unread}
                    </span>
                  )}
                </div>
                <div className="truncate text-[11px] text-slate-500">{t.email}</div>
                <div className="mt-1 truncate text-[11px] text-slate-600">
                  <span className="mr-1 rounded bg-slate-100 px-1 py-0.5 text-[9px] font-bold uppercase text-slate-600">
                    {t.lastCategory}
                  </span>
                  {t.lastMessage}
                </div>
              </button>
            ))}
          </div>

          <div className="flex min-h-72 flex-col md:col-span-8">
            {active ? (
              <>
                <div className="border-b border-slate-200 px-4 py-2.5 text-xs">
                  <span className="font-bold text-slate-900">
                    {active.fullName || active.email}
                  </span>
                  <span className="ml-2 text-slate-500">{active.email}</span>
                </div>
                <div className="max-h-72 flex-1 space-y-2 overflow-y-auto bg-[#F3F5F8] px-4 py-3">
                  {active.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex ${m.sender_role === "admin" ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                          m.sender_role === "admin"
                            ? "rounded-br-sm bg-[#0F172A] text-white"
                            : "rounded-bl-sm border border-slate-200 bg-white text-slate-800"
                        }`}
                      >
                        <div className="mb-0.5 text-[10px] font-bold uppercase tracking-wider opacity-70">
                          {m.sender_role === "admin" ? "You" : m.category}
                        </div>
                        {m.body}
                        <div className="mt-1 text-[10px] opacity-60">
                          {new Date(m.created_at).toLocaleString("en-US", {
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </div>
                      </div>
                    </div>
                  ))}
                  <div ref={bottomRef} />
                </div>
                <form onSubmit={handleReply} className="space-y-2 border-t border-slate-200 p-3">
                  <BannerView banner={banner} />
                  <div className="flex items-end gap-2">
                    <textarea
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                      rows={2}
                      placeholder="Write a reply. It is sent to the user instantly."
                      className="flex-1 resize-none rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-slate-900"
                    />
                    <button
                      type="submit"
                      disabled={isPending || !reply.trim()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-40"
                    >
                      <Send className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      Reply
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center text-xs text-slate-500">
                Select a conversation.
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

/* ----------------------------- PAYMENTS ----------------------------- */

export function AdminPaymentsPanel({
  initialRequests,
  initialConfig,
}: {
  initialRequests: AdminPaymentRow[];
  initialConfig: PaymentConfig;
}) {
  const [requests, setRequests] = useState(initialRequests);
  const [config, setConfig] = useState(initialConfig);
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<Banner | null>(null);
  const [isPending, startTransition] = useTransition();

  const reload = useCallback(async () => {
    const res = await adminGetPayments();
    if (res.success && res.data) setRequests(res.data.requests);
  }, []);

  useEffect(() => {
    const interval = setInterval(reload, 30_000);
    return () => clearInterval(interval);
  }, [reload]);

  function handleQrUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      setBanner({ type: "error", text: "Upload a PNG, JPG, or WebP image." });
      return;
    }
    if (file.size > 300_000) {
      setBanner({ type: "error", text: "QR image must be under 300 KB." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setConfig((c) => ({ ...c, qrUrl: String(reader.result) }));
      setBanner({ type: "success", text: "QR loaded. Click Save payment settings to publish it." });
    };
    reader.readAsDataURL(file);
  }

  function handleSave() {
    setBanner(null);
    startTransition(async () => {
      const res = await adminSavePaymentSettings(config);
      setBanner(
        res.success
          ? { type: "success", text: "Payment settings saved. Users see the update immediately." }
          : { type: "error", text: res.error ?? "Could not save settings." }
      );
    });
  }

  function handleReview(id: string, decision: "approved" | "rejected") {
    setBanner(null);
    startTransition(async () => {
      const res = await adminReviewPayment({ id, decision, note: noteById[id] });
      setBanner(
        res.success
          ? { type: "success", text: res.data?.message ?? "Done." }
          : { type: "error", text: res.error ?? "Review failed." }
      );
      await reload();
    });
  }

  const pending = requests.filter((r) => r.status === "pending");

  return (
    <section id="payments" className="surface-card scroll-mt-6 rounded-2xl">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <div className="flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-slate-700" />
          <h2 className="text-sm font-bold text-slate-900">
            Payments &amp; Manual Activation
          </h2>
          {pending.length > 0 && (
            <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-slate-950">
              {pending.length} pending
            </span>
          )}
        </div>
      </div>

      <div className="space-y-5 p-5">
        <BannerView banner={banner} />

        {/* Settings */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="text-xs font-bold text-slate-900">
            Temporary payment page shown to users
          </div>

          <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={config.polarLive}
              onChange={(e) => setConfig({ ...config, polarLive: e.target.checked })}
              className="mt-0.5 h-4 w-4 accent-emerald-600"
            />
            <span>
              <span className="font-semibold">Polar card checkout is live.</span>{" "}
              Turn this ON after Polar approves your account. While OFF, users
              see the maintenance notice and manual payment steps instead.
            </span>
          </label>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600">
                Notice shown on the payment portal
              </label>
              <textarea
                rows={3}
                value={config.maintenanceNote}
                onChange={(e) => setConfig({ ...config, maintenanceNote: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-slate-900"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600">
                Payment instructions (GCash, bank, Wise, PayPal, etc.)
              </label>
              <textarea
                rows={4}
                value={config.instructions}
                onChange={(e) => setConfig({ ...config, instructions: e.target.value })}
                placeholder={"GCash: 09XX XXX XXXX (Your Name)\nWise: you@email.com\nAmount: USD 9 monthly / USD 79 yearly"}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Payment link (optional)
              </label>
              <input
                type="url"
                value={config.paymentLink}
                onChange={(e) => setConfig({ ...config, paymentLink: e.target.value })}
                placeholder="https://paypal.me/yourname"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                QR code image (optional)
              </label>
              <div className="mt-1 flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                  <Upload className="h-3.5 w-3.5 shrink-0" />
                  Upload QR
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleQrUpload}
                    className="hidden"
                  />
                </label>
                {config.qrUrl ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={config.qrUrl}
                      alt="Payment QR preview"
                      className="h-12 w-12 rounded border border-slate-200 object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => setConfig({ ...config, qrUrl: "" })}
                      className="text-[11px] font-semibold text-slate-500 hover:text-red-600"
                    >
                      Remove
                    </button>
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                    <QrCode className="h-3.5 w-3.5 shrink-0" />
                    None
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="button"
              disabled={isPending}
              onClick={handleSave}
              className="rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
            >
              Save payment settings
            </button>
          </div>
        </div>

        {/* Requests */}
        <div>
          <div className="text-xs font-bold text-slate-900">
            Payment requests ({requests.length})
          </div>
          {requests.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">
              No payment requests yet.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {requests.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900">
                        {r.fullName || r.email}
                        <span className="ml-2 font-normal text-slate-500">{r.email}</span>
                      </div>
                      <div className="mt-0.5 text-slate-600">
                        {r.plan === "yearly" ? "Yearly" : "Monthly"} · USD{" "}
                        {Number(r.amount).toFixed(2)} via {r.method}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-700">
                        Ref: {r.reference}
                      </div>
                      {r.proof_url && (
                        <a
                          href={r.proof_url}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-0.5 inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline"
                        >
                          View proof
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      )}
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        Agreed to terms{" "}
                        {new Date(r.agreed_terms_at).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </div>
                    </div>

                    {r.status === "pending" ? (
                      <div className="flex w-full flex-col gap-1.5 sm:w-64">
                        <input
                          type="text"
                          value={noteById[r.id] ?? ""}
                          onChange={(e) =>
                            setNoteById((prev) => ({ ...prev, [r.id]: e.target.value }))
                          }
                          placeholder="Optional note to user"
                          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs outline-none focus:border-slate-900"
                        />
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleReview(r.id, "approved")}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5 shrink-0" />
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleReview(r.id, "rejected")}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                          >
                            <X className="h-3.5 w-3.5 shrink-0" />
                            Reject
                          </button>
                        </div>
                      </div>
                    ) : (
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${
                          r.status === "approved"
                            ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
                            : "bg-slate-100 text-slate-600 ring-slate-200"
                        }`}
                      >
                        {r.status === "approved" ? "Approved" : "Rejected"}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
