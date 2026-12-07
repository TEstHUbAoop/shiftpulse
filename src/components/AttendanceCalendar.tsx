"use client";

import { useMemo } from "react";
import { CalendarDays, CheckCircle2 } from "lucide-react";
import { formatDurationMinutes } from "@/lib/fx";

interface AttendanceShift {
  id: string;
  started_at: string;
  ended_at: string | null;
  duration_minutes: number;
  client_approved_at?: string | null;
}

interface AttendanceCalendarProps {
  shifts: AttendanceShift[];
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function AttendanceCalendar({ shifts }: AttendanceCalendarProps) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const monthName = now.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOffset = new Date(year, month, 1).getDay();

  const dailyMap = useMemo(() => {
    const map = new Map<
      number,
      { minutes: number; count: number; approved: boolean }
    >();

    for (const s of shifts) {
      const d = new Date(s.started_at);
      if (d.getFullYear() === year && d.getMonth() === month) {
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
  }, [shifts, year, month]);

  const totalDaysWorked = dailyMap.size;
  const totalMinutesThisMonth = Array.from(dailyMap.values()).reduce(
    (sum, v) => sum + v.minutes,
    0
  );

  return (
    <section className="surface-card overflow-hidden rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <CalendarDays className="h-4 w-4 text-emerald-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Monthly Attendance Calendar ({monthName})
            </h2>
            <p className="text-xs text-slate-500">
              Visual log of every day you clocked in and total hours worked.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="rounded-full bg-emerald-50 px-3 py-1 font-bold text-emerald-700 ring-1 ring-emerald-200">
            {totalDaysWorked} {totalDaysWorked === 1 ? "day" : "days"} logged
          </span>
          <span className="tabular-mono rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-800">
            {formatDurationMinutes(totalMinutesThisMonth)} total
          </span>
        </div>
      </div>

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
            <div key={`empty-${idx}`} className="h-16 rounded-xl bg-slate-50/40" />
          ))}

          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
            const info = dailyMap.get(day);
            const isToday = day === now.getDate();

            return (
              <div
                key={day}
                className={`flex h-16 flex-col justify-between rounded-xl border p-2 text-left transition ${
                  info
                    ? "border-emerald-200 bg-emerald-50/70"
                    : isToday
                      ? "border-slate-900 bg-white"
                      : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`tabular-mono text-xs font-bold ${
                      info
                        ? "text-emerald-900"
                        : isToday
                          ? "text-slate-900"
                          : "text-slate-500"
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

                {info ? (
                  <div className="tabular-mono text-[11px] font-bold text-emerald-700">
                    {formatDurationMinutes(info.minutes)}
                  </div>
                ) : (
                  <div className="text-[10px] text-slate-300">—</div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
