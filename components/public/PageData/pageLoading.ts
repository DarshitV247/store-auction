"use client";

import { useEffect, useLayoutEffect, useSyncExternalStore } from "react";

/**
 * Which public pages are still fetching their data, so the loading screen (first visit) and the
 * page-change sweep (every later navigation) can hold until the page arrives filled in, instead
 * of revealing it empty and letting the data pop in afterwards.
 *
 * A page reports with usePageLoading(isLoading); the covers read usePendingPageLoads().
 */

const pending = new Set<symbol>();
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const snapshot = () => pending.size;
const serverSnapshot = () => 0;

// Layout effect, so a page that mounts loading is counted before the covers decide (they check in
// their own effects, which run after their children's layout effects).
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Report this page's data as loading for as long as `isLoading` is true. */
export function usePageLoading(isLoading: boolean): void {
  useIsomorphicLayoutEffect(() => {
    if (!isLoading) return;
    const token = Symbol("page-loading");
    pending.add(token);
    notify();
    return () => {
      pending.delete(token);
      notify();
    };
  }, [isLoading]);
}

/** How many page data loads are still running. */
export function usePendingPageLoads(): number {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}

/** The same count outside React, for decisions made inside effects. */
export function pendingPageLoads(): number {
  return pending.size;
}
