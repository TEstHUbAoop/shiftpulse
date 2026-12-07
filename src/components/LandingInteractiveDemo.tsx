"use client";

import { useEffect, useState } from "react";
import { Check, CheckCircle2, FileText, Mail, Play, Square } from "lucide-react";
import { formatElapsedClock } from "@/lib/fx";

const DEMO_TASKS = [
  "Resolved 38 Shopify fulfillment escalations and updated carrier tickets",
  "Reconciled Q2 Stripe payouts against HubSpot deal ledger",
  "Prepared Thursday executive handoff notes for Melbourne ops",
];

export function LandingInteractiveDemo() {
  const [running, setRunning] = useState(true);
  const [seconds, setSeconds] = useState(16099); // 04:28:19
  const [checked, setChecked] = useState<boolean[]>([true, true, true]);
  const [dispatched, setDispatched] = useState(false);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [running]);

  const hourlyRate = 18;
  const usdValue = (seconds / 3600) * hourlyRate;
  const phpValue = usdValue * 58.4;

  function toggleDemoShift() {
    if (running) {
      setRunning(false);
      setDispatched(true);
    } else {
      setRunning(true);
      setDispatched(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#11151F] shadow-[0_24px_64px_-16px_rgba(0,0,0,0.85)]">
      {/* Window Chrome */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#0D1119] px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          </div>
          <span className="tabular-mono rounded border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-[11px] text-slate-400">
            shiftpulse.app / dashboard
          </span>
        </div>

        <div className="flex items-center gap-4 text-[11px] text-slate-400">
          <span className="tabular-mono">
            Manila <strong className="text-slate-100">21:30</strong>
          </span>
          <span className="text-white/15">|</span>
          <span className="inline-flex items-center gap-1.5 tabular-mono">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            New York <strong className="text-slate-100">09:30</strong>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 divide-y divide-white/[0.08] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Left: Timer + FX */}
        <div className="flex flex-col justify-between p-6 sm:p-7 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">
                Northstar Commerce LLC
              </span>
              <span className="tabular-mono text-xs font-medium text-slate-400">
                $18.00 / hr
              </span>
            </div>

            <div className="mt-4 tabular-mono text-4xl font-semibold tracking-tight text-white sm:text-[44px]">
              {formatElapsedClock(seconds)}
            </div>

            <div className="mt-3 flex items-baseline gap-2.5">
              <span className="tabular-mono text-base font-semibold text-emerald-400">
                ${usdValue.toFixed(2)} USD
              </span>
              <span className="tabular-mono text-xs text-slate-400">
                ≈ ₱{phpValue.toLocaleString("en-PH", { maximumFractionDigits: 0 })} PHP
              </span>
            </div>
          </div>

          <div className="mt-6 space-y-3 border-t border-white/[0.08] pt-5">
            <div className="space-y-1.5 text-[11px] text-slate-400">
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-emerald-400" />
                <span>
                  Auto-sends standup to{" "}
                  <strong className="font-medium text-slate-200">
                    sarah@northstar.co
                  </strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <FileText className="h-3.5 w-3.5 text-sky-400" />
                <span>Shares Google Doc in ShiftPulse Reports</span>
              </div>
            </div>

            <button
              type="button"
              onClick={toggleDemoShift}
              className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition ${
                running
                  ? "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                  : "bg-white text-slate-950 hover:bg-slate-200"
              }`}
            >
              {running ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  End shift &amp; preview standup dispatch
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Resume interactive timer
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right: Deliverables & Dispatch Output */}
        <div className="bg-[#0D1119]/60 p-6 sm:p-7 lg:col-span-7">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">
              Verified deliverables
            </span>
            <span className="tabular-mono text-[11px] text-slate-400">
              {checked.filter(Boolean).length} of {DEMO_TASKS.length} completed
            </span>
          </div>

          <ul className="mt-3.5 space-y-2">
            {DEMO_TASKS.map((task, idx) => (
              <li key={task}>
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-white/[0.08] bg-[#141A26] px-3.5 py-2.5 text-[13px] text-slate-100 transition hover:border-white/15">
                  <input
                    type="checkbox"
                    checked={checked[idx]}
                    onChange={() =>
                      setChecked((prev) =>
                        prev.map((v, i) => (i === idx ? !v : v))
                      )
                    }
                    className="mt-0.5 h-4 w-4 accent-emerald-500"
                  />
                  <span className={checked[idx] ? "" : "text-slate-500"}>
                    {task}
                  </span>
                </label>
              </li>
            ))}
          </ul>

          {dispatched ? (
            <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-300">
              <div className="flex items-center gap-2 font-semibold text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                Standup delivered to sarah@northstar.co
              </div>
              <p className="mt-1 leading-relaxed text-emerald-200/80">
                Client received the verified summary, public{" "}
                <span className="tabular-mono font-medium underline">
                  /standup/8f3a
                </span>{" "}
                report link, and shared Google Doc — zero manual copy-pasting.
              </p>
            </div>
          ) : (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3.5 py-2.5 text-xs text-slate-400">
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span>
                Click{" "}
                <strong className="font-medium text-slate-200">End shift</strong>{" "}
                on the left to simulate the automated client email &amp; Drive share.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
