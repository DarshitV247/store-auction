"use client";

import { useSyncExternalStore } from "react";

import { COUNTRY_CURRENCY, DISPLAY_OPTIONS, displayRegion, minorDigits } from "@/lib/currency/currencies";

// The visitor's display currency. Every amount on Provenix is stored in USD; pages show it in HKD
// for Hong Kong and in USD for everyone else (Kevin, Q71), as picked in the header or footer
// (remembered in this browser, first guessed from the browser's language), using the rates from
// /api/v1/public/currencies. Plain functions (formatMoney, toUsd) read the current
// choice; components call useCurrency() so they re-render when it changes.

const KEY = "provenix:currency";

export type CurrencyState = {
  /** "HK" or "INTL" (see DISPLAY_OPTIONS). */
  country: string;
  currency: string;
  /** Units of `currency` per USD. */
  rate: number;
  rates: Record<string, number>;
  ready: boolean;
};

const USD_STATE: CurrencyState = { country: "INTL", currency: "USD", rate: 1, rates: { USD: 1 }, ready: false };

let state: CurrencyState = USD_STATE;
const listeners = new Set<() => void>();

function emit(next: CurrencyState) {
  state = next;
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function withRates(country: string, rates: Record<string, number>, ready: boolean): CurrencyState {
  const region = displayRegion(country);
  const currency = DISPLAY_OPTIONS.find((o) => o.country === region)?.currency ?? "USD";
  // A currency without a current rate is shown in USD rather than wrongly.
  const rate = rates[currency];
  return rate
    ? { country: region, currency, rate, rates, ready }
    : { country: region, currency: "USD", rate: 1, rates, ready };
}

/** The country this browser is in, from its language setting ("en-IN" -> IN), else US. */
function guessCountry(): string {
  try {
    const region = new Intl.Locale(navigator.language).maximize().region;
    if (region && region in COUNTRY_CURRENCY) return region;
  } catch {
    // Unknown locale: fall through.
  }
  return "US";
}

let booted = false;

/** Restores the remembered choice (or guesses one) and loads the rates. Safe to call many times. */
export async function bootCurrency(): Promise<void> {
  if (booted || typeof window === "undefined") return;
  booted = true;
  let saved: { country?: string } | null = null;
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    saved = null;
  }
  const country = saved?.country ?? guessCountry();
  try {
    const res = await fetch("/api/v1/public/currencies", { cache: "no-store" });
    const body = (await res.json()) as { rates?: Record<string, number> };
    emit(withRates(country, body.rates ?? { USD: 1 }, true));
  } catch {
    emit(withRates(country, { USD: 1 }, true));
  }
}

/** Show prices for "HK" (HKD) or "INTL" (USD), remembered in this browser. */
export function setCountry(country: string) {
  const region = displayRegion(country);
  try {
    localStorage.setItem(KEY, JSON.stringify({ country: region }));
  } catch {
    // Private windows: the choice lasts for this visit only.
  }
  emit(withRates(region, state.rates, state.ready));
}

export function currencyState(): CurrencyState {
  return state;
}

/** USD -> the display currency. */
export function fromUsd(usd: number): number {
  return usd * state.rate;
}

/** The display currency -> USD, rounded to cents (what is stored and charged). */
export function toUsd(amount: number): number {
  return Math.round((amount / state.rate) * 100) / 100;
}

export type MoneyOptions = {
  /** "auto" (default): decimals only when the amount has some; or a fixed number of decimals. */
  decimals?: "auto" | number;
  /** Short form for charts and tiles: $1.2M, ₹4.5Cr style compact notation. */
  compact?: boolean;
  /** Show a "+" for positive amounts (wallet credits). */
  signed?: boolean;
};

const formatters = new Map<string, Intl.NumberFormat>();

function formatter(currency: string, min: number, max: number, compact: boolean, signed: boolean) {
  const key = `${currency}|${min}|${max}|${compact}|${signed}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: min,
      maximumFractionDigits: max,
      ...(compact ? { notation: "compact" as const } : {}),
      ...(signed ? { signDisplay: "exceptZero" as const } : {}),
    });
    formatters.set(key, f);
  }
  return f;
}

/**
 * A USD amount shown in the visitor's currency: formatMoney(1420000) -> "$1,420,000" or
 * "₹13,53,52,000"-style "₹135,352,000". Null/invalid -> "—".
 */
export function formatMoney(usd: number | string | null | undefined, opts: MoneyOptions = {}): string {
  if (usd === null || usd === undefined || usd === "") return "—";
  const n = typeof usd === "number" ? usd : Number(usd);
  if (!Number.isFinite(n)) return "—";
  const value = n * state.rate;
  const digits = minorDigits(state.currency);
  let min: number;
  let max: number;
  if (opts.compact) {
    min = 0;
    max = 1;
  } else if (opts.decimals === undefined || opts.decimals === "auto") {
    const whole = Math.abs(value - Math.round(value)) < 0.005;
    min = whole ? 0 : digits;
    max = whole ? 0 : digits;
  } else {
    min = Math.min(opts.decimals, digits);
    max = min;
  }
  // Currencies without a short symbol print as a code and a non-breaking space ("ALL 12,345,678"),
  // which can't wrap and runs out of narrow cards; an ordinary space lets it wrap when it must.
  return formatter(state.currency, min, max, !!opts.compact, !!opts.signed).format(value).replace(/ /g, " ");
}

/**
 * The same amount without the currency, e.g. "1,420,000", for a field whose currency is already
 * shown beside it. Some currencies have no short symbol ("ALL", "DZD"), so repeating it inside a
 * placeholder would not fit.
 */
export function formatAmount(usd: number | string | null | undefined): string {
  if (usd === null || usd === undefined || usd === "") return "";
  const n = typeof usd === "number" ? usd : Number(usd);
  if (!Number.isFinite(n)) return "";
  const value = n * state.rate;
  const whole = Math.abs(value - Math.round(value)) < 0.005;
  const digits = whole ? 0 : minorDigits(state.currency);
  return value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** The display currency's symbol, e.g. "$", "₹", "€" (for inputs and labels). */
export function currencySymbol(code = state.currency): string {
  const part = new Intl.NumberFormat("en-US", { style: "currency", currency: code, currencyDisplay: "narrowSymbol" })
    .formatToParts(0)
    .find((p) => p.type === "currency");
  return part?.value ?? code;
}

/** Subscribes the component to the display currency, so its prices re-render when it changes. */
export function useCurrency() {
  const s = useSyncExternalStore(subscribe, currencyState, () => USD_STATE);
  return {
    ...s,
    format: formatMoney,
    toUsd,
    fromUsd,
    symbol: currencySymbol(s.currency),
    setCountry,
  };
}
