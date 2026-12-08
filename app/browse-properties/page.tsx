"use client";
import Image from "next/image";
import { usePageLoading } from "@/components/public/PageData/pageLoading";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Navbar from "@/components/public/Navbar/Navbar";
import Footer from "@/components/public/Footer/Footer";
import { FeaturedAssetCard } from "@/components/public/FeaturedAssets/FeaturedAssetCard";
import Pagination from "@/components/public/Pagination/Pagination";
import ScrollStrip from "@/components/public/ScrollStrip/ScrollStrip";
import PriceRangeSlider from "@/components/public/BrowseProperties/PriceRangeSlider";
import {
  fetchAuctions,
  fetchCategories,
  fetchProperties,
} from "@/lib/api/public-cache";
import type { CategoryTree } from "@/types/category";
import { ApiRequestError } from "@/lib/api/client";
import type { Property } from "@/types/property";
import type { Auction } from "@/types/auction";
import CustomSelect from "@/components/public/BrowseProperties/CustomSelect";
import Icon from "@/components/public/Icon/Icon";
import {
  SECTION_Y,
  SHELL,
  auctionHref,
  countdown,
  formatMoney,
} from "@/components/public/LandingData/catalogue";
import { useAuth } from "@/lib/auth/session-context";
import { resolveMinioUrl } from "@/lib/utils/resolveMinioUrl";
import { trackSearch } from "@/lib/tracking/visitor";
import { rankByInterest, useInterestProfile } from "@/lib/tracking/interest";
import { useCurrency } from "@/lib/currency/store";

type AuctionTypeFilter = "live" | "upcoming" | "buy_now";
type AuthStatus = "certified" | "documented" | "none";
type EndingWithinFilter = "1d" | "1w" | "1m" | "3m";
type SortOption = "all" | "price_asc" | "price_desc" | "newest";

const ENDING_WINDOWS: Record<EndingWithinFilter, number> = {
  "1d": 86_400_000,
  "1w": 7 * 86_400_000,
  "1m": 30 * 86_400_000,
  "3m": 90 * 86_400_000,
};

/** A square noir checkbox with a gold check, and its label. */
function FilterCheck({
  checked,
  onChange,
  children,
  strong = false,
}: {
  checked: boolean;
  onChange: () => void;
  children: React.ReactNode;
  strong?: boolean;
}) {
  return (
    <label className="group flex min-w-0 flex-1 cursor-pointer select-none items-start gap-3">
      <input type="checkbox" checked={checked} onChange={onChange} className="peer sr-only" />
      <span className="mt-[3px] flex h-4 w-4 shrink-0 items-center justify-center border border-neutral-400 transition-colors group-hover:border-noir peer-checked:border-noir peer-checked:bg-noir peer-focus-visible:ring-2 peer-focus-visible:ring-gold/50">
        {checked && <Icon name="check" size={12} weight={700} className="text-gold" />}
      </span>
      <span className={`text-body-sm ${strong ? "font-medium text-noir" : "text-neutral-600"} transition-colors group-hover:text-noir`}>
        {children}
      </span>
    </label>
  );
}

/** One filter group: a small-caps heading over its controls, divided from the next by a hairline. */
function FilterGroup({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border-t border-neutral-300/70 py-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="label-caps font-sans text-noir">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const UNDERLINE_INPUT =
  "w-full rounded-none border-0 border-b border-neutral-300 bg-transparent px-0 pb-2 pt-1 text-body-md text-noir outline-none ring-0 transition-colors placeholder:text-neutral-500 focus:border-gold focus:ring-0";

/**
 * A price box you can type into freely: the number is applied on Enter or when you leave the box
 * (Escape puts the old one back), so a half-typed "5" doesn't jump to the lowest price. Empty means no limit.
 */
function PriceInput({ label, value, onCommit }: { label: string; value: number; onCommit: (value: number | null) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const digits = draft.replace(/[^\d.]/g, "");
    const typed = Number(digits);
    onCommit(digits === "" || !Number.isFinite(typed) ? null : typed);
    setDraft(null);
  };
  return (
    <label className="flex flex-col gap-1">
      <span className="font-label text-[10px] uppercase tracking-[0.16em] text-neutral-500">{label}</span>
      <input
        type="text"
        inputMode="decimal"
        value={draft ?? value.toLocaleString("en-US")}
        onFocus={(event) => {
          setDraft(String(value));
          event.target.select();
        }}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") commit();
          if (event.key === "Escape") setDraft(null);
        }}
        className={`${UNDERLINE_INPUT} font-label tabular-nums`}
      />
    </label>
  );
}

/** One lot in the "Closing this week" strip: photo, a live countdown, title and current bid. */
function ClosingLot({ auction, now }: { auction: Auction; now: number }) {
  // Prices below are in the visitor's currency; re-render when it changes.
  useCurrency();
  const { session } = useAuth();
  const c = countdown(auction.ends_at, now);
  const pad = (n: number) => String(n).padStart(2, "0");
  const clock = c.days > 0 ? `${pad(c.days)}D ${pad(c.hours)}:${pad(c.mins)}` : `${pad(c.hours)}:${pad(c.mins)}:${pad(c.secs)}`;
  const image = resolveMinioUrl(auction.image_url);
  const live = auction.status === "live";
  return (
    <Link
      href={auctionHref(auction, session)}
      className="group flex w-[min(78vw,230px)] shrink-0 flex-col justify-between gap-4 border border-ivory/10 bg-noir p-5 transition-colors hover:border-gold/40 hover:bg-charcoal"
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between font-label text-[11px] uppercase tracking-[0.14em] text-gold">
          <span>Lot {auction.id.replace(/-/g, "").slice(0, 6).toUpperCase()}</span>
          <span className={`h-1.5 w-1.5 rounded-full bg-gold ${live ? "animate-pulse" : ""}`} />
        </div>
        <div className="relative aspect-square overflow-hidden bg-charcoal">
          {image && <Image src={image} alt={auction.title} fill unoptimized sizes="200px" className="object-cover transition-transform duration-500 group-hover:scale-105" />}
        </div>
        <span className="font-label text-[20px] font-bold tabular-nums tracking-[0.06em] text-gold">{clock}</span>
        <h3 className="line-clamp-1 text-[15px] font-semibold text-ivory">{auction.title}</h3>
      </div>
      <div>
        <span className="block font-label text-[10px] uppercase tracking-[0.16em] text-champagne/60">{live ? "Current bid" : "Opening bid"}</span>
        <span className="font-label text-base font-semibold text-gold">
          {formatMoney(live ? (auction.current_bid ?? auction.opening_bid) : auction.opening_bid)}
        </span>
        <span className="label-caps mt-2 flex items-center gap-1 text-ivory transition-colors group-hover:text-gold">
          Enter saleroom <Icon name="arrow_forward" size={13} />
        </span>
      </div>
    </Link>
  );
}

function BrowsePropertiesPageContent() {
  // Prices below are in the visitor's currency; re-render when it changes. The price filter is
  // kept in USD (what lots are priced in) and typed in the visitor's currency.
  const { symbol, fromUsd, toUsd } = useCurrency();
  const searchParams = useSearchParams();
  const [properties, setProperties] = useState<Property[]>([]);
  const [auctionByProperty, setAuctionByProperty] = useState<
    Map<string, Auction>
  >(new Map());
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  usePageLoading(!loaded);
  const [now, setNow] = useState(() => Date.now());

  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("all");
  // "Featured" puts what this visitor is interested in first (lib/tracking/interest.ts).
  const interest = useInterestProfile();
  const [pageSize, setPageSize] = useState(6);
  const [page, setPage] = useState(1);
  const [auctionTypes, setAuctionTypes] = useState<Set<AuctionTypeFilter>>(
    new Set(),
  );
  const [endingWithin, setEndingWithin] = useState<Set<EndingWithinFilter>>(
    new Set(),
  );
  // Authentication status, from the lot's documents (certificate / ownership or provenance / none).
  const [authFilter, setAuthFilter] = useState<Set<AuthStatus>>(new Set());
  const [categories, setCategories] = useState<CategoryTree[]>([]);
  const [allAuctions, setAllAuctions] = useState<Auction[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set());
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // The price on the lot's card (current bid, else opening bid, else the asking price), in USD.
  const shownPrice = useCallback(
    (p: Property) => {
      const auction = auctionByProperty.get(p.id);
      return Number(auction ? (auction.current_bid ?? auction.opening_bid) : p.reserve_price);
    },
    [auctionByProperty],
  );

  const priceBounds = useMemo(() => {
    if (properties.length === 0) return { min: 0, max: 10_000_000 };
    const prices = properties.map(shownPrice);
    return {
      min: Math.floor(Math.min(...prices)),
      max: Math.ceil(Math.max(...prices)),
    };
  }, [properties, shownPrice]);

  // The chosen price range in USD; null at either end means no limit there, so the cheapest and
  // dearest lots are never cut off by rounding, and new lots outside the old bounds still show.
  const [priceRange, setPriceRange] = useState<[number | null, number | null]>([null, null]);
  const priceMin = priceRange[0] ?? priceBounds.min;
  const priceMax = priceRange[1] ?? priceBounds.max;
  const setPrice = (min: number, max: number) => {
    setPriceRange([min <= priceBounds.min ? null : min, max >= priceBounds.max ? null : max]);
    setPage(1);
  };

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      setError(null);
      try {
        // Shared with the landing page and with each collectible's own page, so arriving here
        // after the preloader costs nothing and opening a collectible from the grid is instant.
        const [items, auctions, cats] = await Promise.all([
          fetchProperties(),
          fetchAuctions(),
          fetchCategories(),
        ]);
        if (!active) return;
        setProperties(items);
        setCategories(cats);
        setAllAuctions(auctions);

        const map = new Map<string, Auction>();
        for (const auction of auctions) map.set(auction.property_id, auction);
        setAuctionByProperty(map);
      } catch (err) {
        if (active)
          setError(
            err instanceof ApiRequestError
              ? err.message
              : "Failed to load collectibles.",
          );
      } finally {
        if (active) setLoaded(true);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  // Reactively apply ?category=<id> from URL — works on first load AND when
  // Next.js reuses the component across soft navigations (e.g., slider → browse-properties).
  useEffect(() => {
    const catId = searchParams.get("category");
    if (!catId || categories.length === 0) return;
    const matchedParent = categories.find((c) => c.id === catId);
    if (matchedParent) {
      setSelectedCategories(new Set([catId, ...matchedParent.children.map((ch) => ch.id)]));
      setExpandedCategories(new Set([catId]));
    } else {
      setSelectedCategories(new Set([catId]));
      const parentCat = categories.find((c) => c.children.some((ch) => ch.id === catId));
      if (parentCat) setExpandedCategories(new Set([parentCat.id]));
    }
    setPage(1);
  }, [searchParams, categories]);

  // ?q=<words> from the mobile home page's search bar fills the search box (once per new value).
  const queryParam = searchParams.get("q");
  const [appliedQuery, setAppliedQuery] = useState<string | null>(null);
  if (queryParam !== null && queryParam !== appliedQuery) {
    setAppliedQuery(queryParam);
    setSearch(queryParam);
  }

  // Report what the visitor searches for (agency visitor leads). Debounced, so typing is one search.
  useEffect(() => {
    if (!search.trim()) return;
    const timer = setTimeout(() => trackSearch(search), 1500);
    return () => clearTimeout(timer);
  }, [search]);

  function toggleSet<T>(set: Set<T>, value: T, setter: (s: Set<T>) => void) {
    const next = new Set(set);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    setter(next);
    setPage(1);
  }

  function toggleCategory(id: string, hasChildren: boolean) {
    const isChecking = !selectedCategories.has(id);
    const next = new Set(selectedCategories);
    if (isChecking) {
      next.add(id);
      if (hasChildren) {
        const cat = categories.find((c) => c.id === id);
        cat?.children.forEach((ch) => next.add(ch.id));
      }
    } else {
      next.delete(id);
      if (hasChildren) {
        const cat = categories.find((c) => c.id === id);
        cat?.children.forEach((ch) => next.delete(ch.id));
      }
    }
    setSelectedCategories(next);
    setPage(1);
    if (hasChildren && isChecking) {
      setExpandedCategories((prev) => new Set([...prev, id]));
    }
  }

  function toggleExpanded(id: string) {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const filtered = useMemo(() => {
    let items = properties.filter((property) => {
      if (
        search &&
        !property.title.toLowerCase().includes(search.toLowerCase())
      )
        return false;

      if (selectedCategories.size > 0 && !selectedCategories.has(property.category_id))
        return false;

      const price = shownPrice(property);
      if ((priceRange[0] !== null && price < priceRange[0]) || (priceRange[1] !== null && price > priceRange[1])) return false;

      if (authFilter.size > 0 && !authFilter.has(property.authentication ?? "none")) return false;

      const auction = auctionByProperty.get(property.id);

      if (auctionTypes.size > 0) {
        const matches =
          (auctionTypes.has("live") && auction?.status === "live") ||
          (auctionTypes.has("upcoming") && auction?.status === "upcoming") ||
          (auctionTypes.has("buy_now") && !auction);
        if (!matches) return false;
      }

      if (endingWithin.size > 0) {
        if (!auction) return false;
        const remaining = new Date(auction.ends_at).getTime() - now;
        const matches = Array.from(endingWithin).some(
          (w) => remaining > 0 && remaining <= ENDING_WINDOWS[w],
        );
        if (!matches) return false;
      }

      return true;
    });

    if (sortBy === "all") items = rankByInterest(items, interest, (p) => p);
    if (sortBy === "price_asc")
      items = [...items].sort(
        (a, b) => shownPrice(a) - shownPrice(b),
      );
    if (sortBy === "price_desc")
      items = [...items].sort(
        (a, b) => shownPrice(b) - shownPrice(a),
      );
    if (sortBy === "newest")
      items = [...items].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );

    return items;
  }, [
    properties,
    search,
    selectedCategories,
    priceRange,
    shownPrice,
    auctionTypes,
    endingWithin,
    authFilter,
    sortBy,
    auctionByProperty,
    now,
    interest,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  // ---- All Collections: departments, live counts and closing lots, all from the loaded data. ----

  const LEAD_DEPARTMENTS = [/jewel/i, /watch/i, /carpet|rug/i, /card/i];
  const leadRank = (name: string) => {
    const i = LEAD_DEPARTMENTS.findIndex((re) => re.test(name));
    return i === -1 ? LEAD_DEPARTMENTS.length : i;
  };

  // Each top-level department with its lot count and the first photograph in it.
  const departments = categories
    .map((root) => {
      const ids = new Set([root.id, ...root.children.map((c) => c.id)]);
      const inDept = properties.filter((p) => ids.has(p.category_id));
      return {
        category: root,
        ids,
        count: inDept.length,
        image: resolveMinioUrl(inDept.find((p) => p.image_url)?.image_url),
      };
    })
    .filter((d) => d.count > 0)
    // The four departments lead (Kevin, Q69: jewellery, watches, carpets, cards); the rest follow by size.
    .sort((a, b) => leadRank(a.category.name) - leadRank(b.category.name) || b.count - a.count);

  // The department tab that matches the current selection exactly ("all" when nothing is selected).
  const activeDepartment =
    selectedCategories.size === 0
      ? "all"
      : (departments.find(
          (d) => d.ids.size === selectedCategories.size && [...d.ids].every((id) => selectedCategories.has(id)),
        )?.category.id ?? null);

  function selectDepartment(id: string | null, scroll = false) {
    const dept = departments.find((d) => d.category.id === id);
    setSelectedCategories(dept ? new Set(dept.ids) : new Set());
    setExpandedCategories(dept ? new Set([dept.category.id]) : new Set());
    setPage(1);
    if (scroll) document.getElementById("departments")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const openAuctions = allAuctions.filter((a) => a.status !== "ended");
  const liveCount = openAuctions.filter((a) => a.status === "live").length;
  const weekMs = 7 * 86_400_000;
  const closingThisWeek = openAuctions.filter((a) => {
    const left = new Date(a.ends_at).getTime() - now;
    return left > 0 && left <= weekMs;
  }).length;
  // The six open auctions closing soonest - "this week" when any are, otherwise simply "soon".
  const closingSoon = [...openAuctions]
    .filter((a) => new Date(a.ends_at).getTime() > now)
    .sort((a, b) => new Date(a.ends_at).getTime() - new Date(b.ends_at).getTime())
    .slice(0, 6);

  const activeFilterCount = (auctionTypes.size + endingWithin.size + authFilter.size + (selectedCategories.size > 0 ? 1 : 0) + (priceRange[0] !== null || priceRange[1] !== null ? 1 : 0));

  return (
    <div className="min-h-screen bg-neutral-50">
      <Navbar />

      {/* 1. Hero: the catalogue at a glance, with a 2x2 mosaic of the leading departments. */}
      <section className="w-full bg-neutral-50 pb-6 pt-24 lg:pb-[8vh] lg:pt-[calc(5rem+8vh)]">
        <div className={`${SHELL} grid grid-cols-1 items-center gap-[6vh] lg:grid-cols-12 lg:gap-[4vw]`}>
          <div className="flex flex-col lg:col-span-7">
            <Link href="/" className="label-caps hidden w-fit items-center gap-1.5 text-neutral-500 transition-colors hover:text-noir lg:inline-flex">
              <span aria-hidden="true">←</span> Back to home
            </Link>
            <span className="label-caps text-brand-600 lg:mt-8">The catalogue · Every department</span>
            <h1 className="mt-2 text-headline-lg-mobile font-extrabold text-noir lg:mt-3 lg:text-display-hero">
              Every discipline,
              <br />
              one saleroom
            </h1>
            <p className="mt-6 hidden max-w-xl text-body-lg font-light text-neutral-600 lg:block">
              {properties.length > 0 ? `${properties.length} lots` : "Lots"} across jewellery, watches, carpets and Japanese
              vintage cards, with protected checkout via certified independent appraisals and secure P2P escrow.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-neutral-300/70 py-3 font-label lg:mt-8 lg:py-4 text-[11px] uppercase tracking-[0.14em] text-noir">
              <span>{properties.length} lots</span>
              <span className="h-3 w-px bg-neutral-300" />
              <span>{departments.length} departments</span>
              <span className="h-3 w-px bg-neutral-300" />
              <span className="flex items-center gap-1.5 text-brand-600">
                <span className={`h-2 w-2 rounded-full bg-gold ${liveCount > 0 ? "animate-pulse" : ""}`} /> {liveCount} live now
              </span>
              <span className="h-3 w-px bg-neutral-300" />
              <span>{closingThisWeek} closing this week</span>
            </div>
            <div className="mt-8 hidden flex-wrap items-center gap-x-10 gap-y-4 lg:flex">
              <Link href="/live-auctions" className="label-caps group flex items-center gap-1.5 text-noir transition-colors hover:text-brand-600">
                View live auctions <Icon name="arrow_forward" size={15} className="transition-transform group-hover:translate-x-1" />
              </Link>
              <a href="#consign" className="label-caps group flex items-center gap-1.5 border-b border-gold pb-0.5 text-brand-600 transition-colors hover:text-noir">
                Consign with us <Icon name="arrow_forward" size={15} className="transition-transform group-hover:translate-x-1" />
              </a>
            </div>
          </div>

          <div className="hidden grid-cols-2 gap-px bg-noir p-px lg:col-span-5 lg:grid">
            {[
              { image: "/images/landing/dept-hero-jewellery.webp", label: "High Jewellery", href: "/collections/jewellery" },
              { image: "/images/landing/dept-horology.webp", label: "Watches", href: "/collections/watches" },
              { image: "/images/landing/private-viewing-salon.webp", label: "Carpets", href: "/collections/carpets" },
              { image: "/images/landing/consign-specialist.webp", label: "Cards", href: "/collections/japanese-vintage-cards" },
            ].map((tile) => (
              <Link key={tile.label} href={tile.href} className="group relative aspect-square overflow-hidden bg-noir">
                <Image src={tile.image} alt={tile.label} fill sizes="(min-width:1024px) 20vw, 50vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-noir/80 via-transparent to-transparent" />
                <span className="absolute bottom-2 left-2 bg-noir/90 px-1.5 py-0.5 font-label text-[10px] uppercase tracking-[0.16em] text-gold">
                  {tile.label}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Every department, scrolling sideways - choosing one fills the catalogue below. */}
      <section id="departments" className="w-full scroll-mt-20 border-y border-neutral-300/60 bg-neutral-50">
        <div className={`${SHELL} py-6`}>
          <ScrollStrip label="departments">
            <div role="tablist" aria-label="Departments" className="flex min-w-max items-center gap-[2.4vw]">
              {[
                { category: { id: "all", name: "All" }, count: properties.length, image: resolveMinioUrl(properties.find((p) => p.image_url)?.image_url) },
                ...departments,
              ].map((d, i) => {
                const active = activeDepartment === d.category.id;
                return (
                  <div key={d.category.id} className="flex items-center gap-[2.4vw]">
                    {i > 0 && <span aria-hidden="true" className="h-8 w-px bg-neutral-300/60" />}
                    <button
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => selectDepartment(d.category.id === "all" ? null : d.category.id)}
                      className={`group relative flex flex-col items-center gap-2 pb-2 transition-colors ${active ? "text-brand-600" : "text-neutral-500 hover:text-noir"}`}
                    >
                      <span className={`relative h-11 w-11 overflow-hidden rounded-full border bg-white p-0.5 transition-colors ${active ? "border-gold" : "border-neutral-300 group-hover:border-neutral-500"}`}>
                        {d.image ? (
                          <Image src={d.image} alt="" width={44} height={44} unoptimized className="h-full w-full rounded-full object-cover" />
                        ) : (
                          <Icon name="category" size={18} className="m-auto mt-2.5 block text-gold/50" />
                        )}
                      </span>
                      <span className={`label-caps max-w-[200px] truncate whitespace-nowrap ${active ? "font-semibold" : ""}`}>
                        {d.category.name} <span className="text-neutral-400">{d.count}</span>
                      </span>
                      {active && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-gold" />}
                    </button>
                  </div>
                );
              })}
            </div>
          </ScrollStrip>
        </div>
      </section>

      {/* 3. The catalogue */}
      <div id="catalogue" className={`${SHELL} scroll-mt-20 ${SECTION_Y} max-lg:py-5`}>
        <header className="mb-4 flex flex-row items-end justify-between gap-4 border-b border-neutral-300/70 pb-3 lg:mb-[5vh] lg:gap-6 lg:pb-[3vh]">
          <div>
            <p className="label-caps text-brand-600">The catalogue</p>
            <h2 className="mt-1 text-headline-lg-mobile font-bold text-noir lg:text-headline-lg">
              {activeDepartment && activeDepartment !== "all"
                ? departments.find((d) => d.category.id === activeDepartment)?.category.name
                : "All collectibles"}
            </h2>
          </div>
          <p className="font-label text-[11px] uppercase tracking-[0.14em] text-neutral-500">
            {filtered.length > 0 ? (
              <>
                <span className="text-[20px] font-bold tracking-tight text-noir">{filtered.length}</span>{" "}
                {filtered.length === 1 ? "lot" : "lots"} found
              </>
            ) : (
              "Browse every published lot"
            )}
          </p>
        </header>

        {/* Mobile filter toggle */}
        <div className="mb-4 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((p) => !p)}
            aria-expanded={mobileFiltersOpen}
            className="label-caps flex items-center gap-2 border-b border-noir pb-1 text-noir"
          >
            <Icon name="tune" size={16} />
            Filters
            {activeFilterCount > 0 && <span className="text-brand-600">({activeFilterCount})</span>}
            <Icon name={mobileFiltersOpen ? "close" : "expand_more"} size={16} />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-[4vw] lg:grid-cols-[260px_minmax(0,1fr)]">
          {/* Filters */}
          <aside className={`${mobileFiltersOpen ? "block" : "hidden"} lg:block`}>
            <div className="lg:sticky lg:top-28">
              <FilterGroup
                title="Price"
                action={
                  priceRange[0] !== null || priceRange[1] !== null ? (
                    <button
                      type="button"
                      onClick={() => setPrice(priceBounds.min, priceBounds.max)}
                      className="label-caps text-brand-600 transition-colors hover:text-noir"
                    >
                      Clear
                    </button>
                  ) : undefined
                }
              >
                <PriceRangeSlider
                  min={priceBounds.min}
                  max={priceBounds.max}
                  valueMin={priceMin}
                  valueMax={priceMax}
                  onChange={setPrice}
                />
                <div className="mt-5 grid grid-cols-2 gap-5">
                  <PriceInput
                    label={`Min (${symbol})`}
                    value={Math.floor(fromUsd(priceMin))}
                    onCommit={(typed) => setPrice(typed === null ? priceBounds.min : Math.min(toUsd(typed), priceMax), priceMax)}
                  />
                  <PriceInput
                    label={`Max (${symbol})`}
                    value={Math.ceil(fromUsd(priceMax))}
                    onCommit={(typed) => setPrice(priceMin, typed === null ? priceBounds.max : Math.max(toUsd(typed), priceMin))}
                  />
                </div>
              </FilterGroup>

              {categories.length > 0 && (
                <FilterGroup
                  title="Department"
                  action={
                    selectedCategories.size > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategories(new Set());
                          setPage(1);
                        }}
                        className="label-caps text-brand-600 transition-colors hover:text-noir"
                      >
                        Clear
                      </button>
                    ) : undefined
                  }
                >
                  <div className="-mr-2 max-h-[38vh] space-y-3 overflow-y-auto pr-2">
                    {categories.map((cat) => {
                      const isExpanded = expandedCategories.has(cat.id);
                      const hasChildren = cat.children.length > 0;
                      return (
                        <div key={cat.id}>
                          <div className="flex items-start gap-2">
                            <FilterCheck checked={selectedCategories.has(cat.id)} onChange={() => toggleCategory(cat.id, hasChildren)} strong>
                              {cat.name}
                            </FilterCheck>
                            {hasChildren && (
                              <button
                                type="button"
                                onClick={() => toggleExpanded(cat.id)}
                                className="text-neutral-500 transition-colors hover:text-noir"
                                aria-label={isExpanded ? `Collapse ${cat.name}` : `Expand ${cat.name}`}
                                aria-expanded={isExpanded}
                              >
                                <Icon name={isExpanded ? "remove" : "add"} size={16} />
                              </button>
                            )}
                          </div>
                          {hasChildren && isExpanded && (
                            <div className="ml-[7px] mt-3 space-y-2.5 border-l border-neutral-300 pl-4">
                              {cat.children.map((child) => (
                                <FilterCheck
                                  key={child.id}
                                  checked={selectedCategories.has(child.id)}
                                  onChange={() => toggleSet(selectedCategories, child.id, setSelectedCategories)}
                                >
                                  {child.name}
                                </FilterCheck>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </FilterGroup>
              )}

              <FilterGroup title="Sale type">
                <div className="space-y-3">
                  {(
                    [
                      ["live", "Live auction"],
                      ["upcoming", "Timed auction"],
                      ["buy_now", "Buy now"],
                    ] as [AuctionTypeFilter, string][]
                  ).map(([value, label]) => (
                    <FilterCheck key={value} checked={auctionTypes.has(value)} onChange={() => toggleSet(auctionTypes, value, setAuctionTypes)}>
                      {label}
                    </FilterCheck>
                  ))}
                </div>
              </FilterGroup>

              <FilterGroup title="Ending within">
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      ["1d", "1 day"],
                      ["1w", "1 week"],
                      ["1m", "1 month"],
                      ["3m", "3 months"],
                    ] as [EndingWithinFilter, string][]
                  ).map(([value, label]) => (
                    <FilterCheck key={value} checked={endingWithin.has(value)} onChange={() => toggleSet(endingWithin, value, setEndingWithin)}>
                      {label}
                    </FilterCheck>
                  ))}
                </div>
              </FilterGroup>

              <FilterGroup title="Authentication">
                <div className="space-y-3">
                  {(
                    [
                      ["certified", "Certificate on file"],
                      ["documented", "Ownership / provenance papers"],
                      ["none", "No documents"],
                    ] as [AuthStatus, string][]
                  ).map(([value, label]) => (
                    <FilterCheck key={value} checked={authFilter.has(value)} onChange={() => toggleSet(authFilter, value, setAuthFilter)}>
                      {label}
                    </FilterCheck>
                  ))}
                </div>
              </FilterGroup>
            </div>
          </aside>

          {/* Results */}
          <div className="min-w-0">
            <div className="mb-5 grid grid-cols-2 items-end gap-4 sm:grid-cols-[1fr_auto_auto] sm:gap-[2.4vw] lg:mb-[5vh]">
              <label className="relative col-span-2 flex flex-col gap-1 sm:col-span-1">
                <span className="font-label text-[10px] uppercase tracking-[0.16em] text-neutral-500">Search</span>
                <Icon name="search" size={17} className="absolute bottom-2.5 left-0 text-neutral-500" />
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Lot title"
                  className={`${UNDERLINE_INPUT} pl-7`}
                />
              </label>
              <div className="flex flex-col gap-1">
                <span className="font-label text-[10px] uppercase tracking-[0.16em] text-neutral-500">Sort by</span>
                <CustomSelect
                  value={sortBy}
                  onChange={(v) => {
                    setSortBy(v as SortOption);
                    setPage(1);
                  }}
                  className="w-full sm:w-48"
                  options={[
                    { value: "all", label: "Featured" },
                    { value: "price_asc", label: "Price: low to high" },
                    { value: "price_desc", label: "Price: high to low" },
                    { value: "newest", label: "Newest" },
                  ]}
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-label text-[10px] uppercase tracking-[0.16em] text-neutral-500">Per page</span>
                <CustomSelect
                  value={String(pageSize)}
                  onChange={(v) => {
                    setPageSize(Number(v));
                    setPage(1);
                  }}
                  className="w-full sm:w-24"
                  options={[
                    { value: "6", label: "06" },
                    { value: "9", label: "09" },
                    { value: "12", label: "12" },
                    { value: "24", label: "24" },
                  ]}
                />
              </div>
            </div>

            {error ? (
              <p className="border-t border-neutral-300/70 py-12 text-body-sm text-danger-600">{error}</p>
            ) : pageItems.length === 0 ? (
              <div className="border-t border-neutral-300/70 py-[10vh] text-center">
                <Icon name="search_off" size={36} weight={200} className="text-gold" />
                <p className="mt-4 font-display text-title-lot font-bold text-noir">No lots match these filters</p>
                <p className="mt-1 text-body-sm text-neutral-500">Try widening the price range or clearing a department.</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-[2.4vw] sm:gap-y-[7vh] xl:grid-cols-3">
                  {pageItems.map((property, i) => (
                    <FeaturedAssetCard
                      key={property.id}
                      property={property}
                      auction={auctionByProperty.get(property.id) ?? null}
                      index={(currentPage - 1) * pageSize + i}
                      linkTo="lot"
                    />
                  ))}
                </div>

                <Pagination page={currentPage} totalPages={totalPages} onChange={setPage} />
              </>
            )}
          </div>
        </div>
      </div>

      {/* 4. The full index */}
      {departments.length > 0 && (
        <section className={`w-full border-t border-neutral-300/60 bg-neutral-50 ${SECTION_Y}`}>
          <div className={SHELL}>
            <div className="mb-[5vh]">
              <span className="label-caps text-brand-600">Browse by department</span>
              <h2 className="mt-1 text-headline-lg-mobile font-bold text-noir lg:text-headline-lg">The full index</h2>
            </div>
            <ul className="grid grid-cols-1 gap-x-[4vw] border-t border-neutral-300/60 md:grid-cols-2 lg:grid-cols-3">
              {departments.map((d) => (
                <li key={d.category.id} className="border-b border-neutral-300/60">
                  <button
                    type="button"
                    onClick={() => selectDepartment(d.category.id, true)}
                    className="group flex w-full items-center justify-between gap-4 py-4 text-left"
                  >
                    <span className="font-display text-title-lot font-semibold text-noir transition-colors group-hover:text-brand-600">
                      {d.category.name}
                    </span>
                    <span className="flex shrink-0 items-center gap-1 font-label text-[11px] uppercase tracking-[0.14em] text-neutral-500">
                      {d.count} {d.count === 1 ? "lot" : "lots"}
                      <Icon name="arrow_forward" size={14} className="text-gold opacity-0 transition-opacity group-hover:opacity-100" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* 5. Closing this week */}
      {closingSoon.length > 0 && (
        <section className={`w-full bg-noir text-ivory ${SECTION_Y}`}>
          <div className={SHELL}>
            <div className="mb-[6vh] flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <span className="label-caps text-gold">Saleroom countdown</span>
                <h2 className="mt-1 text-headline-lg-mobile font-bold text-ivory lg:text-headline-lg">
                  {closingThisWeek > 0 ? "Closing this week" : "Closing soon"}
                </h2>
              </div>
              <p className="max-w-sm text-body-sm text-champagne/75">
                The open salerooms closing first. Bidding is for KYC-verified collectors; every winning bid settles through escrow.
              </p>
            </div>
            {/* Fixed-width lots in a row that slides sideways with arrow buttons (swipe on touch)
                when it outgrows the screen, so one closing lot reads as deliberate rather than
                leaving an empty grid. No scrollbar. */}
            <ScrollStrip label="closing lots" tone="dark">
              <div className="flex w-max snap-x snap-mandatory gap-4">
                {closingSoon.map((auction) => (
                  <div key={auction.id} className="snap-start">
                    <ClosingLot auction={auction} now={now} />
                  </div>
                ))}
              </div>
            </ScrollStrip>
          </div>
        </section>
      )}

      {/* 6. Consign */}
      <section id="consign" className={`w-full scroll-mt-20 bg-neutral-50 ${SECTION_Y}`}>
        <div className={`${SHELL} grid grid-cols-1 items-center gap-[6vh] lg:grid-cols-12 lg:gap-[5vw]`}>
          <div className="flex flex-col gap-8 lg:col-span-7">
            <div>
              <span className="label-caps text-brand-600">Seller services</span>
              <h2 className="mt-1 text-headline-lg-mobile font-bold text-noir lg:text-headline-lg">Have something exceptional?</h2>
              <p className="mt-4 max-w-xl text-body-md text-neutral-600">
                Consign with Provenix and reach KYC-verified collectors, with every sale settled through escrow.
              </p>
            </div>
            <ol className="flex flex-col border-t border-neutral-300/60">
              {[
                { title: "Submit your piece", body: "Upload photographs, details and any documents for your piece." },
                { title: "Listing review", body: "Each listing is reviewed by the auction house before it is published to the saleroom." },
                { title: "Listed and settled in escrow", body: "Your lot goes before verified bidders, and the proceeds are released to you once the sale is confirmed." },
              ].map((step, i) => (
                <li key={step.title} className="flex items-start gap-6 border-b border-neutral-300/60 py-5">
                  <span className="pt-1 font-label text-[13px] font-semibold tracking-[0.14em] text-brand-600">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <h3 className="text-title-lot font-bold text-noir">{step.title}</h3>
                    <p className="mt-1 text-body-sm leading-relaxed text-neutral-600">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <Link
              href="/seller"
              className="label-caps inline-flex h-[52px] w-full items-center justify-center rounded-[2px] bg-noir px-10 text-ivory transition-colors hover:bg-charcoal sm:w-fit"
            >
              Start a consignment
            </Link>
          </div>
          <div className="relative aspect-[3/4] overflow-hidden lg:col-span-5">
            <Image
              src="/images/landing/consign-specialist.webp"
              alt="A specialist examining an emerald brooch through a loupe"
              fill
              sizes="(min-width:1024px) 40vw, 100vw"
              className="object-cover object-[62%_center]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-noir/75 via-transparent to-transparent" />
            <figure className="absolute inset-x-6 bottom-6 text-ivory">
              <span className="label-caps flex items-center gap-2 text-gold">
                <span className="h-2 w-2 rounded-full bg-gold" /> The Provenix promise
              </span>
              <blockquote className="mt-2 text-body-md font-light italic">
                &ldquo;Every lot verified, every sale held in escrow until it is confirmed.&rdquo;
              </blockquote>
            </figure>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

// useSearchParams() needs a Suspense boundary above it, or `next build` fails to prerender
// this route (missing-suspense-with-csr-bailout).
export default function BrowsePropertiesPage() {
  return (
    <Suspense fallback={null}>
      <BrowsePropertiesPageContent />
    </Suspense>
  );
}
