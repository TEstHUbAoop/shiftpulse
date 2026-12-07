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
      : []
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
        message: "Shift timer started and persisted.",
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
      setTasks([]);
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
        message: "Clipboard access was blocked by the browser.",
      });
    }
  }

  function buildSlackSummary(res: EndShiftDispatchResult): string {
    const done = res.completedTasks.filter((t) => t.done);
    const lines = [
      `*Shift Standup — ${res.companyName || res.clientName}*`,
      `• Duration: \`${formatDurationMinutes(res.durationMinutes)}\` (${formatCurrency(res.billableAmount, res.billingCurrency)})`,
      `*Deliverables:*`,
      ...(done.length > 0
        ? done.map((t) => `  • ${t.label}`)
        : ["  • Completed scheduled shift deliverables"]),
    ];
    if (res.handoffNote.trim()) {
      lines.push(`*Handoff:* ${res.handoffNote.trim()}`);
    }
    lines.push(`*Report:* ${res.publicStandupUrl}`);
    if (res.driveFileUrl) {
      lines.push(`*Google Doc:* ${res.driveFileUrl}`);
    }
    return lines.join("\n");
  }

  const willAutoDrive =
    isPro && googleDriveConnected && Boolean(selectedClient?.auto_drive_share);

  return (
    <>
      <section className="surface-card overflow-hidden rounded-xl">
        {/* Top Session Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAECF0] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span
              className={`h-2 w-2 rounded-full ${
                activeShift ? "animate-pulse bg-[#12B76A]" : "bg-[#D0D5DD]"
              }`}
            />
            <h2 className="text-sm font-semibold text-[#101828]">
              {activeShift ? "Shift in progress" : "Shift timer"}
            </h2>
          </div>

          {selectedClient && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#475467]">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#EAECF0] bg-[#FAFAFB] px-2.5 py-1">
                <Mail className="h-3 w-3 text-[#667085]" />
                {selectedClient.auto_email_standup
                  ? `Emails ${selectedClient.contact_email}`
                  : "Auto-email off"}
              </span>
              {willAutoDrive && (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#D1E9FF] bg-[#EFF8FF] px-2.5 py-1 font-medium text-[#175CD3]">
                  <FileText className="h-3 w-3" />
                  Google Doc share on
                </span>
              )}
            </div>
          )}
        </div>

        <div className="p-6">
          {feedback && (
            <div
              className={`mb-5 rounded-lg border px-4 py-2.5 text-xs font-medium ${
                feedback.type === "error"
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-[#ABEFC6] bg-[#ECFDF3] text-[#067647]"
              }`}
            >
              {feedback.message}
            </div>
          )}

          {/* Clock + Primary Control Strip */}
          <div className="flex flex-col justify-between gap-6 rounded-xl border border-[#EAECF0] bg-[#FAFAFB] p-5 sm:flex-row sm:items-center">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  id="shift-client-select"
                  aria-label="Client account"
                  value={activeShift?.client_id || selectedClientId}
                  disabled={Boolean(activeShift) || clients.length === 0}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                  className="rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-semibold text-[#101828] shadow-[0_1px_2px_rgba(16,24,40,0.04)] outline-none focus:border-[#101828] disabled:bg-[#F2F4F7] disabled:text-[#667085]"
                >
                  {clients.length === 0 ? (
                    <option value="">No clients configured</option>
                  ) : (
                    clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.company_name
                          ? `${c.company_name} · ${c.client_name}`
                          : c.client_name}{" "}
                        ({formatCurrency(Number(c.hourly_rate), c.billing_currency)}
                        /hr)
                      </option>
                    ))
                  )}
                </select>

                {selectedClient && activeShift && (
                  <span className="tabular-mono text-xs font-semibold text-[#067647]">
                    {formatCurrency(
                      liveBillable,
                      selectedClient.billing_currency
                    )}{" "}
                    accrued
                  </span>
                )}
              </div>

              <div className="tabular-mono text-4xl font-semibold tracking-tight text-[#101828] sm:text-5xl">
                {formatElapsedClock(elapsedSeconds)}
              </div>

              <div className="text-xs text-[#667085]">
                {activeShift
                  ? `Started ${new Date(activeShift.started_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · Safe to close or refresh tab`
                  : "Session timestamps are saved server-side when you clock in."}
              </div>
            </div>

            <div className="shrink-0">
              {!activeShift ? (
                <button
                  type="button"
                  onClick={handleStartShift}
                  disabled={isPending || clients.length === 0}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#101828] px-5 py-3 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(16,24,40,0.12)] transition hover:bg-[#1D2939] disabled:opacity-40 sm:w-auto"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {isPending ? "Starting..." : "Clock in"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleEndShift}
                  disabled={isPending}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#067647] px-5 py-3 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(16,24,40,0.12)] transition hover:bg-[#05603A] disabled:opacity-40 sm:w-auto"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  {isPending ? "Sending standup..." : "End shift & send standup"}
                </button>
              )}
            </div>
          </div>

          {/* Deliverables & Handoff Grid */}
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#344054]">
                  Completed deliverables
                </h3>
                <span className="tabular-mono text-[11px] text-[#667085]">
                  {tasks.filter((t) => t.done).length} checked
                </span>
              </div>

              <form onSubmit={handleAddTask} className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  value={newTaskLabel}
                  onChange={(e) => setNewTaskLabel(e.target.value)}
                  placeholder="Add a deliverable and press Enter..."
                  className="flex-1 rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-sm text-[#101828] placeholder:text-[#98A2B3] outline-none focus:border-[#101828]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#344054] transition hover:bg-[#F9FAFB]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </form>

              {tasks.length === 0 ? (
                <div className="mt-3 rounded-lg border border-dashed border-[#D0D5DD] px-4 py-5 text-center text-xs text-[#667085]">
                  Log tasks as you finish them so your client gets a crisp
                  summary on clock-out.
                </div>
              ) : (
                <ul className="mt-3 space-y-1.5">
                  {tasks.map((task) => (
                    <li
                      key={task.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#EAECF0] bg-white px-3 py-2"
                    >
                      <label className="flex flex-1 cursor-pointer items-center gap-2.5 text-sm text-[#101828]">
                        <input
                          type="checkbox"
                          checked={task.done}
                          onChange={() => toggleTask(task.id)}
                          className="h-4 w-4 rounded border-[#D0D5DD] accent-[#101828]"
                        />
                        <span
                          className={
                            task.done ? "text-[#101828]" : "text-[#667085]"
                          }
                        >
                          {task.label}
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => removeTask(task.id)}
                        className="rounded p-1 text-[#98A2B3] transition hover:bg-[#F9FAFB] hover:text-red-600"
                        aria-label="Remove deliverable"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <label
                htmlFor="handoff-note"
                className="block text-xs font-semibold text-[#344054]"
              >
                Handoff note &amp; next-shift priorities
              </label>
              <textarea
                id="handoff-note"
                rows={5}
                value={handoffNote}
                onChange={(e) => setHandoffNote(e.target.value)}
                placeholder="Note anything waiting on client review, links to PRs/docs, or priorities for tomorrow..."
                className="mt-2.5 w-full rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2.5 text-sm text-[#101828] placeholder:text-[#98A2B3] outline-none focus:border-[#101828]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Dispatch Confirmation Modal */}
      {dispatchResult && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dispatch-modal-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-[#EAECF0] bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#EAECF0] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-5 w-5 text-[#067647]" />
                <div>
                  <h3
                    id="dispatch-modal-title"
                    className="text-sm font-bold text-[#101828]"
                  >
                    Shift recorded &amp; standup dispatched
                  </h3>
                  <p className="text-xs text-[#667085]">
                    {dispatchResult.companyName || dispatchResult.clientName} ·{" "}
                    <span className="tabular-mono font-semibold text-[#101828]">
                      {formatDurationMinutes(dispatchResult.durationMinutes)}
                    </span>{" "}
                    ·{" "}
                    <span className="tabular-mono font-semibold text-[#067647]">
                      {formatCurrency(
                        dispatchResult.billableAmount,
                        dispatchResult.billingCurrency
                      )}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDispatchResult(null)}
                className="rounded-md p-1 text-[#667085] hover:bg-[#F2F4F7]"
                aria-label="Close confirmation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 px-6 py-5">
              <div className="rounded-lg border border-[#EAECF0] bg-[#FAFAFB] p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-semibold text-[#101828]">
                    <Send className="h-3.5 w-3.5 text-[#067647]" />
                    Client email delivery
                  </span>
                  {dispatchResult.emailDeliveryStatus === "sent" ? (
                    <span className="font-semibold text-[#067647]">
                      Sent to {dispatchResult.bossEmail}
                    </span>
                  ) : dispatchResult.emailDeliveryStatus === "skipped" ? (
                    <span className="text-[#667085]">Skipped</span>
                  ) : (
                    <span className="font-semibold text-[#B54708]">
                      Delivery failed
                    </span>
                  )}
                </div>
                {dispatchResult.emailError && (
                  <p className="mt-1.5 text-[#667085]">
                    {dispatchResult.emailError}
                  </p>
                )}
              </div>

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                  Public verification link
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={dispatchResult.publicStandupUrl}
                    className="tabular-mono flex-1 rounded-lg border border-[#EAECF0] bg-[#FAFAFB] px-3 py-2 text-xs text-[#101828]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      copyToClipboard(dispatchResult.publicStandupUrl, "url")
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#344054] hover:bg-[#F9FAFB]"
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
                    className="inline-flex items-center justify-center rounded-lg border border-[#D0D5DD] bg-white p-2 text-[#475467] hover:bg-[#F9FAFB]"
                    aria-label="Open standup link"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>

              {dispatchResult.driveFileUrl && (
                <div className="flex items-center justify-between rounded-lg border border-[#D1E9FF] bg-[#EFF8FF] px-3.5 py-2.5 text-xs text-[#175CD3]">
                  <span className="font-medium">
                    Google Doc shared with {dispatchResult.bossEmail}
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

              <div className="flex items-center justify-between gap-3 border-t border-[#EAECF0] pt-4">
                <button
                  type="button"
                  onClick={() =>
                    copyToClipboard(buildSlackSummary(dispatchResult), "slack")
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-semibold text-[#344054] hover:bg-[#F9FAFB]"
                >
                  {copiedKey === "slack" ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#067647]" />
                      Copied Slack summary
                    </>
                  ) : (
                    <>
                      <ClipboardCopy className="h-3.5 w-3.5" />
                      Copy for Slack
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setDispatchResult(null)}
                  className="rounded-lg bg-[#101828] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D2939]"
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
