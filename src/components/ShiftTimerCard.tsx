"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import {
  Check,
  CheckCircle2,
  ClipboardCopy,
  ExternalLink,
  FileText,
  Mail,
  Play,
  Plus,
  Send,
  Square,
  Trash2,
  X,
} from "lucide-react";
import {
  endShiftAndDispatchStandup,
  startShift,
  type EndShiftDispatchResult,
} from "@/actions/shifts";
import { formatCurrency, formatDurationMinutes, formatElapsedClock } from "@/lib/fx";
import type { Client, CompletedTask, ShiftWithClient } from "@/types/database";

interface ShiftTimerCardProps {
  clients: Client[];
  activeShift: ShiftWithClient | null;
  isPro: boolean;
  googleDriveConnected: boolean;
}

export function ShiftTimerCard({
  clients,
  activeShift: initialActiveShift,
  isPro,
  googleDriveConnected,
}: ShiftTimerCardProps) {
  const [activeShift, setActiveShift] = useState<ShiftWithClient | null>(
    initialActiveShift
  );
  const [selectedClientId, setSelectedClientId] = useState<string>(
    initialActiveShift?.client_id || clients[0]?.id || ""
  );
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [tasks, setTasks] = useState<CompletedTask[]>(
    initialActiveShift?.completed_tasks?.length
      ? initialActiveShift.completed_tasks
      : [
          {
            id: "task-1",
            label: "Cleared priority inbox & client Slack threads",
            done: true,
          },
        ]
  );
  const [newTaskLabel, setNewTaskLabel] = useState("");
  const [handoffNote, setHandoffNote] = useState(
    initialActiveShift?.handoff_note || ""
  );
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);
  const [dispatchResult, setDispatchResult] =
    useState<EndShiftDispatchResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<"url" | "slack" | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setActiveShift(initialActiveShift);
  }, [initialActiveShift]);

  useEffect(() => {
    if (!activeShift) {
      setElapsedSeconds(0);
      return;
    }

    const startedMs = new Date(activeShift.started_at).getTime();
    const updateElapsed = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startedMs) / 1000)));
    };
    updateElapsed();
    const interval = setInterval(updateElapsed, 1000);
    return () => clearInterval(interval);
  }, [activeShift]);

  const selectedClient = useMemo(() => {
    const id = activeShift?.client_id || selectedClientId;
    return clients.find((c) => c.id === id) ?? null;
  }, [activeShift, selectedClientId, clients]);

  const liveBillable = useMemo(() => {
    if (!selectedClient || !activeShift) return 0;
    return (elapsedSeconds / 3600) * Number(selectedClient.hourly_rate);
  }, [selectedClient, activeShift, elapsedSeconds]);

  function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newTaskLabel.trim();
    if (!trimmed) return;
    setTasks((prev) => [
      ...prev,
      { id: `task-${Date.now()}`, label: trimmed, done: true },
    ]);
    setNewTaskLabel("");
  }

  function toggleTask(id: string) {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    );
  }

  function removeTask(id: string) {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }

  function handleStartShift() {
    setFeedback(null);
    if (!selectedClientId) {
      setFeedback({
        type: "error",
        message: "Add and select a client before starting a shift.",
      });
      return;
    }

    startTransition(async () => {
      const res = await startShift({ clientId: selectedClientId });
      if (!res.success || !res.data) {
        setFeedback({
          type: "error",
          message: res.error ?? "Unable to start shift.",
        });
        return;
      }

      const clientObj = clients.find((c) => c.id === selectedClientId) ?? null;
      setActiveShift({
        id: res.data.shiftId,
        user_id: "",
        client_id: selectedClientId,
        started_at: res.data.startedAt,
        ended_at: null,
        duration_minutes: 0,
        completed_tasks: tasks,
        handoff_note: null,
        public_standup_token: "",
        email_delivery_status: "pending",
        drive_file_url: null,
        is_invoiced: false,
        created_at: res.data.startedAt,
        clients: clientObj,
      });
      setFeedback({
        type: "success",
        message: "Shift timer started and persisted to your ledger.",
      });
    });
  }

  function handleEndShift() {
    if (!activeShift) return;
    setFeedback(null);

    startTransition(async () => {
      const res = await endShiftAndDispatchStandup({
        shiftId: activeShift.id,
        completedTasks: tasks,
        handoffNote,
      });

      if (!res.success || !res.data) {
        setFeedback({
          type: "error",
          message: res.error ?? "Failed to end shift and dispatch report.",
        });
        return;
      }

      setDispatchResult(res.data);
      setActiveShift(null);
      setHandoffNote("");
    });
  }

  async function copyToClipboard(text: string, key: "url" | "slack") {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setFeedback({
        type: "error",
        message: "Clipboard permission blocked by browser.",
      });
    }
  }

  function buildSlackSummary(res: EndShiftDispatchResult): string {
    const done = res.completedTasks.filter((t) => t.done);
    const lines = [
      `*ShiftPulse Standup — ${res.companyName || res.clientName}*`,
      `• Duration: \`${formatDurationMinutes(res.durationMinutes)}\` (${formatCurrency(res.billableAmount, res.billingCurrency)})`,
      `*Completed Deliverables:*`,
      ...(done.length > 0
        ? done.map((t) => `  ✓ ${t.label}`)
        : ["  ✓ Completed scheduled shift deliverables"]),
    ];
    if (res.handoffNote.trim()) {
      lines.push(`*Handoff / Blockers:* ${res.handoffNote.trim()}`);
    }
    lines.push(`*Verified Report:* ${res.publicStandupUrl}`);
    if (res.driveFileUrl) {
      lines.push(`*Google Doc:* ${res.driveFileUrl}`);
    }
    return lines.join("\n");
  }

  const willAutoDrive =
    isPro && googleDriveConnected && Boolean(selectedClient?.auto_drive_share);

  return (
    <>
      <section className="rounded-lg border border-[#E4E7EC] bg-white">
        {/* Card Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                activeShift ? "animate-pulse bg-[#067647]" : "bg-[#D0D5DD]"
              }`}
            />
            <h2 className="text-base font-bold text-[#101828]">
              {activeShift ? "Active Shift Session" : "Start Verified Shift"}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-md border border-[#E4E7EC] bg-[#F8F9FA] px-2.5 py-1 text-xs font-medium text-[#475467]">
              Zero Spyware · Async Proof-of-Work
            </span>
          </div>
        </div>

        <div className="p-6">
          {feedback && (
            <div
              className={`mb-5 rounded-md border px-4 py-2.5 text-sm ${
                feedback.type === "error"
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-[#ABEFC6] bg-[#ECFDF3] text-[#067647]"
              }`}
            >
              {feedback.message}
            </div>
          )}

          {/* Top Row: Client Selector + Live Monospace Timer */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <label
                htmlFor="shift-client-select"
                className="block text-xs font-semibold uppercase tracking-wider text-[#475467]"
              >
                Client Account
              </label>
              <select
                id="shift-client-select"
                value={activeShift?.client_id || selectedClientId}
                disabled={Boolean(activeShift) || clients.length === 0}
                onChange={(e) => setSelectedClientId(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-[#E4E7EC] bg-white px-3 py-2.5 text-sm font-medium text-[#101828] outline-none focus:border-[#101828] disabled:bg-[#F8F9FA] disabled:text-[#475467]"
              >
                {clients.length === 0 ? (
                  <option value="">No active clients — add one first</option>
                ) : (
                  clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.company_name
                        ? `${c.company_name} (${c.client_name})`
                        : c.client_name}{" "}
                      · {formatCurrency(Number(c.hourly_rate), c.billing_currency)}
                      /hr
                    </option>
                  ))
                )}
              </select>

              {/* Automated Delivery Badges */}
              {selectedClient && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedClient.auto_email_standup ? (
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-[#ABEFC6] bg-[#ECFDF3] px-2.5 py-1 text-xs font-medium text-[#067647]">
                      <Mail className="h-3.5 w-3.5" />
                      Auto-Email to {selectedClient.contact_email}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-[#F8F9FA] px-2.5 py-1 text-xs font-medium text-[#475467]">
                      <Mail className="h-3.5 w-3.5" />
                      Auto-Email Off
                    </span>
                  )}

                  {willAutoDrive && (
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-[#B2DDFF] bg-[#EFF8FF] px-2.5 py-1 text-xs font-medium text-[#175CD3]">
                      <FileText className="h-3.5 w-3.5" />
                      Auto-Share Google Doc
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Timer Display */}
            <div className="flex flex-col justify-between rounded-md border border-[#E4E7EC] bg-[#F8F9FA] p-5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#475467]">
                    Elapsed Shift Time
                  </div>
                  <div className="mt-1 tabular-mono text-4xl font-bold tracking-tight text-[#101828]">
                    {formatElapsedClock(elapsedSeconds)}
                  </div>
                </div>

                {selectedClient && (
                  <div className="text-right">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#475467]">
                      Accrued Billable
                    </div>
                    <div className="mt-1 tabular-mono text-2xl font-bold text-[#067647]">
                      {formatCurrency(
                        liveBillable,
                        selectedClient.billing_currency
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E7EC] pt-4">
                <span className="text-xs text-[#475467]">
                  {activeShift
                    ? `Started at ${new Date(activeShift.started_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · Persists across browser refresh`
                    : "Timer persists in PostgreSQL once started."}
                </span>

                {!activeShift ? (
                  <button
                    type="button"
                    onClick={handleStartShift}
                    disabled={isPending || clients.length === 0}
                    className="inline-flex items-center gap-2 rounded-md bg-[#067647] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#05603A] disabled:opacity-50"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    {isPending ? "Starting..." : "Start Shift"}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleEndShift}
                    disabled={isPending}
                    className="inline-flex items-center gap-2 rounded-md bg-[#101828] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1D2939] disabled:opacity-50"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    {isPending
                      ? "Dispatching Report..."
                      : "End Shift & Send Report"}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Deliverables Checklist & Handoff Notes */}
          <div className="mt-6 grid grid-cols-1 gap-6 border-t border-[#E4E7EC] pt-6 lg:grid-cols-2">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#475467]">
                  Deliverables Checklist ({tasks.filter((t) => t.done).length}/
                  {tasks.length})
                </h3>
              </div>

              <form onSubmit={handleAddTask} className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  value={newTaskLabel}
                  onChange={(e) => setNewTaskLabel(e.target.value)}
                  placeholder="Add completed deliverable (e.g., Reconciled Shopify orders)"
                  className="flex-1 rounded-md border border-[#E4E7EC] bg-white px-3 py-2 text-sm text-[#101828] placeholder:text-[#98A2B3] outline-none focus:border-[#101828]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-md border border-[#E4E7EC] bg-[#F8F9FA] px-3 py-2 text-xs font-semibold text-[#101828] transition hover:bg-[#E4E7EC]/60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </form>

              <ul className="mt-3 space-y-2">
                {tasks.map((task) => (
                  <li
                    key={task.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-[#E4E7EC] bg-[#F8F9FA]/50 px-3 py-2"
                  >
                    <label className="flex flex-1 cursor-pointer items-center gap-2.5 text-sm text-[#101828]">
                      <input
                        type="checkbox"
                        checked={task.done}
                        onChange={() => toggleTask(task.id)}
                        className="h-4 w-4 rounded border-[#D0D5DD] accent-[#067647]"
                      />
                      <span
                        className={
                          task.done ? "text-[#101828]" : "text-[#475467]"
                        }
                      >
                        {task.label}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => removeTask(task.id)}
                      className="rounded p-1 text-[#98A2B3] transition hover:bg-white hover:text-red-600"
                      aria-label="Remove deliverable"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <label
                htmlFor="handoff-note"
                className="block text-xs font-semibold uppercase tracking-wider text-[#475467]"
              >
                Async Handoff Note &amp; Blockers
              </label>
              <textarea
                id="handoff-note"
                rows={5}
                value={handoffNote}
                onChange={(e) => setHandoffNote(e.target.value)}
                placeholder="Summarize what's ready for your boss when they wake up, any pending approvals, or next-shift priorities..."
                className="mt-2.5 w-full rounded-md border border-[#E4E7EC] bg-white px-3.5 py-2.5 text-sm text-[#101828] placeholder:text-[#98A2B3] outline-none focus:border-[#101828]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Instant Dispatch Confirmation Modal */}
      {dispatchResult && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dispatch-modal-title"
        >
          <div className="w-full max-w-lg rounded-lg border border-[#E4E7EC] bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-[#E4E7EC] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-5 w-5 text-[#067647]" />
                <div>
                  <h3
                    id="dispatch-modal-title"
                    className="text-base font-bold text-[#101828]"
                  >
                    Shift Logged &amp; Standup Dispatched
                  </h3>
                  <p className="text-xs text-[#475467]">
                    {dispatchResult.companyName || dispatchResult.clientName} ·{" "}
                    <span className="tabular-mono font-semibold">
                      {formatDurationMinutes(dispatchResult.durationMinutes)}
                    </span>{" "}
                    (
                    <span className="tabular-mono font-semibold text-[#067647]">
                      {formatCurrency(
                        dispatchResult.billableAmount,
                        dispatchResult.billingCurrency
                      )}
                    </span>
                    )
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDispatchResult(null)}
                className="rounded-md p-1 text-[#475467] hover:bg-[#F8F9FA]"
                aria-label="Close confirmation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 px-6 py-5">
              {/* Email delivery status */}
              <div className="rounded-md border border-[#E4E7EC] bg-[#F8F9FA] p-3.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-medium text-[#101828]">
                    <Send className="h-4 w-4 text-[#067647]" />
                    Boss Email Dispatch
                  </span>
                  {dispatchResult.emailDeliveryStatus === "sent" ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#ABEFC6] bg-[#ECFDF3] px-2.5 py-0.5 text-xs font-semibold text-[#067647]">
                      Sent to {dispatchResult.bossEmail} ✓
                    </span>
                  ) : dispatchResult.emailDeliveryStatus === "skipped" ? (
                    <span className="rounded-full border border-[#E4E7EC] bg-white px-2.5 py-0.5 text-xs font-medium text-[#475467]">
                      Skipped
                    </span>
                  ) : (
                    <span className="rounded-full border border-[#FEDF89] bg-[#FFFAEB] px-2.5 py-0.5 text-xs font-semibold text-[#B54708]">
                      Needs Attention
                    </span>
                  )}
                </div>
                {dispatchResult.emailError && (
                  <p className="mt-1.5 text-xs text-[#475467]">
                    {dispatchResult.emailError}
                  </p>
                )}
              </div>

              {/* Public Standup Link */}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#475467]">
                  Public Proof-of-Work Link (No Login Required)
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={dispatchResult.publicStandupUrl}
                    className="tabular-mono flex-1 rounded-md border border-[#E4E7EC] bg-[#F8F9FA] px-3 py-2 text-xs text-[#101828]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      copyToClipboard(dispatchResult.publicStandupUrl, "url")
                    }
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-3 py-2 text-xs font-semibold text-[#101828] hover:bg-[#F8F9FA]"
                  >
                    {copiedKey === "url" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#067647]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <ClipboardCopy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                  <a
                    href={dispatchResult.publicStandupUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center rounded-md border border-[#E4E7EC] bg-white p-2 text-[#475467] hover:bg-[#F8F9FA] hover:text-[#101828]"
                    aria-label="Open standup link"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>

              {/* Google Drive Link if enabled */}
              {dispatchResult.driveFileUrl && (
                <div className="flex items-center justify-between rounded-md border border-[#B2DDFF] bg-[#EFF8FF] px-3.5 py-2.5 text-xs text-[#175CD3]">
                  <span className="font-medium">
                    Google Doc created &amp; shared with {dispatchResult.bossEmail}
                  </span>
                  <a
                    href={dispatchResult.driveFileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold underline"
                  >
                    Open Doc
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 border-t border-[#E4E7EC] pt-4">
                <button
                  type="button"
                  onClick={() =>
                    copyToClipboard(buildSlackSummary(dispatchResult), "slack")
                  }
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-3.5 py-2 text-xs font-semibold text-[#101828] hover:bg-[#F8F9FA]"
                >
                  {copiedKey === "slack" ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#067647]" />
                      Copied Slack Summary
                    </>
                  ) : (
                    <>
                      <ClipboardCopy className="h-3.5 w-3.5" />
                      Copy Slack Summary
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setDispatchResult(null)}
                  className="rounded-md bg-[#101828] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D2939]"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
