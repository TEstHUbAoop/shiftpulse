"use client";

import { useEffect, useState } from "react";
import {
  formatDayInTimezone,
  formatTimeInTimezone,
  getCityLabel,
  getHourInTimezone,
  getTimezoneAbbreviation,
  getWorkWindowStatus,
  type WorkWindowStatus,
} from "@/lib/timezones";
import type { Client } from "@/types/database";

interface WorldClockStripProps {
  homeTimezone: string;
  clients: Pick<Client, "id" | "client_name" | "company_name" | "client_timezone">[];
}

function StatusIndicator({ status }: { status: WorkWindowStatus }) {
  if (status === "open") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Office hours
      </span>
    );
  }
  if (status === "shoulder") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        Shoulder
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
      <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
      Off hours
    </span>
  );
}

export function WorldClockStrip({
  homeTimezone,
  clients,
}: WorldClockStripProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const homeHour = getHourInTimezone(now, homeTimezone);
  const homeStatus = getWorkWindowStatus(homeHour);

  return (
    <section
      aria-label="Live Multi-Timezone World Clocks"
      className="surface-card overflow-hidden rounded-2xl"
    >
      <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        <div className="bg-slate-50/80 px-5 py-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
              Home · {getCityLabel(homeTimezone)}
            </span>
            <StatusIndicator status={homeStatus} />
          </div>
          <div className="mt-2 tabular-mono text-[22px] font-bold tracking-tight text-slate-900">
            {mounted ? formatTimeInTimezone(now, homeTimezone, true) : "--:--:--"}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {mounted
              ? `${formatDayInTimezone(now, homeTimezone)} · ${getTimezoneAbbreviation(now, homeTimezone)}`
              : homeTimezone}
          </div>
        </div>

        {clients.length === 0 ? (
          <div className="flex items-center px-5 py-4 text-xs text-slate-500 sm:col-span-1 lg:col-span-3">
            Client local clocks appear here automatically once you add a client
            timezone.
          </div>
        ) : (
          clients.slice(0, 3).map((client) => {
            const clientHour = getHourInTimezone(now, client.client_timezone);
            const status = getWorkWindowStatus(clientHour);
            return (
              <div key={client.id} className="bg-white px-5 py-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] font-bold uppercase tracking-wider text-slate-700">
                    {client.company_name || client.client_name}
                  </span>
                  <StatusIndicator status={status} />
                </div>
                <div className="mt-2 tabular-mono text-[22px] font-bold tracking-tight text-slate-900">
                  {mounted
                    ? formatTimeInTimezone(now, client.client_timezone, true)
                    : "--:--:--"}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {getCityLabel(client.client_timezone)} ·{" "}
                  {mounted
                    ? `${formatDayInTimezone(now, client.client_timezone)} · ${getTimezoneAbbreviation(now, client.client_timezone)}`
                    : client.client_timezone}
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
