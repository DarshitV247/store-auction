import { useEffect, useState } from "react";

import { formatDuration } from "@/lib/hooks/useCountdown";
import type { AuctionStatus } from "@/types/auction";

// Where an auction stands right now, from its clock. The status an auction was fetched with goes
// stale while the page is open (an upcoming one starts, a live one runs out), so every badge and
// timer works it out from the start and end times instead, second by second.

type Clocked = {
  status: AuctionStatus;
  starts_at: string;
  ends_at: string;
  ended_at?: string | null;
  paused_at?: string | null;
};

/** Upcoming before the start, live until the end (a paused auction is still live), then ended. */
export function auctionState(a: Clocked, now: number): AuctionStatus {
  if (a.status === "ended" || a.ended_at) return "ended";
  if (now < new Date(a.starts_at).getTime()) return "upcoming";
  if (a.paused_at || now < new Date(a.ends_at).getTime()) return "live";
  return "ended";
}

/** Seconds until it starts (upcoming) or ends (live; a paused clock stays where it stopped). */
export function secondsToGo(a: Clocked, now: number): number {
  const state = auctionState(a, now);
  if (state === "upcoming") return (new Date(a.starts_at).getTime() - now) / 1000;
  if (state === "live") {
    const from = a.paused_at ? new Date(a.paused_at).getTime() : now;
    return Math.max(0, (new Date(a.ends_at).getTime() - from) / 1000);
  }
  return 0;
}

/** "Starts in 2h 5m 10s", "12m 30s left", "Paused · 4m 10s left", "Ended". */
export function clockLabel(a: Clocked, now: number): string {
  const state = auctionState(a, now);
  if (state === "ended") return "Ended";
  const time = formatDuration(secondsToGo(a, now));
  if (state === "upcoming") return `Starts in ${time}`;
  return a.paused_at ? `Paused · ${time} left` : `${time} left`;
}

/** The current time, ticking every second (shared by the badge and the timer of a card). */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
