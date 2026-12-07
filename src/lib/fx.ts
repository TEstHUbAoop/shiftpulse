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

async function fetchWithTimeout(
  url: string,
  timeoutMs = 1500
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      next: { revalidate: 21600 }, // Cache 6 hours
    });
  } finally {
    clearTimeout(timer);
  }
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
    const res = await fetchWithTimeout(
      `https://api.frankfurter.app/latest?from=${encodeURIComponent(from)}&to=${encodeURIComponent(target)}`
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
    // Instant fallback so pages never stall
  }

  const fallbackRate = target === "PHP" ? FALLBACK_RATES_TO_PHP[from] : 1;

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
  const target = to.toUpperCase();
  const today = new Date().toISOString().slice(0, 10);

  // Single batched FX call inverted from target currency (1 request instead of 4)
  try {
    const res = await fetchWithTimeout(
      `https://api.frankfurter.app/latest?from=${encodeURIComponent(target)}&to=USD,AUD,GBP,EUR`
    );

    if (res.ok) {
      const data = (await res.json()) as {
        date?: string;
        rates?: Record<string, number>;
      };

      const rates = data.rates ?? {};
      const date = data.date || today;
      const makeEntry = (cur: BillingCurrency): FxRateResult => {
        if (cur === target) {
          return { from: cur, to: target, rate: 1, source: "frankfurter", updatedAt: date };
        }
        const inv = rates[cur];
        if (typeof inv === "number" && inv > 0) {
          return {
            from: cur,
            to: target,
            rate: Number((1 / inv).toFixed(4)),
            source: "frankfurter",
            updatedAt: date,
          };
        }
        return {
          from: cur,
          to: target,
          rate: target === "PHP" ? FALLBACK_RATES_TO_PHP[cur] : 1,
          source: "fallback",
          updatedAt: date,
        };
      };

      return {
        USD: makeEntry("USD"),
        AUD: makeEntry("AUD"),
        GBP: makeEntry("GBP"),
        EUR: makeEntry("EUR"),
      };
    }
  } catch {
    // Fall back immediately
  }

  return {
    USD: { from: "USD", to: target, rate: target === "PHP" ? FALLBACK_RATES_TO_PHP.USD : 1, source: "fallback", updatedAt: today },
    AUD: { from: "AUD", to: target, rate: target === "PHP" ? FALLBACK_RATES_TO_PHP.AUD : 1, source: "fallback", updatedAt: today },
    GBP: { from: "GBP", to: target, rate: target === "PHP" ? FALLBACK_RATES_TO_PHP.GBP : 1, source: "fallback", updatedAt: today },
    EUR: { from: "EUR", to: target, rate: target === "PHP" ? FALLBACK_RATES_TO_PHP.EUR : 1, source: "fallback", updatedAt: today },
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
