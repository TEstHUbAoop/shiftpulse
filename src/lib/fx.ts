import type { BillingCurrency, RateType } from "@/types/database";

const FALLBACK_RATES_TO_PHP: Record<BillingCurrency, number> = {
  USD: 58.4,
  AUD: 37.85,
  GBP: 74.2,
  EUR: 63.1,
};

export interface FxRateResult {
  from: BillingCurrency;
  to: string;
  rate: number;
  source: "frankfurter" | "fallback";
  updatedAt: string;
}

export async function getFxRate(
  from: BillingCurrency,
  to: string = "PHP"
): Promise<FxRateResult> {
  const target = to.toUpperCase();
  if (from === target) {
    return {
      from,
      to: target,
      rate: 1,
      source: "frankfurter",
      updatedAt: new Date().toISOString().slice(0, 10),
    };
  }

  try {
    const res = await fetch(
      `https://api.frankfurter.app/latest?from=${encodeURIComponent(from)}&to=${encodeURIComponent(target)}`,
      { next: { revalidate: 3600 } }
    );

    if (!res.ok) {
      throw new Error(`FX API HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      date?: string;
      rates?: Record<string, number>;
    };

    const rate = data.rates?.[target];
    if (typeof rate === "number" && rate > 0) {
      return {
        from,
        to: target,
        rate: Number(rate.toFixed(4)),
        source: "frankfurter",
        updatedAt: data.date || new Date().toISOString().slice(0, 10),
      };
    }
  } catch {
    // Gracefully fall back to curated reference rates
  }

  const fallbackRate =
    target === "PHP" ? FALLBACK_RATES_TO_PHP[from] : 1;

  return {
    from,
    to: target,
    rate: fallbackRate,
    source: "fallback",
    updatedAt: new Date().toISOString().slice(0, 10),
  };
}

export async function getAllFxRates(
  to: string = "PHP"
): Promise<Record<BillingCurrency, FxRateResult>> {
  const currencies: BillingCurrency[] = ["USD", "AUD", "GBP", "EUR"];
  const results = await Promise.all(currencies.map((c) => getFxRate(c, to)));
  return {
    USD: results[0],
    AUD: results[1],
    GBP: results[2],
    EUR: results[3],
  };
}

export function formatCurrency(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function formatDurationMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function formatElapsedClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, "0")).join(":");
}

export function formatRateUnit(rateType: RateType = "hourly"): string {
  switch (rateType) {
    case "daily":
      return "/day";
    case "biweekly":
      return "/15d";
    case "monthly":
      return "/mo";
    default:
      return "/hr";
  }
}

/**
 * Computes billable amount for a shift given the client's billing rate type.
 * - hourly: (minutes / 60) * rate
 * - daily: flat rate per shift (assuming 1 shift = 1 workday)
 * - biweekly: prorated across 10 standard workdays (80h) per 15-day cutoff
 * - monthly: prorated across 20 standard workdays (160h) per month
 */
export function calculateShiftBillable(
  durationMinutes: number,
  rate: number,
  rateType: RateType = "hourly"
): number {
  const hours = Math.max(0, durationMinutes) / 60;
  switch (rateType) {
    case "daily":
      return Number(rate.toFixed(2));
    case "biweekly":
      return Number(((hours / 80) * rate).toFixed(2));
    case "monthly":
      return Number(((hours / 160) * rate).toFixed(2));
    default:
      return Number((hours * rate).toFixed(2));
  }
}
