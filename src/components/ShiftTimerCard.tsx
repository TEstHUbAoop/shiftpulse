"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import {
  Activity,
  ArrowLeftRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCopy,
  ExternalLink,
  FileText,
  Layers,
  Link2,
  Loader2,
  Mail,
  Mic,
  MicOff,
  Play,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import {
  endShiftAndDispatchStandup,
  logShiftCheckin,
  recordPresencePing,
  saveActiveShiftDraft,
  startShift,
  switchClientShift,
  type EndShiftDispatchResult,
} from "@/actions/shifts";
import {
  calculateShiftBillable,
  formatCurrency,
  formatDurationMinutes,
  formatElapsedClock,
  formatRateUnit,
} from "@/lib/fx";
import { UpgradeModal } from "@/components/UpgradeModal";
import type {
  Client,
  CompletedTask,
  ShiftCheckin,
  ShiftWithClient,
} from "@/types/database";

interface ShiftTimerCardProps {
  clients: Client[];
  activeShift: ShiftWithClient | null;
  isPro: boolean;
  googleDriveConnected: boolean;
}

const ROLE_WORK_PACKS: Record<string, string[]> = {
  "Executive VA": [
    "Cleared executive inbox & prioritized urgent threads",
    "Updated calendar invites & client follow-ups",
    "Prepared daily operations & meeting brief",
    "Organized shared folders & task tracker",
  ],
  "E-Commerce / Shopify": [
    "Processed & verified Shopify fulfillment orders",
    "Resolved carrier tracking & refund inquiries",
    "Updated product listings & inventory levels",
    "Reconciled daily sales & ad spend sheet",
  ],
  "Customer Support": [
    "Cleared priority Zendesk / Gorgias support queue",
    "Escalated technical tickets with reproduction notes",
    "Followed up on pending VIP customer inquiries",
    "Updated internal FAQ & macro responses",
  ],
  "Tech / Developer": [
    "Implemented feature updates & pushed PR for review",
    "Fixed reported bugs & verified staging build",
    "Reviewed code & updated sprint board tickets",
    "Monitored logs & deployment health",
  ],
  "Bookkeeping / Ops": [
    "Reconciled bank & Stripe payout transactions",
    "Categorized expenses & updated monthly ledger",
    "Prepared vendor invoices & payment schedule",
    "Audited weekly financial summary report",
  ],
};

const COMMON_WORK_APPS = [
  "Gmail",
  "Slack",
  "Google Sheets",
  "Google Docs",
  "Shopify",
  "Notion",
  "Zendesk",
  "Figma",
  "HubSpot",
  "VS Code",
  "Canva",
  "Zoom",
];

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results?: { 0?: { 0?: { transcript?: string } } } }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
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
  const [checkins, setCheckins] = useState<ShiftCheckin[]>(
    Array.isArray(initialActiveShift?.checkins)
      ? initialActiveShift.checkins
      : []
  );
  const [presenceScore, setPresenceScore] = useState<number>(
    initialActiveShift?.presence_score ?? 100
  );
  const [presencePromptDue, setPresencePromptDue] = useState(false);
  const [presenceConfirmedCount, setPresenceConfirmedCount] = useState<number>(
    Array.isArray(initialActiveShift?.presence_pings)
      ? initialActiveShift.presence_pings.filter((p) => p.status === "confirmed")
          .length
      : 0
  );
  const [switchTargetId, setSwitchTargetId] = useState<string>("");
  const [checkinNote, setCheckinNote] = useState("");
  const [checkinProofUrl, setCheckinProofUrl] = useState("");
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
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<string | undefined>();
  const [copiedKey, setCopiedKey] = useState<"url" | "slack" | null>(null);
  const [draftSaveState, setDraftSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [selectedRolePack, setSelectedRolePack] = useState<string>("Executive VA");
  const [isListeningVoice, setIsListeningVoice] = useState(false);
  const [selectedTools, setSelectedTools] = useState<string[]>([]);
  const [customToolInput, setCustomToolInput] = useState("");
  const [aiTone, setAiTone] = useState<"executive" | "concise">("executive");
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [aiBadge, setAiBadge] = useState<string | null>(null);
  const [workspaceTab, setWorkspaceTab] = useState<
    "deliverables" | "checkins" | "handoff"
  >("deliverables");
  const [showWorkPacks, setShowWorkPacks] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleVoiceDictation() {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
        .webkitSpeechRecognition;

    if (!SpeechRec) {
      setFeedback({
        type: "error",
        message: "Voice dictation is supported in Chrome and Edge browsers.",
      });
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setIsListeningVoice(true);
    setFeedback(null);

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setHandoffNote((prev) => (prev ? `${prev}\n${transcript}` : transcript));
      }
      setIsListeningVoice(false);
    };

    recognition.onerror = () => {
      setIsListeningVoice(false);
      setFeedback({
        type: "error",
        message: "Microphone permission was denied or no speech was detected.",
      });
    };

    recognition.onend = () => {
      setIsListeningVoice(false);
    };

    recognition.start();
  }

  function toggleTool(tool: string) {
    setSelectedTools((prev) =>
      prev.includes(tool) ? prev.filter((item) => item !== tool) : [...prev, tool]
    );
  }

  function handleAddCustomTool(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = customToolInput.trim();
    if (!trimmed) return;
    if (!selectedTools.some((t) => t.toLowerCase() === trimmed.toLowerCase())) {
      setSelectedTools((prev) => [...prev, trimmed]);
    }
    setCustomToolInput("");
  }

  async function handleAiSummarize() {
    setIsSummarizing(true);
    setFeedback(null);
    setAiBadge(null);

    try {
      const res = await fetch("/api/ai/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName:
            selectedClient?.company_name ||
            selectedClient?.client_name ||
            "Client",
          rolePack: selectedRolePack,
          durationMinutes: Math.round(elapsedSeconds / 60),
          presenceScore,
          tasks: tasks.map((t) => ({ label: t.label, done: t.done })),
          checkins: checkins.map((c) => ({
            note: c.note,
            timestamp: c.timestamp,
            proof_url: c.proof_url ?? null,
          })),
          toolsUsed: selectedTools,
          rawNotes: handoffNote,
          tone: aiTone,
        }),
      });

      const data = (await res.json()) as {
        summary?: string;
        suggestedDeliverables?: string[];
        engine?: string;
        error?: string;
      };

      if (!res.ok || !data.summary) {
        setFeedback({
          type: "error",
          message: data.error ?? "Unable to summarize shift notes right now.",
        });
        return;
      }

      setHandoffNote(data.summary);

      // If the user hadn't added deliverables yet, auto-populate from rough notes / pulse check-ins
      if (
        tasks.length === 0 &&
        Array.isArray(data.suggestedDeliverables) &&
        data.suggestedDeliverables.length > 0
      ) {
        setTasks(
          data.suggestedDeliverables.map((label, idx) => ({
            id: `ai-task-${Date.now()}-${idx}`,
            label,
            done: true,
          }))
        );
      }

      setAiBadge(
        data.engine === "gemini" || data.engine === "openai"
          ? "Polished with ShiftPulse AI"
          : "Structured with ShiftPulse Smart AI"
      );
    } catch {
      setFeedback({
        type: "error",
        message: "Network error while generating AI summary. Please try again.",
      });
    } finally {
      setIsSummarizing(false);
    }
  }

  // Auto-save deliverables & handoff note to Supabase per-user during an active shift
  useEffect(() => {
    if (!activeShift) {
      setDraftSaveState("idle");
      return;
    }

    setDraftSaveState("saving");
    const timer = setTimeout(() => {
      saveActiveShiftDraft({
        shiftId: activeShift.id,
        completedTasks: tasks,
        handoffNote,
      }).then((res) => {
        if (res.success) {
          setDraftSaveState("saved");
        }
      });
    }, 800);

    return () => clearTimeout(timer);
  }, [activeShift, tasks, handoffNote]);

  useEffect(() => {
    setActiveShift(initialActiveShift);
    if (Array.isArray(initialActiveShift?.checkins)) {
      setCheckins(initialActiveShift.checkins);
    }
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

  // Automatic 15-minute Awake & Active Presence Check (prevents sleeping through shifts)
  useEffect(() => {
    if (!activeShift) {
      setPresencePromptDue(false);
      return;
    }

    const promptInterval = setInterval(() => {
      setPresencePromptDue(true);
    }, 15 * 60 * 1000);

    return () => clearInterval(promptInterval);
  }, [activeShift]);

  // If a presence prompt goes unanswered for 3 minutes, record a tamper-proof 'missed' ping
  useEffect(() => {
    if (!presencePromptDue || !activeShift) return;

    const missTimeout = setTimeout(() => {
      setPresencePromptDue(false);
      recordPresencePing({
        shiftId: activeShift.id,
        status: "missed",
        source: "prompt",
      }).then((res) => {
        if (res.success && res.data) {
          setPresenceScore(res.data.presenceScore);
        }
      });
    }, 3 * 60 * 1000);

    return () => clearTimeout(missTimeout);
  }, [presencePromptDue, activeShift]);

  function handleConfirmPresence() {
    if (!activeShift) return;
    setPresencePromptDue(false);
    startTransition(async () => {
      const res = await recordPresencePing({
        shiftId: activeShift.id,
        status: "confirmed",
        source: "prompt",
      });
      if (res.success && res.data) {
        setPresenceScore(res.data.presenceScore);
        setPresenceConfirmedCount(
          res.data.presencePings.filter((p) => p.status === "confirmed").length
        );
        setFeedback({
          type: "success",
          message: `Active presence confirmed (${res.data.presenceScore}% verified).`,
        });
      }
    });
  }

  function handleSwitchClient() {
    if (!activeShift || !switchTargetId) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await switchClientShift({
        currentShiftId: activeShift.id,
        nextClientId: switchTargetId,
        completedTasks: tasks,
        handoffNote,
      });
      if (!res.success || !res.data) {
        if (res.requiresUpgrade) {
          setUpgradeReason(res.error);
          setUpgradeOpen(true);
        } else {
          setFeedback({
            type: "error",
            message: res.error ?? "Could not switch client.",
          });
        }
        return;
      }

      const nextClient = clients.find((c) => c.id === switchTargetId) ?? null;
      setSelectedClientId(switchTargetId);
      setActiveShift({
        id: res.data.newShiftId,
        user_id: "",
        client_id: switchTargetId,
        started_at: res.data.newStartedAt,
        ended_at: null,
        duration_minutes: 0,
        completed_tasks: [],
        checkins: [],
        presence_pings: [],
        presence_score: 100,
        handoff_note: null,
        public_standup_token: "",
        email_delivery_status: "pending",
        drive_file_url: null,
        is_invoiced: false,
        created_at: res.data.newStartedAt,
        clients: nextClient,
      });
      setTasks([]);
      setCheckins([]);
      setHandoffNote("");
      setSelectedTools([]);
      setAiBadge(null);
      setPresenceScore(100);
      setPresenceConfirmedCount(0);
      setSwitchTargetId("");
      setFeedback({
        type: "success",
        message: `Previous shift locked & saved. Now clocked in for ${nextClient?.company_name || nextClient?.client_name}.`,
      });
    });
  }

  const selectedClient = useMemo(() => {
    const id = activeShift?.client_id || selectedClientId;
    return clients.find((c) => c.id === id) ?? null;
  }, [activeShift, selectedClientId, clients]);

  const liveBillable = useMemo(() => {
    if (!selectedClient || !activeShift) return 0;
    return calculateShiftBillable(
      elapsedSeconds / 60,
      Number(selectedClient.hourly_rate),
      selectedClient.rate_type || "hourly"
    );
  }, [selectedClient, activeShift, elapsedSeconds]);

  // Circular ring progress (fills across an 8-hour standard shift)
  const shiftProgress = Math.min(1, elapsedSeconds / (8 * 3600));
  const ringCircumference = 2 * Math.PI * 54;
  const ringOffset = ringCircumference * (1 - (activeShift ? Math.max(0.04, shiftProgress) : 0));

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

  function handleLogCheckin(e: React.FormEvent) {
    e.preventDefault();
    if (!activeShift) return;
    setFeedback(null);

    startTransition(async () => {
      const res = await logShiftCheckin({
        shiftId: activeShift.id,
        note: checkinNote,
        proofUrl: checkinProofUrl.trim(),
      });

      if (!res.success || !res.data) {
        setFeedback({
          type: "error",
          message: res.error ?? "Unable to save check-in.",
        });
        return;
      }

      setCheckins(res.data.checkins);
      setCheckinNote("");
      setCheckinProofUrl("");
      setFeedback({
        type: "success",
        message: "Verified Pulse Check-in recorded with server timestamp.",
      });
    });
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
        if (res.requiresUpgrade) {
          setUpgradeReason(res.error);
          setUpgradeOpen(true);
        } else {
          setFeedback({
            type: "error",
            message: res.error ?? "Unable to start shift.",
          });
        }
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
        checkins: [],
        handoff_note: null,
        public_standup_token: "",
        email_delivery_status: "pending",
        drive_file_url: null,
        is_invoiced: false,
        created_at: res.data.startedAt,
        clients: clientObj,
      });
      setCheckins([]);
      setFeedback({
        type: "success",
        message: "Shift timer started and saved on our server.",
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
          message: res.error ?? "Failed to end shift and send report.",
        });
        return;
      }

      setDispatchResult(res.data);
      setActiveShift(null);
      setTasks([]);
      setCheckins([]);
      setHandoffNote("");
      setSelectedTools([]);
      setAiBadge(null);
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
      `*Shift Standup: ${res.companyName || res.clientName}*`,
      `• Duration: \`${formatDurationMinutes(res.durationMinutes)}\` (${formatCurrency(res.billableAmount, res.billingCurrency)})`,
      `*Deliverables:*`,
      ...(done.length > 0
        ? done.map((t) => `  • ${t.label}`)
        : ["  • Completed scheduled shift deliverables"]),
    ];
    if (res.handoffNote.trim()) {
      lines.push(`*Handoff:* ${res.handoffNote.trim()}`);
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
      <section className="surface-card overflow-hidden rounded-2xl">
        {/* Executive Timer Header (Upgraded Pro Aura for Pro Tier) */}
        <div
          className={`px-6 py-7 text-white sm:px-8 ${
            isPro ? "pro-hero-bg" : "executive-hero-bg"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  activeShift
                    ? "animate-pulse bg-emerald-400 shadow-[0_0_10px_#34D399]"
                    : "bg-slate-500"
                }`}
              />
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                {activeShift ? "Live Verified Session" : "Ready to Clock In"}
              </span>
              {isPro && (
                <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold tracking-wider text-emerald-300">
                  PRO
                </span>
              )}
            </div>

            {selectedClient && (
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-slate-200">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  {isPro && selectedClient.auto_email_standup
                    ? selectedClient.report_frequency === "monthly"
                      ? `Monthly Consolidated (${selectedClient.contact_email})`
                      : selectedClient.report_frequency === "biweekly"
                        ? `15-Day Consolidated (${selectedClient.contact_email})`
                        : selectedClient.report_frequency === "weekly"
                          ? `Weekly Consolidated (${selectedClient.contact_email})`
                          : `Auto-emails ${selectedClient.contact_email}`
                    : "Manual share link (Pro auto-emails)"}
                </span>
                {willAutoDrive && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1 font-medium text-sky-300">
                    <FileText className="h-3.5 w-3.5 shrink-0" />
                    Google Doc share on
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-col items-center justify-between gap-6 md:flex-row">
            {/* Circular Progress Ring + Monospace Clock */}
            <div className="flex items-center gap-6">
              <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
                <svg className="h-32 w-32 -rotate-90" viewBox="0 0 124 124">
                  <circle
                    cx="62"
                    cy="62"
                    r="54"
                    fill="none"
                    stroke="rgba(255,255,255,0.1)"
                    strokeWidth="7"
                  />
                  <circle
                    cx="62"
                    cy="62"
                    r="54"
                    fill="none"
                    stroke="#34D399"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-700"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="tabular-mono text-lg font-bold text-white">
                    {checkins.length}
                  </span>
                  <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    Check-ins
                  </span>
                </div>
              </div>

              <div>
                <select
                  id="shift-client-select"
                  aria-label="Client account"
                  value={activeShift?.client_id || selectedClientId}
                  disabled={Boolean(activeShift) || clients.length === 0}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                  className="rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white outline-none focus:border-emerald-400 disabled:opacity-70"
                >
                  {clients.length === 0 ? (
                    <option value="" className="bg-slate-900">
                      No clients configured
                    </option>
                  ) : (
                    clients.map((c) => (
                      <option
                        key={c.id}
                        value={c.id}
                        className="bg-slate-900 text-white"
                      >
                        {c.company_name
                          ? `${c.company_name} (${c.client_name})`
                          : c.client_name}{" "}
                        · {formatCurrency(Number(c.hourly_rate), c.billing_currency)}
                        {formatRateUnit(c.rate_type || "hourly")}
                      </option>
                    ))
                  )}
                </select>

                <div className="mt-3 tabular-mono text-4xl font-bold tracking-tight text-white sm:text-5xl">
                  {formatElapsedClock(elapsedSeconds)}
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-300">
                  {selectedClient && activeShift ? (
                    <>
                      <span className="tabular-mono font-semibold text-emerald-400">
                        {formatCurrency(
                          liveBillable,
                          selectedClient.billing_currency
                        )}{" "}
                        earned
                      </span>
                      <span className="text-white/20">·</span>
                      <span className="inline-flex items-center gap-1 tabular-mono font-semibold text-sky-300">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {presenceScore}% Active ({presenceConfirmedCount} pings)
                      </span>
                    </>
                  ) : (
                    <span>Tamper-locked server timestamps. Zero spyware.</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex w-full shrink-0 flex-col gap-2 md:w-auto">
              {!activeShift ? (
                <button
                  type="button"
                  onClick={handleStartShift}
                  disabled={isPending || clients.length === 0}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-40 md:w-auto"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {isPending ? "Starting..." : "Clock In Now"}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleEndShift}
                    disabled={isPending}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-bold text-slate-900 shadow-lg transition hover:bg-slate-100 disabled:opacity-40 md:w-auto"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    {isPending
                      ? "Locking shift..."
                      : "End Shift & Lock Report"}
                  </button>

                  {clients.length > 1 && (
                    <div className="flex items-center gap-1.5">
                      <select
                        aria-label="Switch to another client"
                        value={switchTargetId}
                        onChange={(e) => setSwitchTargetId(e.target.value)}
                        className="flex-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-white outline-none"
                      >
                        <option value="" className="bg-slate-900">
                          Switch client...
                        </option>
                        {clients
                          .filter((c) => c.id !== activeShift.client_id)
                          .map((c) => (
                            <option
                              key={c.id}
                              value={c.id}
                              className="bg-slate-900"
                            >
                              {c.company_name || c.client_name}
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        disabled={!switchTargetId || isPending}
                        onClick={handleSwitchClient}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/20 disabled:opacity-40"
                      >
                        <ArrowLeftRight className="h-3 w-3" />
                        Switch
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Live Awake & Active Presence Prompt Banner */}
          {activeShift && (
            <div
              className={`mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
                presencePromptDue
                  ? "border-amber-400/50 bg-amber-500/15 text-amber-100"
                  : "border-white/10 bg-white/[0.04] text-slate-300"
              }`}
            >
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className={`h-4 w-4 shrink-0 ${
                    presencePromptDue ? "text-amber-300" : "text-emerald-400"
                  }`}
                />
                <span>
                  {presencePromptDue
                    ? "Active Presence Check due! Click confirm within 3 minutes to keep your verified active score at 100%."
                    : "Tamper-Proof Presence Guard active: automated 15-min check-ins verify active work so clients know you are awake and online."}
                </span>
              </div>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmPresence}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  presencePromptDue
                    ? "bg-amber-400 text-slate-950 hover:bg-amber-300"
                    : "border border-white/15 bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                {presencePromptDue ? "Confirm Active Now" : "Log Presence Ping"}
              </button>
            </div>
          )}
        </div>

        {/* Workspace Body (Clean Tabbed Executive Workspace) */}
        <div className="bg-white">
          {/* Segmented Workspace Tabs Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/60 px-6 py-2.5 sm:px-8">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  {
                    id: "deliverables",
                    label: "Deliverables",
                    icon: CheckCircle2,
                    count: tasks.filter((t) => t.done).length,
                  },
                  {
                    id: "checkins",
                    label: "Pulse Check-ins",
                    icon: Activity,
                    count: checkins.length,
                  },
                  {
                    id: "handoff",
                    label: "Handoff & AI",
                    icon: Sparkles,
                    count: selectedTools.length,
                  },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = workspaceTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setWorkspaceTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/80"
                        : "text-slate-600 hover:bg-white/60 hover:text-slate-900"
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        active ? "text-emerald-600" : "text-slate-400"
                      }`}
                    />
                    <span>{tab.label}</span>
                    {tab.count > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-mono ${
                          active
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-200/70 text-slate-600"
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              {activeShift && draftSaveState === "saving" && (
                <span className="text-slate-400">Saving draft...</span>
              )}
              {activeShift && draftSaveState === "saved" && (
                <span className="font-medium text-emerald-600">
                  Saved to cloud
                </span>
              )}
            </div>
          </div>

          <div className="p-6 sm:px-8 sm:py-6">
            {feedback && (
              <div
                className={`mb-5 rounded-xl border px-4 py-3 text-xs font-semibold ${
                  feedback.type === "error"
                    ? "border-red-200 bg-red-50 text-red-700"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800"
                }`}
              >
                {feedback.message}
              </div>
            )}

            {/* TAB 1: DELIVERABLES */}
            {workspaceTab === "deliverables" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <form
                    onSubmit={handleAddTask}
                    className="flex min-w-0 flex-1 gap-2"
                  >
                    <input
                      type="text"
                      value={newTaskLabel}
                      onChange={(e) => setNewTaskLabel(e.target.value)}
                      placeholder="Add a completed deliverable and press Enter..."
                      className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-900"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5 shrink-0" />
                      Add
                    </button>
                  </form>

                  <button
                    type="button"
                    onClick={() => setShowWorkPacks((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      showWorkPacks
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span>Templates</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 transition ${
                        showWorkPacks ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                </div>

                {/* Collapsible Role Work Pack Drawer */}
                {showWorkPacks && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-700">
                        Role-Based Quick Templates
                      </span>
                      <select
                        aria-label="Choose role work pack"
                        value={selectedRolePack}
                        onChange={(e) => setSelectedRolePack(e.target.value)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none focus:border-slate-900"
                      >
                        {Object.keys(ROLE_WORK_PACKS).map((role) => (
                          <option key={role} value={role}>
                            {role}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {(ROLE_WORK_PACKS[selectedRolePack] ?? []).map(
                        (preset) => {
                          const alreadyAdded = tasks.some(
                            (t) => t.label === preset
                          );
                          return (
                            <button
                              key={preset}
                              type="button"
                              disabled={alreadyAdded}
                              onClick={() => {
                                setTasks((prev) => [
                                  ...prev,
                                  {
                                    id: `task-${Date.now()}-${Math.random()}`,
                                    label: preset,
                                    done: true,
                                  },
                                ]);
                              }}
                              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-emerald-900 disabled:opacity-50"
                            >
                              {alreadyAdded ? (
                                <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              ) : (
                                <Plus className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                              )}
                              <span className="truncate">{preset}</span>
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>
                )}

                {tasks.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/40 px-5 py-8 text-center">
                    <p className="text-xs font-medium text-slate-600">
                      No deliverables logged for this shift yet.
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Type a task above or click{" "}
                      <button
                        type="button"
                        onClick={() => setShowWorkPacks(true)}
                        className="font-semibold text-slate-700 underline underline-offset-2"
                      >
                        Templates
                      </button>{" "}
                      to insert common work items in one click.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                    {tasks.map((task) => (
                      <li
                        key={task.id}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 transition hover:bg-slate-50/70"
                      >
                        <label className="flex flex-1 cursor-pointer items-center gap-3 text-sm">
                          <input
                            type="checkbox"
                            checked={task.done}
                            onChange={() => toggleTask(task.id)}
                            className="h-4 w-4 rounded accent-emerald-600"
                          />
                          <span
                            className={
                              task.done
                                ? "font-medium text-slate-900"
                                : "text-slate-400 line-through"
                            }
                          >
                            {task.label}
                          </span>
                        </label>
                        <button
                          type="button"
                          onClick={() => removeTask(task.id)}
                          className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                          aria-label="Remove deliverable"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* TAB 2: PULSE CHECK-INS */}
            {workspaceTab === "checkins" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Timestamped Proof-of-Work Timeline
                    </h3>
                    <p className="text-xs text-slate-500">
                      Record server-stamped progress updates with optional proof
                      links (Docs, Loom, Figma, PRs).
                    </p>
                  </div>
                </div>

                {activeShift ? (
                  <form
                    onSubmit={handleLogCheckin}
                    className="grid grid-cols-1 gap-2.5 sm:grid-cols-12"
                  >
                    <input
                      type="text"
                      required
                      value={checkinNote}
                      onChange={(e) => setCheckinNote(e.target.value)}
                      placeholder="What did you just ship? (e.g., Reconciled 24 Shopify orders)"
                      className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-slate-900 sm:col-span-6"
                    />
                    <input
                      type="url"
                      value={checkinProofUrl}
                      onChange={(e) => setCheckinProofUrl(e.target.value)}
                      placeholder="Optional proof URL"
                      className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-slate-900 sm:col-span-4"
                    />
                    <button
                      type="submit"
                      disabled={isPending}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 sm:col-span-2"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      Log Pulse
                    </button>
                  </form>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-5 py-7 text-center text-xs text-slate-500">
                    Click <span className="font-semibold text-slate-800">Clock In Now</span> above to start recording server-timestamped Pulse Check-ins.
                  </div>
                )}

                {checkins.length > 0 && (
                  <ol className="space-y-2 border-l-2 border-emerald-500/40 pl-4">
                    {checkins.map((c) => (
                      <li
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <span className="tabular-mono font-semibold text-emerald-700">
                            {new Date(c.timestamp).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          <span className="font-medium text-slate-900">
                            {c.note}
                          </span>
                        </div>
                        {c.proof_url && (
                          <a
                            href={c.proof_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-sky-600 hover:underline"
                          >
                            <Link2 className="h-3.5 w-3.5" />
                            Proof link
                          </a>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}

            {/* TAB 3: HANDOFF & AI SUMMARY */}
            {workspaceTab === "handoff" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="handoff-note"
                    className="text-sm font-semibold text-slate-900"
                  >
                    Client Handoff Note
                  </label>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                      {(["executive", "concise"] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setAiTone(t)}
                          className={`rounded-md px-2.5 py-1 capitalize transition ${
                            aiTone === t
                              ? "bg-white text-slate-900 shadow-xs"
                              : "text-slate-500 hover:text-slate-800"
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handleVoiceDictation}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        isListeningVoice
                          ? "border-red-300 bg-red-50 text-red-700"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {isListeningVoice ? (
                        <>
                          <MicOff className="h-3.5 w-3.5 animate-pulse" />
                          Listening...
                        </>
                      ) : (
                        <>
                          <Mic className="h-3.5 w-3.5 text-slate-500" />
                          Speak
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleAiSummarize}
                      disabled={isSummarizing}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
                    >
                      {isSummarizing ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                          Writing...
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                          AI Summarize
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <textarea
                  id="handoff-note"
                  rows={5}
                  value={handoffNote}
                  onChange={(e) => {
                    setHandoffNote(e.target.value);
                    if (aiBadge) setAiBadge(null);
                  }}
                  placeholder="Write quick notes or tap Speak, then click AI Summarize to generate a clean client-ready standup..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-900"
                />

                {aiBadge && (
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                    <Sparkles className="h-3.5 w-3.5" />
                    {aiBadge}
                  </p>
                )}

                {/* Compact Tools & Apps Used Strip */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <Layers className="h-3.5 w-3.5 text-slate-500" />
                      Tools Used ({selectedTools.length})
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Included in AI summary
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {COMMON_WORK_APPS.map((app) => {
                      const active = selectedTools.includes(app);
                      return (
                        <button
                          key={app}
                          type="button"
                          onClick={() => toggleTool(app)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                            active
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                          }`}
                        >
                          {app}
                        </button>
                      );
                    })}
                    {selectedTools
                      .filter((t) => !COMMON_WORK_APPS.includes(t))
                      .map((customApp) => (
                        <button
                          key={customApp}
                          type="button"
                          onClick={() => toggleTool(customApp)}
                          className="rounded-lg border border-slate-900 bg-slate-900 px-2.5 py-1 text-xs font-medium text-white"
                        >
                          {customApp}
                        </button>
                      ))}
                  </div>

                  <form
                    onSubmit={handleAddCustomTool}
                    className="mt-3 flex gap-2"
                  >
                    <input
                      type="text"
                      value={customToolInput}
                      onChange={(e) => setCustomToolInput(e.target.value)}
                      placeholder="Add another app (e.g. Jira, QuickBooks, Meta Ads)..."
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-slate-900"
                    />
                    <button
                      type="submit"
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Add
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Dispatch Confirmation Modal */}
      {dispatchResult && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dispatch-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <div>
                  <h3
                    id="dispatch-modal-title"
                    className="text-sm font-bold text-slate-900"
                  >
                    Shift recorded &amp; standup ready
                  </h3>
                  <p className="text-xs text-slate-500">
                    {dispatchResult.companyName || dispatchResult.clientName} ·{" "}
                    <span className="tabular-mono font-semibold text-slate-900">
                      {formatDurationMinutes(dispatchResult.durationMinutes)}
                    </span>{" "}
                    ·{" "}
                    <span className="tabular-mono font-semibold text-emerald-700">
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
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Close confirmation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 px-6 py-5">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-semibold text-slate-900">
                    <Send className="h-3.5 w-3.5 text-emerald-600" />
                    Client email delivery
                  </span>
                  {dispatchResult.emailDeliveryStatus === "sent" ? (
                    <span className="font-semibold text-emerald-700">
                      Sent to {dispatchResult.bossEmail}
                    </span>
                  ) : dispatchResult.emailDeliveryStatus === "skipped" ? (
                    <span className="text-slate-500">Manual link mode</span>
                  ) : (
                    <span className="font-semibold text-amber-700">
                      Delivery failed
                    </span>
                  )}
                </div>
                {dispatchResult.emailError && (
                  <p className="mt-1.5 text-slate-600">
                    {dispatchResult.emailError}
                  </p>
                )}
              </div>

              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Public verification &amp; client approval link
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={dispatchResult.publicStandupUrl}
                    className="tabular-mono flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      copyToClipboard(dispatchResult.publicStandupUrl, "url")
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {copiedKey === "url" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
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
                    className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white p-2 text-slate-600 hover:bg-slate-50"
                    aria-label="Open standup link"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>

              {dispatchResult.driveFileUrl && (
                <div className="flex items-center justify-between rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-800">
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
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                </div>
              )}

              {!dispatchResult.driveFileUrl && dispatchResult.driveError && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  <p className="font-semibold">Google Drive Auto-Share</p>
                  <p className="mt-0.5 text-amber-800">
                    {dispatchResult.driveError}
                  </p>
                  <a
                    href="/dashboard/settings"
                    className="mt-1.5 inline-flex items-center gap-1 font-semibold text-amber-950 underline"
                  >
                    Open Settings to connect Google Drive
                  </a>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() =>
                    copyToClipboard(buildSlackSummary(dispatchResult), "slack")
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {copiedKey === "slack" ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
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
                  className="rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        reason={upgradeReason}
      />
    </>
  );
}
