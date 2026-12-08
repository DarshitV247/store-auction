/**
 * Process-wide cache for the data every public page shares.
 *
 * The landing page, the browse grid and a single collectible's page all read the same three
 * datasets: the published properties, the category tree, and the open auctions. Each page used
 * to fetch them again on mount, which is why opening a collectible showed a loading state for
 * data the visitor had already downloaded twice.
 *
 * Warmed once by the landing preloader (see LandingDataProvider), then read synchronously by
 * whatever page needs it. A module-level cache rather than React context on purpose: it has to
 * survive navigation between routes, which unmounts every provider on the page.
 */

import { listPublicProperties } from "@/lib/api/properties";
import { listPublicCategories } from "@/lib/api/categories";
import { listPublicAuctions } from "@/lib/api/auctions";

import type { Property } from "@/types/property";
import type { CategoryTree } from "@/types/category";
import type { Auction } from "@/types/auction";

/** Covers the browse grid's page size and the widest set a collectible page asks for. */
const PREFETCH_SIZE = 100;

let propertiesPromise: Promise<Property[]> | null = null;
let categoriesPromise: Promise<CategoryTree[]> | null = null;
let auctionsPromise: Promise<Auction[]> | null = null;

let propertyList: Property[] = [];
let categoryList: CategoryTree[] = [];
let auctionList: Auction[] = [];

const propertyById = new Map<string, Property>();

/**
 * Record properties from any list response.
 *
 * `partial` marks rows that came from a list endpoint, which may carry a thinner object than the
 * single-collectible endpoint does. A full record is never overwritten by a partial one, so a
 * later list fetch cannot strip detail off something already loaded in full.
 */
export function primeProperties(items: Property[], partial = true): void {
  for (const item of items) {
    if (partial && fullyLoaded.has(item.id)) continue;
    propertyById.set(item.id, item);
    if (!partial) fullyLoaded.add(item.id);
  }
}

const fullyLoaded = new Set<string>();

/** A property already downloaded, or null. Synchronous - safe to read while rendering. */
export function cachedProperty(id: string): Property | null {
  return propertyById.get(id) ?? null;
}

/** True when this property came from the single-collectible endpoint, not just a list. */
export function isFullyLoaded(id: string): boolean {
  return fullyLoaded.has(id);
}

export function cachedProperties(): Property[] {
  return propertyList;
}

export function cachedCategories(): CategoryTree[] {
  return categoryList;
}

export function cachedAuctions(): Auction[] {
  return auctionList;
}

/**
 * Each getter memoises its in-flight promise so concurrent callers share one request, and clears
 * it on failure so a transient error does not poison the cache for the life of the tab.
 */
export function fetchProperties(): Promise<Property[]> {
  if (!propertiesPromise) {
    // The API caps a page at PREFETCH_SIZE, so read the first page for the total, then fetch the
    // remaining pages together. Department counts and the roster total need the whole catalogue.
    propertiesPromise = listPublicProperties({ page: 1, size: PREFETCH_SIZE })
      .then(async (first) => {
        const pageCount = Math.ceil(first.total / PREFETCH_SIZE);
        const rest = await Promise.all(
          Array.from({ length: Math.max(0, pageCount - 1) }, (_, i) =>
            listPublicProperties({ page: i + 2, size: PREFETCH_SIZE }),
          ),
        );
        const items = [first, ...rest].flatMap((page) => page.items);
        propertyList = items;
        primeProperties(items);
        return items;
      })
      .catch((error) => {
        propertiesPromise = null;
        throw error;
      });
  }
  return propertiesPromise;
}

export function fetchCategories(): Promise<CategoryTree[]> {
  if (!categoriesPromise) {
    categoriesPromise = listPublicCategories()
      .then((rows) => {
        categoryList = rows;
        return rows;
      })
      .catch((error) => {
        categoriesPromise = null;
        throw error;
      });
  }
  return categoriesPromise;
}

export function fetchAuctions(): Promise<Auction[]> {
  if (!auctionsPromise) {
    auctionsPromise = listPublicAuctions({ size: PREFETCH_SIZE })
      .then((page) => {
        auctionList = page.items;
        return page.items;
      })
      .catch((error) => {
        auctionsPromise = null;
        throw error;
      });
  }
  return auctionsPromise;
}

/**
 * Pull all three datasets down together.
 *
 * Settled rather than awaited as a group: one failing endpoint must not stop the other two from
 * populating, because the caller renders whatever arrived.
 */
export async function warmPublicData(): Promise<void> {
  await Promise.allSettled([fetchProperties(), fetchCategories(), fetchAuctions()]);
}

/** Drop everything. Exported for tests and for a future "refresh" control. */
export function clearPublicCache(): void {
  propertiesPromise = null;
  categoriesPromise = null;
  auctionsPromise = null;
  propertyList = [];
  categoryList = [];
  auctionList = [];
  propertyById.clear();
  fullyLoaded.clear();
}
