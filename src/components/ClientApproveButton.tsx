"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { approvePublicStandup } from "@/actions/shifts";

interface ClientApproveButtonProps {
  token: string;
  initialApprovedAt: string | null | undefined;
}

export function ClientApproveButton({
  token,
  initialApprovedAt,
}: ClientApproveButtonProps) {
  const [approvedAt, setApprovedAt] = useState<string | null>(
    initialApprovedAt ?? null
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleApprove() {
    setError(null);
    startTransition(async () => {
      const res = await approvePublicStandup(token);
      if (res.success && res.data) {
        setApprovedAt(res.data.approvedAt);
      } else {
        setError(res.error ?? "Could not record approval.");
      }
    });
  }

  if (approvedAt) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-900">
        <div className="flex items-center gap-2.5 font-semibold">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <span>Shift Approved by Client</span>
        </div>
        <span className="tabular-mono text-xs text-emerald-700">
          Verified {new Date(approvedAt).toLocaleString()}
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-5 py-4">
      <div>
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          Client Verification Sign-Off
        </div>
        <p className="mt-0.5 text-xs text-slate-600">
          Confirm the hours and proof-of-work timeline above look accurate for
          billing. No account required.
        </p>
        {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      </div>
      <button
        type="button"
        disabled={isPending}
        onClick={handleApprove}
        className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
      >
        <CheckCircle2 className="h-4 w-4" />
        {isPending ? "Approving..." : "Approve Shift"}
      </button>
    </div>
  );
}
