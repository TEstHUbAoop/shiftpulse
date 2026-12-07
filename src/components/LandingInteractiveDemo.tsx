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
    <div className="overflow-hidden rounded-2xl border border-[#EAECF0] bg-white shadow-[0_12px_32px_-8px_rgba(16,24,40,0.08),0_2px_6px_rgba(16,24,40,0.04)]">
      {/* Understated Window Chrome */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAECF0] bg-[#FAFAFB] px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-[#E4E7EC]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#E4E7EC]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#E4E7EC]" />
          </div>
          <span className="tabular-mono rounded border border-[#EAECF0] bg-white px-2.5 py-0.5 text-[11px] text-[#667085]">
            shiftpulse / dashboard
          </span>
        </div>

        <div className="flex items-center gap-4 text-[11px] text-[#475467]">
          <span className="tabular-mono">
            Manila <strong className="text-[#101828]">21:30</strong>
          </span>
          <span className="text-[#D0D5DD]">|</span>
          <span className="inline-flex items-center gap-1.5 tabular-mono">
            <span className="h-1.5 w-1.5 rounded-full bg-[#12B76A]" />
            New York <strong className="text-[#101828]">09:30</strong>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 divide-y divide-[#EAECF0] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Left: Timer + FX */}
        <div className="flex flex-col justify-between p-6 sm:p-7 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#667085]">
                Northstar Commerce LLC
              </span>
              <span className="tabular-mono text-xs font-medium text-[#667085]">
                $18.00 / hr
              </span>
            </div>

            <div className="mt-4 tabular-mono text-4xl font-semibold tracking-tight text-[#101828] sm:text-[42px]">
              {formatElapsedClock(seconds)}
            </div>

            <div className="mt-3 flex items-baseline gap-2.5">
              <span className="tabular-mono text-base font-semibold text-[#067647]">
                ${usdValue.toFixed(2)} USD
              </span>
              <span className="tabular-mono text-xs text-[#667085]">
                ≈ ₱{phpValue.toLocaleString("en-PH", { maximumFractionDigits: 0 })} PHP
              </span>
            </div>
          </div>

          <div className="mt-6 space-y-3 border-t border-[#EAECF0] pt-5">
            <div className="space-y-1.5 text-[11px] text-[#475467]">
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-[#667085]" />
                <span>
                  Auto-sends standup to{" "}
                  <strong className="font-medium text-[#101828]">
                    sarah@northstar.co
                  </strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <FileText className="h-3.5 w-3.5 text-[#175CD3]" />
                <span>Shares Google Doc in ShiftPulse Reports</span>
              </div>
            </div>

            <button
              type="button"
              onClick={toggleDemoShift}
              className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold text-white transition ${
                running
                  ? "bg-[#101828] hover:bg-[#1D2939]"
                  : "bg-[#067647] hover:bg-[#05603A]"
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
        <div className="bg-[#FAFAFB]/50 p-6 sm:p-7 lg:col-span-7">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#344054]">
              Verified deliverables
            </span>
            <span className="tabular-mono text-[11px] text-[#667085]">
              {checked.filter(Boolean).length} of {DEMO_TASKS.length} completed
            </span>
          </div>

          <ul className="mt-3.5 space-y-2">
            {DEMO_TASKS.map((task, idx) => (
              <li key={task}>
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#EAECF0] bg-white px-3.5 py-2.5 text-[13px] text-[#101828] shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
                  <input
                    type="checkbox"
                    checked={checked[idx]}
                    onChange={() =>
                      setChecked((prev) =>
                        prev.map((v, i) => (i === idx ? !v : v))
                      )
                    }
                    className="mt-0.5 h-4 w-4 accent-[#101828]"
                  />
                  <span className={checked[idx] ? "" : "text-[#667085]"}>
                    {task}
                  </span>
                </label>
              </li>
            ))}
          </ul>

          {dispatched ? (
            <div className="mt-4 rounded-lg border border-[#ABEFC6] bg-[#ECFDF3] p-4 text-xs text-[#067647]">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Standup delivered to sarah@northstar.co
              </div>
              <p className="mt-1 leading-relaxed text-[#067647]/90">
                Client received the verified summary, public{" "}
                <span className="tabular-mono font-medium underline">
                  /standup/8f3a
                </span>{" "}
                report link, and shared Google Doc — zero manual copy-pasting.
              </p>
            </div>
          ) : (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#EAECF0] bg-white px-3.5 py-2.5 text-xs text-[#667085]">
              <Check className="h-3.5 w-3.5 text-[#067647]" />
              <span>
                Click <strong className="font-medium text-[#101828]">End shift</strong>{" "}
                on the left to simulate the automated client email &amp; Drive share.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
