"use client";

import { useMemo, useState, useTransition } from "react";
import {
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  X,
} from "lucide-react";
import {
  deleteDayStatus,
  upsertDayStatus,
  type DayStatusType,
} from "@/actions/calendar";
import { formatDurationMinutes } from "@/lib/fx";

export interface AttendanceShift {
  id: string;
  started_at: string;
  ended_at: string | null;
  duration_minutes: number;
  client_approved_at?: string | null;
}

export interface DayStatusRecord {
  day_date: string; // YYYY-MM-DD
  status: DayStatusType;
  note: string | null;
}

interface AttendanceCalendarProps {
  shifts: AttendanceShift[];
  initialDayStatuses: DayStatusRecord[];
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const STATUS_META: Record<
  DayStatusType,
  { label: string; short: string; badgeClass: string; cellClass: string }
> = {
  day_off: {
    label: "Day Off / Rest Day",
    short: "Day Off",
    badgeClass: "bg-slate-200 text-slate-800",
    cellClass: "border-slate-300 bg-slate-100/80",
  },
  holiday: {
    label: "Holiday (PH / Client)",
    short: "Holiday",
    badgeClass: "bg-amber-100 text-amber-800",
    cellClass: "border-amber-200 bg-amber-50/80",
  },
  half_day: {
    label: "Half Day",
    short: "Half Day",
    badgeClass: "bg-sky-100 text-sky-800",
    cellClass: "border-sky-200 bg-sky-50/80",
  },
  pto: {
    label: "PTO / Sick Leave",
    short: "Leave",
    badgeClass: "bg-rose-100 text-rose-800",
    cellClass: "border-rose-200 bg-rose-50/80",
  },
};

function toDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function AttendanceCalendar({
  shifts,
  initialDayStatuses,
}: AttendanceCalendarProps) {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [statuses, setStatuses] = useState<DayStatusRecord[]>(initialDayStatuses);
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<DayStatusType>("day_off");
  const [draftNote, setDraftNote] = useState("");
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [isPending, startTransition] = useTransition();

  const viewDate = new Date(viewYear, viewMonth, 1);
  const monthName = viewDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOffset = viewDate.getDay();

  const statusMap = useMemo(() => {
    const map = new Map<string, DayStatusRecord>();
    for (const s of statuses) {
      map.set(s.day_date, s);
    }
    return map;
  }, [statuses]);

  const dailyShiftsMap = useMemo(() => {
    const map = new Map<
      number,
      { minutes: number; count: number; approved: boolean }
    >();

    for (const s of shifts) {
      const d = new Date(s.started_at);
      if (d.getFullYear() === viewYear && d.getMonth() === viewMonth) {
        const day = d.getDate();
        const prev = map.get(day) ?? { minutes: 0, count: 0, approved: false };
        map.set(day, {
          minutes: prev.minutes + (s.duration_minutes || 0),
          count: prev.count + 1,
          approved: prev.approved || Boolean(s.client_approved_at),
        });
      }
    }
    return map;
  }, [shifts, viewYear, viewMonth]);

  const totalDaysWorked = dailyShiftsMap.size;
  const totalMinutesThisMonth = Array.from(dailyShiftsMap.values()).reduce(
    (sum, v) => sum + v.minutes,
    0
  );

  function goPrevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
    setSelectedDayKey(null);
  }

  function goNextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
    setSelectedDayKey(null);
  }

  function goToday() {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDayKey(null);
  }

  function openDayEditor(day: number) {
    const key = toDateKey(viewYear, viewMonth, day);
    const existing = statusMap.get(key);
    setSelectedDayKey(key);
    setDraftStatus(existing?.status ?? "day_off");
    setDraftNote(existing?.note ?? "");
  }

  function handleSaveDayStatus(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDayKey) return;

    startTransition(async () => {
      const res = await upsertDayStatus({
        dayDate: selectedDayKey,
        status: draftStatus,
        note: draftNote,
      });
      if (res.success) {
        setStatuses((prev) => [
          ...prev.filter((s) => s.day_date !== selectedDayKey),
          {
            day_date: selectedDayKey,
            status: draftStatus,
            note: draftNote.trim() || null,
          },
        ]);
        setSelectedDayKey(null);
      }
    });
  }

  function handleClearDayStatus() {
    if (!selectedDayKey) return;
    startTransition(async () => {
      const res = await deleteDayStatus(selectedDayKey);
      if (res.success) {
        setStatuses((prev) => prev.filter((s) => s.day_date !== selectedDayKey));
        setSelectedDayKey(null);
      }
    });
  }

  async function handleCopyAvailability() {
    const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}`;
    const monthMarks = statuses
      .filter((s) => s.day_date.startsWith(monthPrefix))
      .sort((a, b) => a.day_date.localeCompare(b.day_date));

    const lines = [
      `Availability & Schedule Notice (${monthName})`,
      `• Days logged so far: ${totalDaysWorked} (${formatDurationMinutes(totalMinutesThisMonth)})`,
      ...(monthMarks.length > 0
        ? [
            `• Marked Days Off / Holidays / Half-Days:`,
            ...monthMarks.map(
              (m) =>
                `  - ${m.day_date}: ${STATUS_META[m.status].short}${m.note ? ` (${m.note})` : ""}`
            ),
          ]
        : [`• No planned holidays or days off marked for ${monthName}.`]),
    ];

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2500);
    } catch {
      // ignore
    }
  }

  return (
    <section className="surface-card overflow-hidden rounded-2xl">
      {/* Header with Month Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F172A] text-emerald-400">
            <CalendarDays className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">{monthName}</h2>
            <p className="text-xs text-slate-500">
              Click any date to mark Day Off, Holiday, Half Day, or Leave.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={goPrevMonth}
              className="rounded-lg p-1.5 text-slate-600 transition hover:bg-white hover:text-slate-900"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={goToday}
              className="px-2.5 py-1 text-xs font-semibold text-slate-700 hover:text-slate-950"
            >
              Today
            </button>
            <button
              type="button"
              onClick={goNextMonth}
              className="rounded-lg p-1.5 text-slate-600 transition hover:bg-white hover:text-slate-900"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyAvailability}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            {copiedNotice ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Copied Schedule
              </>
            ) : (
              <>
                <ClipboardCopy className="h-3.5 w-3.5" />
                Copy for Client
              </>
            )}
          </button>
        </div>
      </div>

      {/* Legend & Monthly Stats */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-6 py-2.5 text-[11px]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-200 ring-1 ring-emerald-400" />
            Worked
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
            <span className="h-2.5 w-2.5 rounded-sm bg-slate-200 ring-1 ring-slate-400" />
            Day Off
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-100 ring-1 ring-amber-400" />
            Holiday
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-sky-700">
            <span className="h-2.5 w-2.5 rounded-sm bg-sky-100 ring-1 ring-sky-400" />
            Half Day
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-100 ring-1 ring-rose-400" />
            Leave / PTO
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700 ring-1 ring-emerald-200">
            {totalDaysWorked} {totalDaysWorked === 1 ? "day" : "days"} logged
          </span>
          <span className="tabular-mono rounded-full bg-white px-2.5 py-0.5 font-semibold text-slate-800 ring-1 ring-slate-200">
            {formatDurationMinutes(totalMinutesThisMonth)}
          </span>
        </div>
      </div>

      {/* Inline Day Status Editor Bar */}
      {selectedDayKey && (
        <form
          onSubmit={handleSaveDayStatus}
          className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#0F172A] px-6 py-3.5 text-white"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="tabular-mono rounded-md bg-white/10 px-2.5 py-1 text-xs font-bold text-emerald-300">
              {selectedDayKey}
            </span>
            <select
              value={draftStatus}
              onChange={(e) => setDraftStatus(e.target.value as DayStatusType)}
              className="rounded-lg border border-white/15 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-white outline-none"
            >
              <option value="day_off">Day Off / Rest Day</option>
              <option value="holiday">Holiday (PH / Client)</option>
              <option value="half_day">Half Day</option>
              <option value="pto">PTO / Sick Leave</option>
            </select>
            <input
              type="text"
              value={draftNote}
              onChange={(e) => setDraftNote(e.target.value)}
              placeholder="Optional note (e.g., US Thanksgiving)"
              className="w-56 rounded-lg border border-white/15 bg-slate-800 px-3 py-1.5 text-xs text-white placeholder:text-slate-400 outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            {statusMap.has(selectedDayKey) && (
              <button
                type="button"
                disabled={isPending}
                onClick={handleClearDayStatus}
                className="rounded-lg border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/10"
              >
                Clear Day
              </button>
            )}
            <button
              type="submit"
              disabled={isPending}
              className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {isPending ? "Saving..." : "Save Day"}
            </button>
            <button
              type="button"
              onClick={() => setSelectedDayKey(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="Close day editor"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </form>
      )}

      {/* Calendar Grid */}
      <div className="p-5">
        <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-bold uppercase tracking-wider text-slate-400">
          {WEEKDAYS.map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        <div className="mt-2 grid grid-cols-7 gap-2">
          {Array.from({ length: firstDayOffset }).map((_, idx) => (
            <div key={`empty-${idx}`} className="h-20 rounded-xl bg-slate-50/40" />
          ))}

          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
            const key = toDateKey(viewYear, viewMonth, day);
            const info = dailyShiftsMap.get(day);
            const dayMark = statusMap.get(key);
            const isToday =
              day === today.getDate() &&
              viewMonth === today.getMonth() &&
              viewYear === today.getFullYear();
            const isSelected = selectedDayKey === key;

            let cellStyle = "border-slate-200 bg-white hover:border-slate-400";
            if (dayMark) {
              cellStyle = STATUS_META[dayMark.status].cellClass;
            } else if (info) {
              cellStyle = "border-emerald-200 bg-emerald-50/70";
            }

            return (
              <button
                key={day}
                type="button"
                onClick={() => openDayEditor(day)}
                className={`flex h-20 flex-col justify-between rounded-xl border p-2 text-left transition ${cellStyle} ${
                  isSelected
                    ? "ring-2 ring-[#0F172A]"
                    : isToday
                      ? "ring-1 ring-slate-900"
                      : ""
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className={`tabular-mono text-xs font-bold ${
                      isToday
                        ? "rounded bg-[#0F172A] px-1.5 py-0.5 text-[11px] text-white"
                        : "text-slate-700"
                    }`}
                  >
                    {day}
                  </span>
                  {info?.approved && (
                    <CheckCircle2
                      className="h-3.5 w-3.5 text-emerald-600"
                      aria-label="Client approved"
                    />
                  )}
                </div>

                <div className="w-full space-y-0.5">
                  {dayMark && (
                    <span
                      className={`inline-block max-w-full truncate rounded px-1.5 py-0.5 text-[10px] font-bold ${STATUS_META[dayMark.status].badgeClass}`}
                    >
                      {dayMark.note || STATUS_META[dayMark.status].short}
                    </span>
                  )}
                  {info && (
                    <div className="tabular-mono text-[11px] font-bold text-emerald-700">
                      {formatDurationMinutes(info.minutes)}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
