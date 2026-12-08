"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Bell, MessageCircle, Send, X } from "lucide-react";
import {
  adminGetUnreadCount,
  getMySupportThread,
  sendSupportMessage,
} from "@/actions/support";
import type { SupportCategory, SupportMessage } from "@/types/support";

const CATEGORIES: { id: SupportCategory; label: string }[] = [
  { id: "question", label: "Question" },
  { id: "feedback", label: "Suggestion" },
  { id: "payment", label: "Payment help" },
  { id: "bug", label: "Report a problem" },
];

interface SupportChatWidgetProps {
  isSuperAdmin: boolean;
}

export function SupportChatWidget({ isSuperAdmin }: SupportChatWidgetProps) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [unread, setUnread] = useState(0);
  const [adminUnread, setAdminUnread] = useState(0);
  const [category, setCategory] = useState<SupportCategory>("question");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const bottomRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(
    async (markRead: boolean) => {
      if (isSuperAdmin) {
        setAdminUnread(await adminGetUnreadCount());
        return;
      }
      const res = await getMySupportThread(markRead);
      if (res.success && res.data) {
        setMessages(res.data.messages);
        setUnread(res.data.unread);
      }
    },
    [isSuperAdmin]
  );

  // Poll for new replies (users) or new user messages (founder)
  useEffect(() => {
    refresh(open);
    const interval = setInterval(() => refresh(open), 20_000);
    return () => clearInterval(interval);
  }, [open, refresh]);

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [open, messages.length]);

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const body = draft.trim();
    if (!body) return;

    startTransition(async () => {
      const res = await sendSupportMessage({ body, category });
      if (!res.success || !res.data) {
        setError(res.error ?? "Could not send your message.");
        return;
      }
      setDraft("");
      setMessages((prev) => [...prev, res.data as SupportMessage]);
    });
  }

  // Founder: a compact notification pill that deep-links to the inbox
  if (isSuperAdmin) {
    return (
      <Link
        href="/dashboard/admin#inbox"
        className="no-print fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-[#0F172A] px-4 py-2.5 text-xs font-semibold text-white shadow-xl transition hover:bg-slate-800"
        aria-label="Open support inbox"
      >
        <Bell className="h-4 w-4 shrink-0 text-amber-300" />
        {adminUnread > 0 ? (
          <>
            <span>
              {adminUnread} new message{adminUnread === 1 ? "" : "s"}
            </span>
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-[11px] font-bold text-slate-950">
              {adminUnread}
            </span>
          </>
        ) : (
          <span>Inbox</span>
        )}
      </Link>
    );
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="no-print fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#0F172A] px-4 py-3 text-xs font-semibold text-white shadow-xl transition hover:bg-slate-800"
          aria-label="Message the ShiftPulse team"
        >
          <MessageCircle className="h-4 w-4 shrink-0 text-emerald-400" />
          Message us
          {unread > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-[11px] font-bold text-slate-950">
              {unread}
            </span>
          )}
        </button>
      )}

      {open && (
        <div
          className="no-print fixed bottom-5 right-5 z-40 flex h-[32rem] max-h-[85vh] w-[22rem] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          role="dialog"
          aria-label="Support chat"
        >
          <div className="executive-hero-bg flex items-start justify-between px-4 py-3.5 text-white">
            <div>
              <div className="text-sm font-bold">Message the ShiftPulse team</div>
              <div className="mt-0.5 text-[11px] text-slate-300">
                Questions, ideas, or payment help. We reply right here.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label="Close chat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto bg-[#F3F5F8] px-3.5 py-3">
            {messages.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white px-3.5 py-4 text-center text-xs leading-relaxed text-slate-500">
                Ask us anything, or tell us what to improve. Your message goes
                straight to the founder.
              </div>
            )}
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.sender_role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                    m.sender_role === "user"
                      ? "rounded-br-sm bg-[#0F172A] text-white"
                      : "rounded-bl-sm border border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  {m.sender_role === "admin" && (
                    <div className="mb-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                      ShiftPulse team
                    </div>
                  )}
                  {m.body}
                  <div
                    className={`mt-1 text-[10px] ${
                      m.sender_role === "user" ? "text-slate-400" : "text-slate-400"
                    }`}
                  >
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

          <form onSubmit={handleSend} className="border-t border-slate-200 bg-white p-3">
            {error && (
              <div className="mb-2 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-medium text-red-700">
                {error}
              </div>
            )}
            <div className="mb-2 flex flex-wrap gap-1">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition ${
                    category === c.id
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div className="flex items-end gap-2">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={2}
                maxLength={4000}
                placeholder="Type your message..."
                className="flex-1 resize-none rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 outline-none focus:border-slate-900"
              />
              <button
                type="submit"
                disabled={isPending || !draft.trim()}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white transition hover:bg-emerald-700 disabled:opacity-40"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
