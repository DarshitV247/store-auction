"use client";

import Image from "next/image";
import { usePageLoading } from "@/components/public/PageData/pageLoading";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import Navbar from "@/components/public/Navbar/Navbar";
import Footer from "@/components/public/Footer/Footer";
import Icon from "@/components/public/Icon/Icon";
import { AuctionRow } from "@/components/public/Auctions/AuctionRow";
import Pagination from "@/components/public/Pagination/Pagination";
import ScrollStrip from "@/components/public/ScrollStrip/ScrollStrip";
import CustomSelect from "@/components/public/BrowseProperties/CustomSelect";
import {
  SECTION_Y,
  SHELL,
  auctionClockTarget,
  auctionHref,
  countdown,
  formatCompactMoney,
  formatMoney,
  useNow,
} from "@/components/public/LandingData/catalogue";
import { useAuth } from "@/lib/auth/session-context";
import { listPublicAuctions } from "@/lib/api/auctions";
import { getPublicProperty } from "@/lib/api/properties";
import { fetchCategories } from "@/lib/api/public-cache";
import { ApiRequestError } from "@/lib/api/client";
import { resolveMinioUrl } from "@/lib/utils/resolveMinioUrl";
import type { Auction } from "@/types/auction";
import type { CategoryTree } from "@/types/category";
import type { Property } from "@/types/property";
import { useCurrency } from "@/lib/currency/store";
import { auctionState } from "@/lib/auctions/clock";

type StatusTab = "all" | "live" | "upcoming";
type SortKey = "closing" | "highest" | "newest";

interface Row {
  auction: Auction;
  property: Property | null;
  /** The top-level department the lot belongs to, for the category strip. */
  department: CategoryTree | null;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** The headline lot: the live saleroom closing first, else the next to open. */
function FeaturedSaleroom({ row, now }: { row: Row; now: number }) {
  // Prices below are in the visitor's currency; re-render when it changes.
  useCurrency();
  const { session } = useAuth();
  const { auction } = row;
  const live = auctionState(auction, now) === "live";
  const c = countdown(auctionClockTarget(auction, now), now);
  const image = resolveMinioUrl(auction.image_url);
  const href = auctionHref(auction, session);
  return (
    <div className="flex flex-col">
      <Link href={href} className="group relative block aspect-[4/3] w-full overflow-hidden bg-white lg:aspect-auto lg:h-[clamp(220px,38vh,420px)]">
        {image ? (
          <Image src={image} alt={auction.title} fill priority unoptimized sizes="(min-width:1024px) 40vw, 100vw" className="object-contain p-[5%] transition-transform duration-[1200ms] group-hover:scale-105" />
        ) : (
          <div className="flex h-full items-center justify-center text-gold/30">
            <Icon name="gavel" size={64} weight={200} />
          </div>
        )}
        <span className="absolute left-4 top-4 flex items-center gap-1.5 border border-gold bg-noir/85 px-2.5 py-1 font-label text-[10px] font-semibold uppercase tracking-[0.16em] text-gold backdrop-blur-sm">
          <span className={`h-1.5 w-1.5 rounded-full bg-gold ${live ? "animate-pulse" : ""}`} />
          {live ? "Live saleroom" : "Opening soon"}
        </span>
      </Link>
      <div className="mt-5 flex items-center justify-between font-label text-[11px] uppercase tracking-[0.14em] text-champagne/70">
        <span>
          Lot {auction.id.replace(/-/g, "").slice(0, 6).toUpperCase()}
          {row.department ? ` · ${row.department.name}` : ""}
        </span>
        <span className="text-gold">{auction.category_name}</span>
      </div>
      <h2 className="mt-2 line-clamp-2 text-headline-sm font-bold text-ivory">
        <Link href={href} className="transition-colors hover:text-champagne">
          {auction.title}
        </Link>
      </h2>
      <div className="mt-4 flex items-end justify-between gap-4 border-t border-ivory/15 pt-4">
        <div>
          <span className="block font-label text-[10px] uppercase tracking-[0.16em] text-champagne/60">
            {live ? "Current bid" : "Opening bid"}
          </span>
          <span className="font-label text-price-display font-bold text-gold">
            {formatMoney(live ? (auction.current_bid ?? auction.opening_bid) : auction.opening_bid)}
          </span>
        </div>
        <div className="text-right">
          <span className="block font-label text-[10px] uppercase tracking-[0.16em] text-champagne/60">Bidders</span>
          <span className="font-label text-price-display font-bold text-ivory">{auction.bidder_count}</span>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between border-y border-ivory/15 py-3">
        <span className="font-label text-[10px] uppercase tracking-[0.16em] text-champagne/60">{live ? "Time remaining" : "Opens in"}</span>
        <span className="font-label text-headline-sm font-bold tabular-nums tracking-[0.06em] text-gold">
          {c.days > 0 ? `${pad(c.days)}D ` : ""}
          {pad(c.hours)} : {pad(c.mins)} : {pad(c.secs)}
        </span>
      </div>
      <Link
        href={href}
        className="label-caps mt-4 flex h-[52px] w-full items-center justify-center gap-2 rounded-[2px] bg-gold text-noir transition-colors hover:bg-champagne"
      >
        {live ? "Enter the saleroom" : "Preview the saleroom"} <Icon name="arrow_forward" size={16} />
      </Link>
    </div>
  );
}

export default function LiveAuctionsPage() {
  // Prices below are in the visitor's currency; re-render when it changes.
  useCurrency();
  const { accessToken, isLoading: authLoading } = useAuth();
  const now = useNow();
  const [rows, setRows] = useState<Row[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  usePageLoading(isLoading);
  const [error, setError] = useState<string | null>(null);
  const [favorited, setFavorited] = useState<Set<string>>(new Set());

  const [status, setStatus] = useState<StatusTab>("all");
  const [department, setDepartment] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("closing");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [auctions, tree] = await Promise.all([listPublicAuctions({ size: 100 }, accessToken), fetchCategories().catch(() => [] as CategoryTree[])]);
      const open = auctions.items.filter((a) => a.status !== "ended");
      const rootOf = (categoryId: string) =>
        tree.find((c) => c.id === categoryId) ?? tree.find((c) => c.children.some((ch) => ch.id === categoryId)) ?? null;
      const resolved = await Promise.all(
        open.map(async (auction) => ({
          auction,
          property: await getPublicProperty(auction.property_id, accessToken).catch(() => null),
          department: rootOf(auction.category_id),
        })),
      );
      setRows(resolved);
    } catch (err) {
      const message = err instanceof ApiRequestError ? err.message : "Failed to load auctions.";
      setError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }, [accessToken]);

  // Waits for a signed-in visitor's session: members also see First Look lots' auctions.
  useEffect(() => {
    if (!authLoading) void load();
  }, [load, authLoading]);

  function toggleFavorite(id: string) {
    setFavorited((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        toast.success("Removed from favourites");
      } else {
        next.add(id);
        toast.success("Added to favourites");
      }
      return next;
    });
  }

  const liveRows = rows.filter((r) => r.auction.status === "live");
  const upcomingRows = rows.filter((r) => r.auction.status === "upcoming");
  const totalBidders = rows.reduce((sum, r) => sum + r.auction.bidder_count, 0);
  const openBidValue = liveRows.reduce((sum, r) => sum + Number(r.auction.current_bid ?? 0), 0);

  const clockOf = (a: Auction) => new Date(auctionClockTarget(a)).getTime();
  const featured =
    [...liveRows].sort((a, b) => clockOf(a.auction) - clockOf(b.auction))[0] ??
    [...upcomingRows].sort((a, b) => clockOf(a.auction) - clockOf(b.auction))[0] ??
    null;

  // Departments that have open salerooms, with counts, for the strip.
  const departments = useMemo(() => {
    const counts = new Map<string, { category: CategoryTree; count: number }>();
    for (const r of rows) {
      if (!r.department) continue;
      const entry = counts.get(r.department.id) ?? { category: r.department, count: 0 };
      entry.count += 1;
      counts.set(r.department.id, entry);
    }
    return [...counts.values()].sort((a, b) => b.count - a.count);
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rows.filter(
      (r) =>
        (status === "all" || r.auction.status === status) &&
        (department === "all" || r.department?.id === department) &&
        (!q ||
          [r.auction.title, r.auction.address, r.auction.category_name, r.department?.name]
            .filter(Boolean)
            .some((v) => v!.toLowerCase().includes(q))),
    );
    const bid = (a: Auction) => Number(a.current_bid ?? a.opening_bid);
    return [...list].sort((x, y) =>
      sort === "highest"
        ? bid(y.auction) - bid(x.auction)
        : sort === "newest"
          ? new Date(y.auction.starts_at).getTime() - new Date(x.auction.starts_at).getTime()
          : clockOf(x.auction) - clockOf(y.auction),
    );
  }, [rows, status, department, search, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const statusCount = { all: rows.length, live: liveRows.length, upcoming: upcomingRows.length };

  return (
    <div className="min-h-screen bg-neutral-50">
      <Navbar overlay />

      {/* 1. Hero */}
      <section className="relative isolate flex w-full items-center overflow-hidden bg-noir text-ivory lg:min-h-[100svh]">
        <div aria-hidden="true" className="absolute -left-[10vw] top-[10vh] -z-10 h-[60vh] w-[60vh] rounded-full bg-gold/10 blur-3xl" />
        <div className={`${SHELL} grid grid-cols-1 items-center gap-[6vh] pb-[5vh] pt-[calc(5rem+4vh)] lg:grid-cols-12 lg:gap-[5vw]`}>
          <div className="flex flex-col lg:col-span-7">
            <span className="label-caps flex w-fit items-center gap-2 border border-gold/25 px-2.5 py-1 tracking-[0.18em] text-gold">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-gold" />
              </span>
              Saleroom schedules · Live now
            </span>
            <h1 className="mt-6 text-display-hero-mobile font-extrabold text-ivory lg:text-display-hero">Live Auctions</h1>
            <p className="mt-5 max-w-xl text-body-lg font-light text-champagne/85">
              Bid in real time, with protected checkout via certified independent appraisals. Every winning bid settles
              through secure P2P escrow, released only once the sale is confirmed.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-ivory/15 py-4 font-label text-[11px] uppercase tracking-[0.14em]">
              <span className="flex items-center gap-1.5 text-ivory">
                <span className="h-1.5 w-1.5 bg-gold" /> {isLoading ? "—" : liveRows.length} live now
              </span>
              <span className="h-3 w-px bg-ivory/20" />
              <span className="text-ivory">{isLoading ? "—" : upcomingRows.length} upcoming</span>
              <span className="h-3 w-px bg-ivory/20" />
              <span className="text-ivory">{isLoading ? "—" : totalBidders} bidders</span>
              <span className="h-3 w-px bg-ivory/20" />
              <span className="font-semibold text-gold">{isLoading ? "—" : formatCompactMoney(openBidValue)} in open bids</span>
            </div>
            <p className="mt-6 flex items-center gap-2 text-body-sm text-champagne/60">
              <Icon name="verified" size={16} className="text-gold" />
              KYC-verified bidders · protected checkout · secure P2P escrow
            </p>
          </div>

          <div className="lg:col-span-5">
            {isLoading ? (
              <div className="aspect-[4/3] w-full animate-pulse bg-charcoal lg:aspect-auto lg:h-[clamp(220px,38vh,420px)]" />
            ) : featured ? (
              <FeaturedSaleroom row={featured} now={now} />
            ) : (
              <div className="flex aspect-[4/3] flex-col items-center justify-center border border-ivory/15 text-center">
                <Icon name="gavel" size={40} weight={200} className="text-gold" />
                <p className="mt-4 text-title-lot font-bold text-ivory">No saleroom is open right now</p>
                <Link href="/browse-properties" className="label-caps mt-3 text-gold">
                  Browse the catalogue →
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. Departments with open salerooms */}
      {departments.length > 0 && (
        <section className="w-full border-b border-neutral-300/60 bg-neutral-50">
          <div className={`${SHELL} py-5`}>
            <ScrollStrip label="departments">
              <div role="tablist" aria-label="Departments" className="flex min-w-max items-center gap-[2.4vw] px-1 py-1">
                {[{ category: { id: "all", name: "All disciplines" }, count: rows.length }, ...departments].map((d) => {
                  const active = department === d.category.id;
                  return (
                    <button
                      key={d.category.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setDepartment(d.category.id);
                        setPage(1);
                      }}
                      className={`label-caps relative flex items-center gap-2 whitespace-nowrap pb-2 transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-gold after:transition-transform ${
                        active ? "text-brand-600 after:scale-x-100" : "text-neutral-500 after:scale-x-0 hover:text-noir"
                      }`}
                    >
                      {active && <span className="h-1.5 w-1.5 rounded-full bg-gold" />}
                      {d.category.name} <span className="text-neutral-400">({d.count})</span>
                    </button>
                  );
                })}
              </div>
            </ScrollStrip>
          </div>
        </section>
      )}

      {/* 3. Schedule */}
      <section className={`w-full bg-neutral-50 ${SECTION_Y} !pt-[6vh]`}>
        <div className={SHELL}>
          <div className="mb-[3vh] grid grid-cols-1 items-end gap-6 border-b border-neutral-300/60 pb-[3vh] md:grid-cols-[1fr_minmax(200px,280px)_170px_110px] md:gap-[2.4vw]">
            <div role="tablist" className="flex flex-wrap gap-x-[2.4vw] gap-y-3 max-md:gap-x-6">
              {(
                [
                  ["all", "All salerooms"],
                  ["live", "Live now"],
                  ["upcoming", "Upcoming"],
                ] as [StatusTab, string][]
              ).map(([key, label]) => {
                const active = status === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setStatus(key);
                      setPage(1);
                    }}
                    className={`label-caps relative pb-2 transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-gold after:transition-transform ${
                      active ? "text-noir after:scale-x-100" : "text-neutral-500 after:scale-x-0 hover:text-noir"
                    }`}
                  >
                    {label} {!isLoading && `(${statusCount[key]})`}
                  </button>
                );
              })}
            </div>
            <label className="relative flex flex-col gap-1">
              <span className="font-label text-[10px] uppercase tracking-[0.16em] text-neutral-500">Search</span>
              <Icon name="search" size={17} className="absolute bottom-2.5 left-0 text-neutral-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Title, place or department"
                className="w-full rounded-none border-0 border-b border-neutral-300 bg-transparent px-0 pb-2 pl-7 pt-1 text-body-md text-noir outline-none ring-0 transition-colors placeholder:text-neutral-500 focus:border-gold focus:ring-0"
              />
            </label>
            <div className="flex flex-col gap-1">
              <span className="font-label text-[10px] uppercase tracking-[0.16em] text-neutral-500">Sort</span>
              <CustomSelect
                value={sort}
                onChange={(v) => {
                  setSort(v as SortKey);
                  setPage(1);
                }}
                className="w-full"
                options={[
                  { value: "closing", label: "Closing soonest" },
                  { value: "highest", label: "Highest bid" },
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
                className="w-full"
                options={[
                  { value: "5", label: "05" },
                  { value: "10", label: "10" },
                  { value: "25", label: "25" },
                ]}
              />
            </div>
          </div>

          {isLoading ? (
            <div aria-busy="true" aria-label="Loading auctions">
              {[0, 1, 2].map((i) => (
                <div key={i} className="grid grid-cols-1 items-center gap-6 border-b border-neutral-300/60 py-[4.5vh] lg:grid-cols-12 lg:gap-[2.4vw]">
                  <div className="aspect-[4/3] w-full animate-pulse bg-neutral-200 lg:col-span-2" />
                  <div className="space-y-3 lg:col-span-5">
                    <div className="h-3 w-40 animate-pulse bg-neutral-200" />
                    <div className="h-7 w-3/4 animate-pulse bg-neutral-200" />
                    <div className="h-3 w-1/2 animate-pulse bg-neutral-200" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="py-[10vh] text-center">
              <p className="text-body-md text-danger-600">{error}</p>
              <button type="button" onClick={() => void load()} className="label-caps mt-4 border-b border-noir pb-1 text-noir">
                Try again
              </button>
            </div>
          ) : pageItems.length === 0 ? (
            <div className="py-[10vh] text-center">
              <Icon name="gavel" size={36} weight={200} className="text-gold" />
              <p className="mt-4 font-display text-title-lot font-bold text-noir">
                {search ? "No salerooms match your search" : "No salerooms in this schedule right now"}
              </p>
              <p className="mt-1 text-body-sm text-neutral-500">New salerooms open every week. Browse the catalogue meanwhile.</p>
              <Link href="/browse-properties" className="label-caps mt-5 inline-flex items-center gap-1 border-b border-noir pb-1 text-noir">
                Browse the catalogue <Icon name="arrow_forward" size={14} />
              </Link>
            </div>
          ) : (
            <>
              <div>
                {pageItems.map(({ auction, property }) => (
                  <AuctionRow
                    key={auction.id}
                    auction={auction}
                    property={property}
                    now={now}
                    imageAction={
                      <button
                        type="button"
                        onClick={() => toggleFavorite(auction.id)}
                        aria-label={favorited.has(auction.id) ? "Remove from favourites" : "Save to favourites"}
                        aria-pressed={favorited.has(auction.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-noir/60 text-ivory backdrop-blur-sm transition-colors hover:bg-noir"
                      >
                        <Icon name="star" size={16} filled={favorited.has(auction.id)} className={favorited.has(auction.id) ? "text-gold" : ""} />
                      </button>
                    }
                  />
                ))}
              </div>
              <Pagination page={currentPage} totalPages={totalPages} onChange={setPage} />
            </>
          )}
        </div>
      </section>

      {/* 4. Past results */}
      <section className="w-full border-y border-neutral-300/60 bg-neutral-100">
        <div className={`${SHELL} flex flex-col items-start justify-between gap-5 py-[5vh] sm:flex-row sm:items-center`}>
          <div className="flex items-center gap-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold/40 text-brand-600">
              <Icon name="gavel" size={20} />
            </span>
            <div>
              <p className="text-body-md font-medium text-noir">Looking for something that isn&apos;t in a saleroom yet?</p>
              <p className="text-body-sm text-neutral-500">Every published lot is in the catalogue, ready to buy or to watch for its auction.</p>
            </div>
          </div>
          <Link href="/browse-properties" className="label-caps flex shrink-0 items-center gap-1 text-brand-600 transition-colors hover:text-noir">
            Browse the catalogue <Icon name="arrow_forward" size={15} />
          </Link>
        </div>
      </section>

      {/* 5. How bidding works */}
      <section className={`w-full bg-noir text-ivory ${SECTION_Y}`}>
        <div className={SHELL}>
          <div className="mb-[6vh] flex flex-col justify-between gap-4 border-b border-ivory/15 pb-6 md:flex-row md:items-end">
            <div>
              <span className="label-caps text-gold">How bidding works</span>
              <h2 className="mt-1 text-headline-lg-mobile font-bold text-ivory lg:text-headline-lg">The live bidding protocol</h2>
            </div>
            <p className="max-w-md text-body-md text-champagne/75">Three steps from your first look to a piece in your hands.</p>
          </div>
          <div className="grid grid-cols-1 gap-[5vh] md:grid-cols-3 md:gap-0 md:divide-x md:divide-ivory/15">
            {[
              { title: "Verify (KYC)", body: "Complete identity verification once. After that you can bid in any saleroom open to you.", tag: "One-time check", icon: "badge" },
              { title: "Bid live", body: "Watch the current bid update in real time and bid with one tap using the saleroom’s set steps.", tag: "Real-time updates", icon: "bolt" },
              { title: "Settle in escrow", body: "Your payment is held in escrow and released to the consignor only once the sale is confirmed.", tag: "Escrow protected", icon: "lock" },
            ].map((step, i) => (
              <div key={step.title} className={`flex flex-col gap-4 ${i > 0 ? "md:pl-[3vw]" : ""} ${i < 2 ? "md:pr-[3vw]" : ""}`}>
                <span className="font-display text-display-hero-mobile font-bold leading-none text-gold/35 lg:text-display-hero">{pad(i + 1)}</span>
                <h3 className="text-headline-sm font-bold text-ivory">{step.title}</h3>
                <p className="text-body-md font-light text-champagne/75">{step.body}</p>
                <span className="label-caps mt-auto flex items-center gap-1.5 pt-2 text-gold">
                  <Icon name={step.icon} size={15} /> {step.tag}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
