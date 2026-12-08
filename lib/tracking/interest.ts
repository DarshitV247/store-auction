"use client";

// Personal ranking from the visitor's interest profile (GET /api/v1/track/profile, built from what
// they browse, search, watch, bid on and buy - server/services/visitors.ts interestProfile).
// Ranking only reorders what a page already has; with no profile (a first visit, or the request
// failing) every list keeps its usual order.

import { useEffect, useState } from "react";
import { trackingToken, visitorId } from "@/lib/tracking/visitor";

export interface InterestProfile {
  categories: Record<string, number>;
  price_center: number | null;
  viewed: Record<string, number>;
  searches: string[];
  /** Subcategory id -> its top-level category. */
  parent_of: Record<string, string>;
  has_signal: boolean;
}

let pending: Promise<InterestProfile | null> | null = null;
let fetchedAt = 0;
/** A profile is reused across pages for this long, then fetched again to pick up new browsing. */
const MAX_AGE_MS = 60_000;

export function fetchInterestProfile(): Promise<InterestProfile | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (pending && Date.now() - fetchedAt < MAX_AGE_MS) return pending;
  fetchedAt = Date.now();
  const token = trackingToken();
  pending = fetch(`/api/v1/track/profile?visitor_id=${encodeURIComponent(visitorId())}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    cache: "no-store",
  })
    .then((res) => (res.ok ? (res.json() as Promise<InterestProfile>) : null))
    .then((profile) => (profile?.has_signal ? profile : null))
    .catch(() => null);
  return pending;
}

/** The profile once it has loaded; null before that or when there is nothing to go on. */
export function useInterestProfile(): InterestProfile | null {
  const [profile, setProfile] = useState<InterestProfile | null>(null);
  useEffect(() => {
    let active = true;
    void fetchInterestProfile().then((p) => active && setProfile(p));
    return () => {
      active = false;
    };
  }, []);
  return profile;
}

type Scorable = { id: string; category_id: string; reserve_price: string | number; title?: string | null };

/**
 * How well a lot fits: its category's interest (0..10), up to 2 for being near the price level
 * they look at, up to 1 for having looked at it already, and 1.5 when its title matches one of
 * their searches. Mirrors interestScore() in server/services/properties.ts.
 */
export function scoreProperty(profile: InterestProfile, p: Scorable): number {
  let score = profile.categories[p.category_id] ?? 0;
  const price = Number(p.reserve_price);
  if (profile.price_center && price > 0) {
    score += 2 * Math.exp(-Math.abs(Math.log(price / profile.price_center)));
  }
  score += profile.viewed[p.id] ?? 0;
  if (p.title && profile.searches.length) {
    const title = p.title.toLowerCase();
    const hit = profile.searches.some((term) =>
      term
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 2)
        .some((w) => title.includes(w)),
    );
    if (hit) score += 1.5;
  }
  return score;
}

/** `items` best match first. Equal scores keep their original order, so ties change nothing. */
export function rankByInterest<T>(
  items: T[],
  profile: InterestProfile | null,
  lotOf: (item: T) => Scorable | null | undefined,
): T[] {
  if (!profile) return items;
  return items
    .map((item, index) => {
      const lot = lotOf(item);
      return { item, index, score: lot ? scoreProperty(profile, lot) : 0 };
    })
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((r) => r.item);
}

/**
 * The first `limit` of an already ranked list, with no department (pass the top-level category)
 * taking more than half the places while others are waiting, so one strong interest doesn't crowd
 * out the rest of a short row.
 */
export function diversifyTop<T>(ranked: T[], limit: number, categoryOf: (item: T) => string | null | undefined): T[] {
  const cap = Math.max(1, Math.ceil(limit / 2));
  const taken = new Map<string, number>();
  const picked: T[] = [];
  const deferred: T[] = [];
  for (const item of ranked) {
    if (picked.length >= limit) break;
    const category = categoryOf(item) ?? "";
    const n = taken.get(category) ?? 0;
    if (n >= cap) {
      deferred.push(item);
      continue;
    }
    taken.set(category, n + 1);
    picked.push(item);
  }
  return [...picked, ...deferred].slice(0, limit);
}

/** The department (top-level category) a lot's category belongs to. */
export function departmentOf(profile: InterestProfile, categoryId: string | null | undefined): string | null {
  if (!categoryId) return null;
  return profile.parent_of[categoryId] ?? categoryId;
}
