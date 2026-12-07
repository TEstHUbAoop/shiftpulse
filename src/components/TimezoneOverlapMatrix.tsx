"use client";

import { useMemo, useState } from "react";
import { Check, ClipboardCopy, Globe, Plus, X } from "lucide-react";
import {
  build24HourSlots,
  COMMON_TIMEZONES,
  formatShortTimeInTimezone,
  getCityLabel,
  getHourInTimezone,
  getTimezoneAbbreviation,
  getWorkWindowStatus,
} from "@/lib/timezones";

interface TimezoneRow {
  id: string;
  label: string;
  timeZone: string;
  isHome?: boolean;
}

interface TimezoneOverlapMatrixProps {
  homeTimezone: string;
  clientTimezones: { id: string; label: string; timeZone: string }[];
}

const DEFAULT_FALLBACK_ZONES = [
  { id: "ny", label: "New York (US East)", timeZone: "America/New_York" },
  { id: "la", label: "Los Angeles (US West)", timeZone: "America/Los_Angeles" },
  { id: "mel", label: "Melbourne (AU)", timeZone: "Australia/Melbourne" },
  { id: "lon", label: "London (UK)", timeZone: "Europe/London" },
];

export function TimezoneOverlapMatrix({
  homeTimezone,
  clientTimezones,
}: TimezoneOverlapMatrixProps) {
  const initialRows: TimezoneRow[] = useMemo(() => {
    const base: TimezoneRow[] = [
      {
        id: "home",
        label: `${getCityLabel(homeTimezone)} (Home)`,
        timeZone: homeTimezone,
        isHome: true,
      },
    ];
    const uniqueZones = new Set<string>([homeTimezone]);
    const source =
      clientTimezones.length > 0 ? clientTimezones : DEFAULT_FALLBACK_ZONES;

    for (const item of source) {
      if (base.length >= 5) break;
      if (!uniqueZones.has(item.timeZone)) {
        uniqueZones.add(item.timeZone);
        base.push(item);
      }
    }
    return base;
  }, [homeTimezone, clientTimezones]);

  const [rows, setRows] = useState<TimezoneRow[]>(initialRows);
  const [selectedSlotIndex, setSelectedSlotIndex] = useState<number | null>(null);
  const [copiedBanner, setCopiedBanner] = useState<string | null>(null);
  const [zoneToAdd, setZoneToAdd] = useState("America/New_York");

  const slots = useMemo(() => build24HourSlots(homeTimezone), [homeTimezone]);

  // Identify columns where home + at least one client are simultaneously in Open Hours (9-17)
  const overlapSlotIndexes = useMemo(() => {
    const set = new Set<number>();
    slots.forEach((slotDate, idx) => {
      const homeHour = getHourInTimezone(slotDate, homeTimezone);
      if (getWorkWindowStatus(homeHour) !== "open") return;
      const clientRows = rows.filter((r) => !r.isHome);
      if (clientRows.length === 0) return;
      const anyClientOpen = clientRows.some(
        (r) => getWorkWindowStatus(getHourInTimezone(slotDate, r.timeZone)) === "open"
      );
      if (anyClientOpen) set.add(idx);
    });
    return set;
  }, [slots, rows, homeTimezone]);

  async function handleSelectSlot(slotIndex: number) {
    setSelectedSlotIndex(slotIndex);
    const slotDate = slots[slotIndex];
    const lines = [
      `Proposed Sync Window (via ShiftPulse):`,
      ...rows.map((r) => {
        const short = formatShortTimeInTimezone(slotDate, r.timeZone);
        const abbr = getTimezoneAbbreviation(slotDate, r.timeZone);
        return `• ${r.label}: ${short} ${abbr}`;
      }),
    ];
    const proposal = lines.join("\n");

    try {
      await navigator.clipboard.writeText(proposal);
      setCopiedBanner(
        `Copied multi-timezone meeting invite for ${formatShortTimeInTimezone(slotDate, homeTimezone)} ${getCityLabel(homeTimezone)}.`
      );
      setTimeout(() => setCopiedBanner(null), 3500);
    } catch {
      setCopiedBanner("Selected slot — copy the preview below.");
    }
  }

  function handleAddZone() {
    if (rows.length >= 5) return;
    if (rows.some((r) => r.timeZone === zoneToAdd)) return;
    const opt = COMMON_TIMEZONES.find((z) => z.value === zoneToAdd);
    setRows((prev) => [
      ...prev,
      {
        id: `tz-${Date.now()}`,
        label: opt ? `${opt.city} (${opt.region})` : getCityLabel(zoneToAdd),
        timeZone: zoneToAdd,
      },
    ]);
  }

  function handleRemoveZone(id: string) {
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  const selectedDate =
    selectedSlotIndex !== null ? slots[selectedSlotIndex] : null;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E4E7EC] bg-white px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#067647]">
            <span className="h-2.5 w-2.5 rounded-sm border border-[#ABEFC6] bg-[#ECFDF3]" />
            Open Hours (9AM–5PM)
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[#B54708]">
            <span className="h-2.5 w-2.5 rounded-sm border border-[#FEDF89] bg-[#FFFAEB]" />
            Shoulder (7–9AM, 5–8PM)
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[#475467]">
            <span className="h-2.5 w-2.5 rounded-sm border border-[#E4E7EC] bg-[#F8F9FA]" />
            After Hours
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#175CD3]">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#067647]" />
            Golden Overlap Column
          </span>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={zoneToAdd}
            onChange={(e) => setZoneToAdd(e.target.value)}
            disabled={rows.length >= 5}
            aria-label="Add timezone to matrix"
            className="rounded-md border border-[#E4E7EC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#101828] outline-none focus:border-[#101828] disabled:opacity-50"
          >
            {COMMON_TIMEZONES.map((z) => (
              <option key={z.value} value={z.value}>
                {z.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleAddZone}
            disabled={rows.length >= 5}
            className="inline-flex items-center gap-1 rounded-md bg-[#101828] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1D2939] disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Zone ({rows.length - 1}/4)
          </button>
        </div>
      </div>

      {copiedBanner && (
        <div className="flex items-center gap-2 rounded-md border border-[#ABEFC6] bg-[#ECFDF3] px-4 py-2.5 text-sm font-medium text-[#067647]">
          <Check className="h-4 w-4 shrink-0" />
          <span>{copiedBanner}</span>
        </div>
      )}

      {/* 24-Hour Matrix Grid */}
      <div className="overflow-x-auto rounded-lg border border-[#E4E7EC] bg-white">
        <table className="w-full min-w-[960px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#E4E7EC] bg-[#F8F9FA]">
              <th className="sticky left-0 z-10 w-48 border-r border-[#E4E7EC] bg-[#F8F9FA] px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#475467]">
                <div className="flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-[#175CD3]" />
                  Timezone
                </div>
              </th>
              {slots.map((slotDate, idx) => {
                const isOverlap = overlapSlotIndexes.has(idx);
                const isSelected = selectedSlotIndex === idx;
                return (
                  <th
                    key={idx}
                    className={`border-r border-[#E4E7EC] p-0 text-center last:border-r-0 ${
                      isSelected
                        ? "bg-[#101828] text-white"
                        : isOverlap
                          ? "bg-[#ECFDF3] text-[#067647]"
                          : "text-[#475467]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectSlot(idx)}
                      title="Click to copy meeting proposal for this hour"
                      className="tabular-mono flex w-full flex-col items-center py-2.5 text-[11px] font-semibold transition hover:bg-[#101828]/5"
                    >
                      <span>{String(idx).padStart(2, "0")}</span>
                      {isOverlap && !isSelected && (
                        <span className="mt-0.5 h-1 w-3 rounded-full bg-[#067647]" />
                      )}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="sticky left-0 z-10 border-r border-[#E4E7EC] bg-white px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-[#101828]">
                        {row.label}
                      </div>
                      <div className="tabular-mono text-[11px] text-[#475467]">
                        {row.timeZone}
                      </div>
                    </div>
                    {!row.isHome && (
                      <button
                        type="button"
                        onClick={() => handleRemoveZone(row.id)}
                        className="rounded p-1 text-[#98A2B3] hover:bg-[#F8F9FA] hover:text-[#101828]"
                        aria-label={`Remove ${row.label}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </td>

                {slots.map((slotDate, idx) => {
                  const hour = getHourInTimezone(slotDate, row.timeZone);
                  const status = getWorkWindowStatus(hour);
                  const isSelected = selectedSlotIndex === idx;

                  let cellClasses = "bg-[#F8F9FA] text-[#667085]";
                  if (status === "open") {
                    cellClasses = "bg-[#ECFDF3] text-[#067647] font-semibold";
                  } else if (status === "shoulder") {
                    cellClasses = "bg-[#FFFAEB] text-[#B54708] font-medium";
                  }

                  return (
                    <td
                      key={idx}
                      className={`border-r border-[#E4E7EC] p-0 text-center last:border-r-0 ${
                        isSelected ? "ring-2 ring-inset ring-[#101828]" : ""
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectSlot(idx)}
                        className={`tabular-mono block w-full py-3.5 text-xs transition hover:brightness-95 ${cellClasses}`}
                      >
                        {String(hour).padStart(2, "0")}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Selected Column Proposal Preview */}
      {selectedDate && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#E4E7EC] bg-white px-5 py-4">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#475467]">
              Selected Slot:
            </span>
            {rows.map((r) => (
              <span
                key={r.id}
                className="tabular-mono rounded-md border border-[#E4E7EC] bg-[#F8F9FA] px-2.5 py-1 text-xs font-medium text-[#101828]"
              >
                {r.label.split(" ")[0]}:{" "}
                {formatShortTimeInTimezone(selectedDate, r.timeZone)}{" "}
                {getTimezoneAbbreviation(selectedDate, r.timeZone)}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              selectedSlotIndex !== null && handleSelectSlot(selectedSlotIndex)
            }
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#101828] hover:bg-[#F8F9FA]"
          >
            <ClipboardCopy className="h-3.5 w-3.5" />
            Copy Proposal
          </button>
        </div>
      )}
    </div>
  );
}
