"use client";

import { useEffect, useState } from "react";
import { Clock, Globe } from "lucide-react";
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

function StatusBadge({ status }: { status: WorkWindowStatus }) {
  if (status === "open") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#ABEFC6] bg-[#ECFDF3] px-2 py-0.5 text-[11px] font-semibold text-[#067647]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#067647]" />
        Open Hours
      </span>
    );
  }
  if (status === "shoulder") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#FEDF89] bg-[#FFFAEB] px-2 py-0.5 text-[11px] font-semibold text-[#B54708]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#B54708]" />
        Shoulder
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#E4E7EC] bg-[#F8F9FA] px-2 py-0.5 text-[11px] font-medium text-[#475467]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#98A2B3]" />
      After Hours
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
      className="rounded-lg border border-[#E4E7EC] bg-white"
    >
      <div className="flex items-center justify-between border-b border-[#E4E7EC] px-5 py-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#475467]">
          <Globe className="h-3.5 w-3.5 text-[#175CD3]" />
          Live Multi-Timezone Strip
        </div>
        <div className="flex items-center gap-1.5 text-xs text-[#475467]">
          <Clock className="h-3.5 w-3.5" />
          <span>Synchronized 24h Precision</span>
        </div>
      </div>

      <div className="grid grid-cols-1 divide-y divide-[#E4E7EC] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        {/* Worker Home Time */}
        <div className="bg-[#F8F9FA]/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#175CD3]">
              Home Base
            </span>
            <StatusBadge status={homeStatus} />
          </div>
          <div className="mt-2 tabular-mono text-2xl font-bold tracking-tight text-[#101828]">
            {mounted ? formatTimeInTimezone(now, homeTimezone, true) : "--:--:--"}
          </div>
          <div className="mt-1 flex items-center justify-between text-xs text-[#475467]">
            <span className="font-medium text-[#101828]">
              {getCityLabel(homeTimezone)}
            </span>
            <span>
              {mounted
                ? `${formatDayInTimezone(now, homeTimezone)} · ${getTimezoneAbbreviation(now, homeTimezone)}`
                : homeTimezone}
            </span>
          </div>
        </div>

        {/* Active Client Clocks */}
        {clients.length === 0 ? (
          <div className="col-span-1 flex items-center px-5 py-4 text-sm text-[#475467] sm:col-span-1 lg:col-span-3">
            Add your first international client in Clients to track their local
            office hours in real time alongside {getCityLabel(homeTimezone)}.
          </div>
        ) : (
          clients.slice(0, 3).map((client) => {
            const clientHour = getHourInTimezone(now, client.client_timezone);
            const status = getWorkWindowStatus(clientHour);
            return (
              <div key={client.id} className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-[#101828]">
                    {client.company_name || client.client_name}
                  </span>
                  <StatusBadge status={status} />
                </div>
                <div className="mt-2 tabular-mono text-2xl font-bold tracking-tight text-[#101828]">
                  {mounted
                    ? formatTimeInTimezone(now, client.client_timezone, true)
                    : "--:--:--"}
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-[#475467]">
                  <span>{getCityLabel(client.client_timezone)}</span>
                  <span>
                    {mounted
                      ? `${formatDayInTimezone(now, client.client_timezone)} · ${getTimezoneAbbreviation(now, client.client_timezone)}`
                      : client.client_timezone}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
