"use client";

import { useEffect, useState } from "react";
import { Check, CheckCircle2, FileText, Mail, Play, Square } from "lucide-react";
import { formatElapsedClock } from "@/lib/fx";

const DEMO_TASKS = [
  "Audited 42 Shopify fulfillment tickets & cleared escalations",
  "Updated Q2 HubSpot pipeline and tagged 14 warm US leads",
  "Reconciled weekly Stripe payouts for Melbourne operations",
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
    <div className="rounded-lg border border-[#E4E7EC] bg-white shadow-sm">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] bg-[#F8F9FA] px-5 py-3">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              running ? "animate-pulse bg-[#067647]" : "bg-[#98A2B3]"
            }`}
          />
          <span className="text-xs font-semibold text-[#101828]">
            Interactive Shift Preview · Northstar Commerce (New York, EST)
          </span>
        </div>
        <span className="tabular-mono text-xs font-medium text-[#175CD3]">
          Manila 21:30 · New York 09:30 (Open Hours)
        </span>
      </div>

      <div className="grid grid-cols-1 divide-y divide-[#E4E7EC] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Left: Timer + FX */}
        <div className="flex flex-col justify-between p-6 lg:col-span-5">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#475467]">
              Live Shift Clock
            </div>
            <div className="mt-1 tabular-mono text-4xl font-bold tracking-tight text-[#101828]">
              {formatElapsedClock(seconds)}
            </div>
            <div className="mt-3 flex items-baseline gap-3">
              <span className="tabular-mono text-lg font-bold text-[#067647]">
                ${usdValue.toFixed(2)} USD
              </span>
              <span className="tabular-mono text-xs font-medium text-[#475467]">
                ≈ ₱{phpValue.toLocaleString("en-PH", { maximumFractionDigits: 0 })} PHP
              </span>
            </div>
          </div>

          <div className="mt-5 space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1 rounded border border-[#ABEFC6] bg-[#ECFDF3] px-2 py-0.5 text-[11px] font-medium text-[#067647]">
                <Mail className="h-3 w-3" />
                Auto-Email: sarah@northstar.co
              </span>
              <span className="inline-flex items-center gap-1 rounded border border-[#B2DDFF] bg-[#EFF8FF] px-2 py-0.5 text-[11px] font-medium text-[#175CD3]">
                <FileText className="h-3 w-3" />
                Auto-Share Google Doc
              </span>
            </div>

            <button
              type="button"
              onClick={toggleDemoShift}
              className={`inline-flex w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 text-xs font-semibold text-white transition ${
                running
                  ? "bg-[#101828] hover:bg-[#1D2939]"
                  : "bg-[#067647] hover:bg-[#05603A]"
              }`}
            >
              {running ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  End Shift &amp; Dispatch Boss Standup
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Resume Demo Shift
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right: Deliverables & Dispatch Output */}
        <div className="p-6 lg:col-span-7">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#475467]">
            Proof-of-Work Deliverables (Zero Screenshots)
          </div>
          <ul className="mt-3 space-y-2">
            {DEMO_TASKS.map((task, idx) => (
              <li key={task}>
                <label className="flex cursor-pointer items-center gap-2.5 rounded-md border border-[#E4E7EC] bg-[#F8F9FA]/60 px-3 py-2 text-xs text-[#101828]">
                  <input
                    type="checkbox"
                    checked={checked[idx]}
                    onChange={() =>
                      setChecked((prev) =>
                        prev.map((v, i) => (i === idx ? !v : v))
                      )
                    }
                    className="h-3.5 w-3.5 accent-[#067647]"
                  />
                  <span>{task}</span>
                </label>
              </li>
            ))}
          </ul>

          {dispatched ? (
            <div className="mt-4 rounded-md border border-[#ABEFC6] bg-[#ECFDF3] p-3.5 text-xs text-[#067647]">
              <div className="flex items-center gap-1.5 font-bold">
                <CheckCircle2 className="h-4 w-4" />
                Dispatched to sarah@northstar.co ✓
              </div>
              <p className="mt-1 text-[#067647]/90">
                Email delivered with verified{" "}
                <span className="font-mono underline">
                  /standup/8f3a-verified
                </span>{" "}
                link and shared Google Drive report.
              </p>
            </div>
          ) : (
            <div className="mt-4 flex items-center gap-2 rounded-md border border-[#E4E7EC] bg-[#F8F9FA] px-3.5 py-2.5 text-xs text-[#475467]">
              <Check className="h-3.5 w-3.5 text-[#067647]" />
              Click <strong className="text-[#101828]">End Shift</strong> to
              preview the 1-click automated boss standup dispatch.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
