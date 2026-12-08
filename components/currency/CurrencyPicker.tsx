"use client";

import { Check, ChevronDown, Globe } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { DISPLAY_OPTIONS } from "@/lib/currency/currencies";
import { bootCurrency, useCurrency } from "@/lib/currency/store";

/**
 * A country's flag as a small image. Flag emojis aren't drawn on Windows (it shows the letters,
 * e.g. "IN"), so the picture comes from flagcdn.com, the same on every device.
 */
function Flag({ country }: { country: string }) {
  // "INTL" (everyone outside Hong Kong) has no flag: a globe instead.
  if (country === "INTL") return <Globe size={14} aria-hidden="true" className="shrink-0" />;
  const code = country.toLowerCase();
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://flagcdn.com/w40/${code}.png`}
      srcSet={`https://flagcdn.com/w80/${code}.png 2x`}
      alt=""
      aria-hidden="true"
      width={20}
      height={14}
      loading="lazy"
      className="h-[14px] w-5 shrink-0 rounded-[2px] object-cover shadow-[0_0_0_1px_rgba(0,0,0,0.08)]"
    />
  );
}

type Props = {
  /** "light" on dark backgrounds (the transparent landing header), "dark" on light ones. */
  tone?: "light" | "dark";
  /** Which way the list opens: below the button (header) or above it (footer). */
  direction?: "down" | "up";
  /** Show "Prices in" before the choice (footer). */
  label?: boolean;
  /** Line the list up with the button's right edge (header, near the screen edge). */
  alignRight?: boolean;
};

/**
 * The display currency: a button with the chosen region's flag and currency that opens the two
 * choices, Hong Kong (HKD) and International (USD). Choosing one shows every price in its currency.
 */
export function CurrencyPicker({ tone = "dark", direction = "down", label = false, alignRight = false }: Props) {
  const { country, currency, rates, ready, setCountry } = useCurrency();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void bootCurrency();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // The choices whose currency has a current rate (until rates load, only USD).
  const options = DISPLAY_OPTIONS.filter((o) => rates[o.currency]);

  const text = tone === "light" ? "text-ivory/90 hover:text-ivory" : "text-neutral-600 hover:text-noir dark:hover:text-white";

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Currency: ${currency}. Change`}
        className={`flex items-center gap-1.5 font-label text-[11px] uppercase tracking-[0.14em] transition-colors ${text}`}
      >
        {label ? <span>Prices in</span> : null}
        <Flag country={country} />
        <span className="font-semibold">{currency}</span>
        <ChevronDown size={13} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open ? (
        <div
          className={`absolute z-[70] w-72 max-w-[calc(100vw-2rem)] rounded-md border border-neutral-200 bg-white text-left shadow-[0_18px_40px_-12px_rgba(17,17,17,0.35)] ${
            direction === "up" ? "bottom-full mb-2" : "top-full mt-2"
          } ${alignRight ? "right-0" : "left-0 md:left-auto md:right-0"}`}
        >
          <ul role="listbox" className="max-h-72 overflow-y-auto py-1">
            {!ready ? <li className="px-3 py-2 text-sm text-neutral-500">Loading currencies…</li> : null}
            {options.map((o) => {
              const active = o.country === country;
              return (
                <li key={o.country}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      setCountry(o.country);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors hover:bg-neutral-50 ${
                      active ? "bg-neutral-50 font-medium text-neutral-900" : "text-neutral-700"
                    }`}
                  >
                    <Flag country={o.country} />
                    <span className="min-w-0 flex-1 truncate">{o.name}</span>
                    <span className="shrink-0 text-xs text-neutral-500">{o.currency}</span>
                    {active ? <Check size={14} className="shrink-0 text-brand-600" /> : null}
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="border-t border-neutral-100 px-3 py-2 text-[11px] leading-snug text-neutral-500">
            Prices are converted from US dollars at today&apos;s exchange rate.
          </p>
        </div>
      ) : null}
    </div>
  );
}
