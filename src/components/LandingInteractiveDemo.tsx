"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  Check,
  CheckCircle2,
  Link2,
  Mail,
  Play,
  Square,
} from "lucide-react";
import { formatElapsedClock } from "@/lib/fx";

const DEMO_CHECKINS = [
  {
    time: "09:15 AM",
    note: "Cleared 28 priority Shopify fulfillment tickets",
    proof: "shopify.admin/orders",
  },
  {
    time: "11:05 AM",
    note: "Reconciled Q2 Stripe payouts in HubSpot ledger",
    proof: "docs.google.com/sheet",
  },
  {
    time: "01:30 PM",
    note: "Recorded 3-min handoff walkthrough for Melbourne ops",
    proof: "loom.com/share/handoff",
  },
];

export function LandingInteractiveDemo() {
  const [running, setRunning] = useState(true);
  const [seconds, setSeconds] = useState(16099); // 04:28:19
  const [dispatched, setDispatched] = useState(false);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [running]);

  const hourlyRate = 18;
  const usdValue = (seconds / 3600) * hourlyRate;
  const phpValue = usdValue * 58.4;

  const progress = Math.min(1, seconds / (8 * 3600));
  const circumference = 2 * Math.PI * 52;
  const dashOffset = circumference * (1 - progress);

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
    <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#0F172A] shadow-[0_28px_70px_-15px_rgba(0,0,0,0.65)]">
      {/* Top Window Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0B1120] px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-600" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-600" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-600" />
          </div>
          <span className="tabular-mono rounded-md border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] text-slate-300">
            shiftpulse.app/dashboard
          </span>
        </div>

        <div className="flex items-center gap-4 text-[11px] text-slate-300">
          <span className="tabular-mono">
            Manila <strong className="text-white">21:30</strong>
          </span>
          <span className="text-white/20">|</span>
          <span className="inline-flex items-center gap-1.5 tabular-mono">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            New York <strong className="text-white">09:30</strong>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Captivating Circular Timer */}
        <div className="flex flex-col justify-between border-b border-white/10 p-6 sm:p-8 lg:col-span-5 lg:border-b-0 lg:border-r">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span className="font-semibold text-white">
                Northstar Commerce LLC
              </span>
              <span className="tabular-mono text-slate-400">$18.00 / hr</span>
            </div>

            <div className="mt-6 flex items-center gap-5">
              <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
                <svg className="h-28 w-28 -rotate-90" viewBox="0 0 120 120">
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    stroke="rgba(255,255,255,0.1)"
                    strokeWidth="7"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    stroke="#34D399"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    className="transition-all duration-700"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="tabular-mono text-base font-bold text-white">
                    3
                  </span>
                  <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    Pulses
                  </span>
                </div>
              </div>

              <div>
                <div className="tabular-mono text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  {formatElapsedClock(seconds)}
                </div>
                <div className="mt-2 flex flex-col gap-0.5">
                  <span className="tabular-mono text-sm font-semibold text-emerald-400">
                    ${usdValue.toFixed(2)} USD earned
                  </span>
                  <span className="tabular-mono text-xs text-slate-400">
                    Approx. ₱
                    {phpValue.toLocaleString("en-PH", {
                      maximumFractionDigits: 0,
                    })}{" "}
                    PHP
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-7 space-y-3 border-t border-white/10 pt-5">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Mail className="h-3.5 w-3.5 text-emerald-400" />
              <span>
                Auto-sends verified timeline to{" "}
                <strong className="text-white">sarah@northstar.co</strong>
              </span>
            </div>

            <button
              type="button"
              onClick={toggleDemoShift}
              className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold transition ${
                running
                  ? "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                  : "bg-white text-slate-900 hover:bg-slate-100"
              }`}
            >
              {running ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  End Shift &amp; Preview Client Report
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Resume Live Timer
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right: Crisp White Verified Pulse Check-in Timeline */}
        <div className="bg-white p-6 text-slate-900 sm:p-8 lg:col-span-7">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
              <Activity className="h-4 w-4 text-emerald-600" />
              Verified Pulse Check-in Timeline
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
              100% Active Proof
            </span>
          </div>

          <ol className="mt-4 space-y-2.5 border-l-2 border-emerald-500/40 pl-4">
            {DEMO_CHECKINS.map((item) => (
              <li
                key={item.time}
                className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="tabular-mono text-[11px] font-bold text-emerald-700">
                    {item.time}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700">
                    <Link2 className="h-3 w-3" />
                    {item.proof}
                  </span>
                </div>
                <p className="mt-1 text-[13px] font-medium text-slate-900">
                  {item.note}
                </p>
              </li>
            ))}
          </ol>

          {dispatched ? (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                Report delivered to sarah@northstar.co with 1-Click Client
                Approve
              </div>
              <p className="mt-1 leading-relaxed text-emerald-800">
                Your client sees every timestamped check-in, opens your proof
                links, and clicks Approve Shift without creating an account.
              </p>
            </div>
          ) : (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
              <Check className="h-3.5 w-3.5 text-emerald-600" />
              <span>
                Click{" "}
                <strong className="font-semibold text-slate-900">
                  End Shift
                </strong>{" "}
                on the left to preview what your client receives.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
