"use client";

import { useEffect, useState } from "react";
import { auctionState } from "@/lib/auctions/clock";
import { fetchCategories } from "@/lib/api/public-cache";
import type { Auction } from "@/types/auction";
import type { Session, UserRole } from "@/types/auth";
import { STAFF_ROLES, hasAnyRole, isBuyer } from "@/lib/auth/accountLinks";
import { formatMoney as formatDisplayMoney } from "@/lib/currency/store";

/** Full-bleed horizontal gutter shared by every public section: scales with the viewport, never boxed. */
export const SHELL = "w-full px-[6vw]";

/** Vertical rhythm between landing sections, scaled to the viewport height. */
export const SECTION_Y = "py-[clamp(4rem,10vh,7.5rem)]";

// Role groups live with the auth helpers; re-exported for the public components that read them here.
export { STAFF_ROLES } from "@/lib/auth/accountLinks";

const APPRAISER_MANAGER_ROLES: readonly UserRole[] = ["auction_manager", "gemologist"];

/** Where a lot card should take this visitor: staff to the admin record, everyone else to the public lot. */
export function propertyHref(propertyId: string, session: Session | null): string {
  return hasAnyRole(session, STAFF_ROLES) ? `/admin/properties/${propertyId}` : `/browse-properties/${propertyId}`;
}

/**
 * Where an auction should take this visitor, strictly by role:
 * - signed out: sign in first, then on to the saleroom;
 * - buyers: the live saleroom, where they bid;
 * - staff: the auction in the admin area (appraisers and managers open its editor);
 * - sellers, marketers and agency admins do not bid, so they get the public lot page - never the
 *   buyer saleroom, which their role cannot enter.
 */
export function auctionHref(auction: Pick<Auction, "id" | "property_id">, session: Session | null): string {
  if (!session) return `/login?redirect=/live-auctions/${auction.id}`;
  if (hasAnyRole(session, APPRAISER_MANAGER_ROLES)) return `/auctions?edit=${auction.id}`;
  if (hasAnyRole(session, STAFF_ROLES)) return `/auctions/${auction.id}`;
  if (isBuyer(session)) return `/live-auctions/${auction.id}`;
  return `/browse-properties/${auction.property_id}`;
}

/** "$1,420,000" or "$14.76" (cents only when there are some) in the visitor's currency, or an em
 * dash when there is no figure. Components showing it call useCurrency() to follow a change. */
export function formatMoney(value: string | number | null | undefined): string {
  return formatDisplayMoney(value);
}

/** "$1.4M", "$345K" - for estimates and tight spaces (in the visitor's currency). */
export function formatCompactMoney(value: string | number | null | undefined): string {
  return formatDisplayMoney(value, { compact: true });
}

export function lotLabel(index: number): string {
  return `LOT ${String(index + 1).padStart(3, "0")}`;
}

export interface Countdown {
  days: number;
  hours: number;
  mins: number;
  secs: number;
  ended: boolean;
}

export function countdown(target: string, now: number): Countdown {
  const diff = Math.max(0, new Date(target).getTime() - now);
  return {
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff % 86_400_000) / 3_600_000),
    mins: Math.floor((diff % 3_600_000) / 60_000),
    secs: Math.floor((diff % 60_000) / 1_000),
    ended: diff === 0,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "04H 28M 12S", or "02D 04H 28M" once a day or more remains. */
export function countdownLabel(target: string, now: number): string {
  const c = countdown(target, now);
  if (c.ended) return "CLOSED";
  if (c.days > 0) return `${pad(c.days)}D ${pad(c.hours)}H ${pad(c.mins)}M`;
  return `${pad(c.hours)}H ${pad(c.mins)}M ${pad(c.secs)}S`;
}

/** The moment an auction's clock counts to: its close when live, its opening when upcoming (by the
 *  clock, so an upcoming one switches to its close the moment it opens). */
export function auctionClockTarget(auction: Auction, now = Date.now()): string {
  return auctionState(auction, now) === "upcoming" ? auction.starts_at : auction.ends_at;
}

/** A clock that ticks once a second, for countdowns. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/**
 * Browse links for named categories, e.g. { Jewellery: "/browse-properties?category=<id>" }.
 * A name matches the first category (top-level or child) whose name contains it, case-insensitively.
 * Until the cached category tree arrives, or when nothing matches, a name maps to the plain browse page.
 */
export function useCategoryLinks(names: readonly string[]): Record<string, string> {
  const [links, setLinks] = useState<Record<string, string>>({});
  const key = names.join("|");

  useEffect(() => {
    let active = true;
    void fetchCategories()
      .then((tree) => {
        if (!active) return;
        const all = tree.flatMap((c) => [c, ...c.children]);
        setLinks(
          Object.fromEntries(
            key.split("|").map((name) => {
              const match = all.find((c) => c.name.toLowerCase().includes(name.toLowerCase()));
              return [name, match ? `/browse-properties?category=${match.id}` : "/browse-properties"];
            }),
          ),
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [key]);

  return Object.fromEntries(names.map((n) => [n, links[n] ?? "/browse-properties"]));
}
