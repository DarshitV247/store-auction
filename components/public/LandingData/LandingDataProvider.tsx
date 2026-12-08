"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { listPublicProperties, getPublicProperty } from "@/lib/api/properties";
import { listPublicAuctions } from "@/lib/api/auctions";
import {
  cachedAuctions,
  cachedProperties,
  cachedProperty,
  fetchCategories,
  primeProperties,
  warmPublicData,
} from "@/lib/api/public-cache";
import { departmentOf, diversifyTop, fetchInterestProfile, rankByInterest, type InterestProfile } from "@/lib/tracking/interest";

import type { CategoryTree } from "@/types/category";
import type { Property } from "@/types/property";
import type { Auction, AuctionStatus } from "@/types/auction";

/**
 * The tabs the landing page offers. Deliberately narrower than AuctionStatus - "ended" auctions
 * are not shown here, and including it would oblige every consumer to handle a tab that has no
 * button.
 */
export type AuctionTab = "all" | Extract<AuctionStatus, "live" | "upcoming">;

export interface AuctionRow {
  auction: Auction;
  property: Property | null;
}

export interface LandingData {
  categories: CategoryTree[];
  featured: Property[];
  /** Every auction tab, fetched up front so switching between them never refetches. */
  auctions: Record<AuctionTab, AuctionRow[]>;
  /** Per-section failures. A section that failed renders its own message; the page still shows. */
  errors: {
    categories: string | null;
    featured: string | null;
    auctions: string | null;
  };
}

interface LandingDataContextValue extends LandingData {
  /** False once every section has settled, successfully or not. */
  isLoading: boolean;
  /** 0..1 - the share of the landing requests that have settled, for the preloader's progress line. */
  progress: number;
  reload: () => void;
}

const EMPTY_AUCTIONS: Record<AuctionTab, AuctionRow[]> = {
  all: [],
  live: [],
  upcoming: [],
};

const LandingDataContext = createContext<LandingDataContextValue | null>(null);

// The last landing load, kept for the life of the tab: coming back to the home page renders it
// straight away (no loading, no empty sections) while a fresh copy loads quietly behind it.
let lastLanding: LandingData | null = null;

/** The three tabs shown by UpcomingAuctions, fetched together. */
const AUCTION_TABS: AuctionTab[] = ["all", "live", "upcoming"];

const AUCTIONS_PER_TAB = 5;

/** The requests a landing load waits on: categories, featured, auctions and the public cache. */
const LOAD_PARTS = 4;

function messageFrom(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

/**
 * Puts what this visitor is interested in first: the category carousel, the featured lots (picked
 * from every published lot, not just the newest four) and each auction tab (from every open
 * auction). With equal scores everything keeps its usual order, so a first-time visitor sees the
 * page exactly as before.
 */
async function personalise(
  profile: InterestProfile,
  categories: CategoryTree[],
  featured: Property[],
  auctions: Record<AuctionTab, AuctionRow[]>,
): Promise<Pick<LandingData, "categories" | "featured" | "auctions">> {
  const rankedCategories = rankByInterest(categories, profile, (c) => ({
    id: c.id,
    category_id: c.id,
    reserve_price: 0,
  }));

  const allLots = cachedProperties();
  const rankedFeatured = allLots.length
    ? diversifyTop(rankByInterest(allLots, profile, (p) => p), featured.length || 4, (p) => departmentOf(profile, p.category_id))
    : featured;

  const openAuctions = cachedAuctions();
  if (!openAuctions.length) {
    return { categories: rankedCategories, featured: rankedFeatured, auctions };
  }
  const known = new Map<string, Property | null>();
  for (const rows of Object.values(auctions)) for (const r of rows) known.set(r.auction.property_id, r.property);
  const lotFor = async (propertyId: string): Promise<Property | null> =>
    cachedProperty(propertyId) ?? known.get(propertyId) ?? (await getPublicProperty(propertyId).catch(() => null));

  const rankedAuctions = { ...EMPTY_AUCTIONS };
  await Promise.all(
    AUCTION_TABS.map(async (tab) => {
      const candidates = openAuctions.filter((a) => tab === "all" || a.status === tab);
      const lotOf = (a: Auction) => cachedProperty(a.property_id) ?? known.get(a.property_id);
      const picked = diversifyTop(
        rankByInterest(candidates, profile, lotOf),
        AUCTIONS_PER_TAB,
        (a) => departmentOf(profile, lotOf(a)?.category_id),
      );
      rankedAuctions[tab] = await Promise.all(
        picked.map(async (auction) => ({ auction, property: await lotFor(auction.property_id) })),
      );
    }),
  );
  return { categories: rankedCategories, featured: rankedFeatured, auctions: rankedAuctions };
}

/**
 * Loads everything the landing page needs in one pass.
 *
 * The page is gated on this, so each section must fail independently: one dead endpoint should
 * cost that section, not the whole page. Every fetch is therefore settled rather than awaited as
 * a group, and its failure is recorded in `errors` instead of being thrown.
 */
export function LandingDataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<LandingData>(
    () =>
      lastLanding ?? {
        categories: [],
        featured: [],
        auctions: EMPTY_AUCTIONS,
        errors: { categories: null, featured: null, auctions: null },
      },
  );
  // Loading is derived by comparing the requested load against the one that has landed, so the
  // effect never has to set a loading flag synchronously on the way in.
  const [reloadToken, setReloadToken] = useState(0);
  // With a cached load, the first load counts as settled already, so nothing waits on the refresh.
  const [settledToken, setSettledToken] = useState(() => (lastLanding ? 0 : -1));
  const isLoading = settledToken !== reloadToken;
  // How many of this load's requests have settled. Keyed by token so a reload starts from zero
  // without resetting state synchronously inside the effect.
  const [settledParts, setSettledParts] = useState({ token: 0, count: 0 });
  const progress = isLoading
    ? (settledParts.token === reloadToken ? settledParts.count : 0) / LOAD_PARTS
    : 1;

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    let cancelled = false;

    async function loadCategories(): Promise<[CategoryTree[], string | null]> {
      try {
        const rows = await fetchCategories();
        // Newest first, which is the order the carousel has always shown.
        const sorted = [...rows].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        );
        return [sorted, null];
      } catch (error) {
        return [[], messageFrom(error, "Failed to load categories.")];
      }
    }

    async function loadFeatured(): Promise<[Property[], string | null]> {
      try {
        const page = await listPublicProperties({ page: 1, size: 4 });
        primeProperties(page.items);
        return [page.items, null];
      } catch (error) {
        return [[], messageFrom(error, "Failed to load lots.")];
      }
    }

    async function loadAuctions(): Promise<[Record<AuctionTab, AuctionRow[]>, string | null]> {
      try {
        // Each auction needs its property for the card. Properties are cached across tabs
        // because the same auction appears under "all" and under its own status, and fetching
        // it twice was the bulk of the old per-tab wait.
        const propertyCache = new Map<string, Promise<Property | null>>();
        const propertyFor = (id: string): Promise<Property | null> => {
          const cached = propertyCache.get(id);
          if (cached) return cached;
          const pending = getPublicProperty(id).catch(() => null);
          propertyCache.set(id, pending);
          return pending;
        };

        const pages = await Promise.all(
          AUCTION_TABS.map((tab) =>
            listPublicAuctions({
              size: AUCTIONS_PER_TAB,
              status: tab === "all" ? undefined : tab,
            }),
          ),
        );

        const resolved = await Promise.all(
          pages.map((page) =>
            Promise.all(
              page.items.map(async (auction) => ({
                auction,
                property: await propertyFor(auction.property_id),
              })),
            ),
          ),
        );

        const byTab = { ...EMPTY_AUCTIONS };
        AUCTION_TABS.forEach((tab, index) => {
          byTab[tab] = resolved[index];
        });
        return [byTab, null];
      } catch (error) {
        return [EMPTY_AUCTIONS, messageFrom(error, "Failed to load auctions.")];
      }
    }

    // Counts each request as it settles, for the preloader's progress line.
    function track<T>(part: Promise<T>): Promise<T> {
      return part.finally(() => {
        if (cancelled) return;
        setSettledParts((p) => ({
          token: reloadToken,
          count: (p.token === reloadToken ? p.count : 0) + 1,
        }));
      });
    }

    const profileRequest = fetchInterestProfile();

    void (async () => {
      // warmPublicData() pulls the full property list, category tree and auction list into the
      // shared cache. It runs inside the preloader so a collectible opened later renders from
      // cache with no fetch and no loading state of its own.
      const [
        [categories, categoriesError],
        [featured, featuredError],
        [auctions, auctionsError],
      ] = await Promise.all([
        track(loadCategories()),
        track(loadFeatured()),
        track(loadAuctions()),
        track(warmPublicData()),
      ]).then(([cats, feat, aucs]) => [cats, feat, aucs] as const);

      if (cancelled) return;

      // The profile was requested alongside the data; a slow or failed one keeps the usual order.
      const profile = await profileRequest;
      const ranked = profile
        ? await personalise(profile, categories, featured, auctions).catch(() => null)
        : null;
      if (cancelled) return;

      const next: LandingData = {
        categories: ranked?.categories ?? categories,
        featured: ranked?.featured ?? featured,
        auctions: ranked?.auctions ?? auctions,
        errors: {
          categories: categoriesError,
          featured: featuredError,
          auctions: auctionsError,
        },
      };
      lastLanding = next;
      setData(next);
      setSettledToken(reloadToken);
    })();

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const value = useMemo<LandingDataContextValue>(
    () => ({ ...data, isLoading, progress, reload }),
    [data, isLoading, progress, reload],
  );

  return <LandingDataContext.Provider value={value}>{children}</LandingDataContext.Provider>;
}

export function useLandingData(): LandingDataContextValue {
  const value = useContext(LandingDataContext);
  if (value === null) {
    throw new Error("useLandingData must be used inside a LandingDataProvider.");
  }
  return value;
}
