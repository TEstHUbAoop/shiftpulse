export type WorkWindowStatus = "open" | "shoulder" | "after_hours";

export interface TimezoneOption {
  value: string;
  label: string;
  city: string;
  region: string;
}

export const COMMON_TIMEZONES: TimezoneOption[] = [
  { value: "Asia/Manila", label: "Manila (PHT)", city: "Manila", region: "PH" },
  {
    value: "America/New_York",
    label: "New York (EST/EDT)",
    city: "New York",
    region: "US East",
  },
  {
    value: "America/Chicago",
    label: "Chicago (CST/CDT)",
    city: "Chicago",
    region: "US Central",
  },
  {
    value: "America/Los_Angeles",
    label: "Los Angeles (PST/PDT)",
    city: "Los Angeles",
    region: "US West",
  },
  {
    value: "Europe/London",
    label: "London (GMT/BST)",
    city: "London",
    region: "UK",
  },
  {
    value: "Europe/Berlin",
    label: "Berlin (CET/CEST)",
    city: "Berlin",
    region: "EU",
  },
  {
    value: "Australia/Melbourne",
    label: "Melbourne (AEST/AEDT)",
    city: "Melbourne",
    region: "AU",
  },
  {
    value: "Australia/Sydney",
    label: "Sydney (AEST/AEDT)",
    city: "Sydney",
    region: "AU",
  },
  {
    value: "Asia/Singapore",
    label: "Singapore (SGT)",
    city: "Singapore",
    region: "SG",
  },
];

export function getHourInTimezone(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    hour12: false,
  }).formatToParts(date);
  const hourStr = parts.find((p) => p.type === "hour")?.value ?? "0";
  const parsed = Number.parseInt(hourStr, 10);
  return parsed === 24 ? 0 : parsed;
}

export function getWorkWindowStatus(hour: number): WorkWindowStatus {
  if (hour >= 9 && hour < 17) return "open";
  if ((hour >= 7 && hour < 9) || (hour >= 17 && hour < 20)) return "shoulder";
  return "after_hours";
}

export function formatTimeInTimezone(
  date: Date,
  timeZone: string,
  includeSeconds = true
): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    ...(includeSeconds ? { second: "2-digit" } : {}),
    hour12: false,
  }).format(date);
}

export function formatShortTimeInTimezone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatDayInTimezone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function getTimezoneAbbreviation(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "short",
  }).formatToParts(date);
  return parts.find((p) => p.type === "timeZoneName")?.value ?? timeZone;
}

export function getCityLabel(timeZone: string): string {
  const found = COMMON_TIMEZONES.find((t) => t.value === timeZone);
  if (found) return found.city;
  const segments = timeZone.split("/");
  return segments[segments.length - 1].replace(/_/g, " ");
}

/**
 * Generates 24 Date objects anchored to today's 00:00..23:00 in the base timezone
 * so columns align cleanly to the worker's 24-hour day.
 */
export function build24HourSlots(baseTimezone: string): Date[] {
  const now = new Date();
  const baseDateStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: baseTimezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

  // Determine current offset of baseTimezone relative to UTC
  const utcDate = new Date(`${baseDateStr}T00:00:00Z`);
  const tzParts = new Intl.DateTimeFormat("en-US", {
    timeZone: baseTimezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(utcDate);

  const getPart = (type: string) =>
    Number.parseInt(tzParts.find((p) => p.type === type)?.value ?? "0", 10);
  const renderedAsUtc = Date.UTC(
    getPart("year"),
    getPart("month") - 1,
    getPart("day"),
    getPart("hour") === 24 ? 0 : getPart("hour"),
    getPart("minute")
  );
  const offsetMs = renderedAsUtc - utcDate.getTime();
  const midnightInBaseMs = utcDate.getTime() - offsetMs;

  return Array.from({ length: 24 }, (_, hour) => new Date(midnightInBaseMs + hour * 3600_000));
}
