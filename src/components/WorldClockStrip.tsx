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
      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-400">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        Office hours
      </span>
    );
  }
  if (status === "shoulder") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-400">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
        Shoulder
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
      <span className="h-1.5 w-1.5 rounded-full bg-slate-600" />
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
      className="surface-card overflow-hidden rounded-xl"
    >
      <div className="grid grid-cols-1 divide-y divide-white/[0.08] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        <div className="bg-[#0D1119] px-5 py-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
              Home · {getCityLabel(homeTimezone)}
            </span>
            <StatusIndicator status={homeStatus} />
          </div>
          <div className="mt-2 tabular-mono text-[22px] font-semibold tracking-tight text-white">
            {mounted ? formatTimeInTimezone(now, homeTimezone, true) : "--:--:--"}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {mounted
              ? `${formatDayInTimezone(now, homeTimezone)} · ${getTimezoneAbbreviation(now, homeTimezone)}`
              : homeTimezone}
          </div>
        </div>

        {clients.length === 0 ? (
          <div className="flex items-center px-5 py-4 text-xs text-slate-400 sm:col-span-1 lg:col-span-3">
            Client local clocks appear here automatically once you add a client
            timezone.
          </div>
        ) : (
          clients.slice(0, 3).map((client) => {
            const clientHour = getHourInTimezone(now, client.client_timezone);
            const status = getWorkWindowStatus(clientHour);
            return (
              <div key={client.id} className="bg-[#11151F] px-5 py-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                    {client.company_name || client.client_name}
                  </span>
                  <StatusIndicator status={status} />
                </div>
                <div className="mt-2 tabular-mono text-[22px] font-semibold tracking-tight text-white">
                  {mounted
                    ? formatTimeInTimezone(now, client.client_timezone, true)
                    : "--:--:--"}
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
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
