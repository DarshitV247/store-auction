"use client";

import { useEffect } from "react";

import { bootCurrency } from "@/lib/currency/store";

/** Loads the visitor's display currency and the exchange rates once, on every page. */
export function CurrencyBoot() {
  useEffect(() => {
    void bootCurrency();
  }, []);
  return null;
}
