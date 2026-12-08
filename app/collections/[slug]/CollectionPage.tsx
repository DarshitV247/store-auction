"use client";

import Image from "next/image";
import { usePageLoading } from "@/components/public/PageData/pageLoading";
import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Navbar from "@/components/public/Navbar/Navbar";
import Footer from "@/components/public/Footer/Footer";
import Icon from "@/components/public/Icon/Icon";
import Pagination from "@/components/public/Pagination/Pagination";
import ScrollStrip from "@/components/public/ScrollStrip/ScrollStrip";
import CustomSelect from "@/components/public/BrowseProperties/CustomSelect";
import { FeaturedAssetCard } from "@/components/public/FeaturedAssets/FeaturedAssetCard";
import { SECTION_Y, SHELL, formatMoney, lotLabel, propertyHref } from "@/components/public/LandingData/catalogue";
import { departmentBySlug, departmentCategory, type SpecFilter } from "@/components/public/Department/departments";
import { fetchAuctions, fetchCategories, fetchProperties } from "@/lib/api/public-cache";
import { resolveMinioUrl } from "@/lib/utils/resolveMinioUrl";
import { useAuth } from "@/lib/auth/session-context";
import type { Auction } from "@/types/auction";
import type { CategoryTree } from "@/types/category";
import type { Property } from "@/types/property";
import { trackSearch } from "@/lib/tracking/visitor";
import { rankByInterest, useInterestProfile } from "@/lib/tracking/interest";
import { useCurrency } from "@/lib/currency/store";

const PAGE_SIZE = 12;

type SortKey = "featured" | "ending" | "price_desc" | "price_asc" | "newest";

const SORTS: { value: SortKey; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "ending", label: "Ending soonest" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "newest", label: "Newest catalogued" },
];

function specValue(p: Property, field: string): string {
  return String(p.custom_fields?.[field] ?? "").trim();
}

function matchesFilter(p: Property, filter: SpecFilter, choice: string): boolean {
  if (!choice) return true;
  const value = specValue(p, filter.field);
  return filter.mode === "keywords" ? value.toLowerCase().includes(choice.toLowerCase()) : value === choice;
}

/** One of the three hand-picked lots: a large photograph and catalogue type underneath. */
function SelectionLot({ lot, index, tall }: { lot: Property; index: number; tall?: boolean }) {
  // Prices below are in the visitor's currency; re-render when it changes.
  useCurrency();
  const { session } = useAuth();
  const image = resolveMinioUrl(lot.image_url);
  return (
    <Link href={propertyHref(lot.id, session)} className="group flex min-h-0 flex-col lg:h-full">
      {/* On desktop the photograph takes whatever height is left after the text, so the whole
          selection fits one screen; on mobile it keeps a fixed ratio. */}
      <div className={`relative w-full overflow-hidden bg-white lg:aspect-auto lg:min-h-0 lg:flex-1 ${tall ? "aspect-[3/4]" : "aspect-[16/10]"}`}>
        {image && (
          <Image
            src={image}
            alt={lot.title}
            fill
            unoptimized
            sizes={tall ? "(min-width:1024px) 50vw, 100vw" : "(min-width:1024px) 36vw, 100vw"}
            className="object-cover transition-transform duration-[1200ms] group-hover:scale-105"
          />
        )}
        <span className="absolute left-4 top-4 bg-ivory/90 px-2.5 py-1 font-label text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-700 backdrop-blur-sm">
          {lotLabel(index)}
          {tall ? " · Spotlight" : ""}
        </span>
      </div>
      <div className={`shrink-0 ${tall ? "pt-5" : "pt-3"}`}>
        <span className="label-caps text-neutral-500">{lot.category_name}</span>
        <h3 className={`mt-1 line-clamp-1 font-semibold text-noir transition-colors group-hover:text-brand-600 ${tall ? "text-headline-sm" : "text-title-lot"}`}>
          {lot.title}
        </h3>
        <div className={`flex items-end justify-between gap-4 border-t border-neutral-300/60 ${tall ? "mt-4 pt-4" : "mt-3 pt-3"}`}>
          <div>
            <span className="block font-label text-[10px] uppercase tracking-[0.16em] text-neutral-500">Reserve</span>
            <span className="font-label text-price-display font-bold text-brand-600">{formatMoney(lot.reserve_price)}</span>
          </div>
          <span className="label-caps flex items-center gap-1 pb-1.5 text-noir">
            View lot <Icon name="arrow_forward" size={14} className="transition-transform group-hover:translate-x-1" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export default function DepartmentPage() {
  // Prices below are in the visitor's currency; re-render when it changes.
  useCurrency();
  const params = useParams<{ slug: string }>();
  const department = departmentBySlug(params.slug);
  if (!department) notFound();

  const [tree, setTree] = useState<CategoryTree[]>([]);
  const [allLots, setAllLots] = useState<Property[]>([]);
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [loading, setLoading] = useState(true);
  usePageLoading(loading);
  const [failed, setFailed] = useState(false);

  const [sub, setSub] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<SortKey>("featured");
  // "Featured" puts what this visitor is interested in first (lib/tracking/interest.ts).
  const interest = useInterestProfile();
  const [page, setPage] = useState(1);

  // Served from the public cache when the visitor came through the landing page.
  useEffect(() => {
    let active = true;
    Promise.all([fetchCategories(), fetchProperties(), fetchAuctions()])
      .then(([categories, properties, auctionList]) => {
        if (!active) return;
        setTree(categories);
        setAllLots(properties);
        setAuctions(auctionList);
      })
      .catch(() => active && setFailed(true))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const root = department ? departmentCategory(department, tree) : null;
  const subcats = useMemo(() => root?.children ?? [], [root]);
  const deptIds = useMemo(() => new Set(root ? [root.id, ...subcats.map((c) => c.id)] : []), [root, subcats]);

  // Report what the visitor searches for in this collection (agency visitor leads), debounced.
  useEffect(() => {
    if (!search.trim()) return;
    const timer = setTimeout(() => trackSearch(search, root?.id ?? null), 1500);
    return () => clearTimeout(timer);
  }, [search, root?.id]);
  const lots = useMemo(() => allLots.filter((p) => deptIds.has(p.category_id)), [allLots, deptIds]);

  const auctionByLot = useMemo(() => {
    const map = new Map<string, Auction>();
    for (const a of auctions) if (a.status !== "ended" && !map.has(a.property_id)) map.set(a.property_id, a);
    return map;
  }, [auctions]);
  const liveCount = lots.filter((p) => auctionByLot.get(p.id)?.status === "live").length;

  // Each sub-category's lot count and the first photograph in it, for the strip.
  const subStats = useMemo(
    () =>
      subcats.map((c) => {
        const inSub = lots.filter((p) => p.category_id === c.id);
        return { category: c, count: inSub.length, image: resolveMinioUrl(inSub.find((p) => p.image_url)?.image_url) };
      }),
    [subcats, lots],
  );

  // The three most valuable photographed lots in the chosen sub-category (or the whole
  // department under "All"), so the highlights follow the strip above them.
  const selection = useMemo(
    () =>
      lots
        .filter((p) => p.image_url && (sub === "all" || p.category_id === sub))
        .sort((a, b) => Number(b.reserve_price) - Number(a.reserve_price))
        .slice(0, 3),
    [lots, sub],
  );
  const subName = sub === "all" ? null : subcats.find((c) => c.id === sub)?.name ?? null;

  // Filter options: the distinct values found in this department, or the configured keywords.
  const filterOptions = useMemo(
    () =>
      (department?.filters ?? []).map((f) => {
        const values =
          f.mode === "keywords"
            ? (f.keywords ?? []).filter((k) => lots.some((p) => matchesFilter(p, f, k)))
            : [...new Set(lots.map((p) => specValue(p, f.field)).filter(Boolean))].sort();
        return { filter: f, values };
      }),
    [department, lots],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = lots.filter(
      (p) =>
        (sub === "all" || p.category_id === sub) &&
        (!q || p.title.toLowerCase().includes(q) || p.id.replace(/-/g, "").startsWith(q.replace(/^lot\s*/, ""))) &&
        (department?.filters ?? []).every((f) => matchesFilter(p, f, choices[f.field] ?? "")),
    );
    const ends = (p: Property) => {
      const a = auctionByLot.get(p.id);
      return a ? new Date(a.ends_at).getTime() : Number.POSITIVE_INFINITY;
    };
    switch (sort) {
      case "ending":
        return [...rows].sort((a, b) => ends(a) - ends(b));
      case "price_desc":
        return [...rows].sort((a, b) => Number(b.reserve_price) - Number(a.reserve_price));
      case "price_asc":
        return [...rows].sort((a, b) => Number(a.reserve_price) - Number(b.reserve_price));
      case "newest":
        return [...rows].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      default:
        return rankByInterest(rows, interest, (p) => p);
    }
  }, [lots, sub, search, choices, sort, department, auctionByLot, interest]);

  if (!department) return null;

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const resetPage = () => setPage(1);

  const underline =
    "w-full rounded-none border-0 border-b bg-transparent px-0 py-2.5 text-body-md outline-none ring-0 transition-colors focus:border-gold focus:ring-0";

  return (
    <div className="min-h-screen bg-neutral-50">
      <Navbar overlay />

      {/* 1. Hero */}
      <section className="relative isolate flex min-h-[44vh] w-full items-center overflow-hidden bg-noir text-ivory lg:min-h-[85vh]">
        <div aria-hidden="true" className="absolute inset-y-0 right-0 -z-10 w-full lg:w-[65%]">
          <Image src={department.heroImage} alt={department.heroAlt} fill priority sizes="65vw" className="object-cover opacity-90" />
          <div className="absolute inset-0 bg-gradient-to-r from-noir via-noir/70 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-noir via-transparent to-transparent" />
        </div>
        <div className={`${SHELL} pb-8 pt-24 lg:pb-[10vh] lg:pt-[calc(5rem+10vh)]`}>
          <div className="flex max-w-xl flex-col">
            <span className="label-caps flex items-center gap-2 tracking-[0.18em] text-gold">
              <span className="h-1.5 w-1.5 bg-gold" />
              Department {department.number} · {department.eyebrow}
            </span>
            <h1 className="mt-5 text-display-hero-mobile font-extrabold text-ivory lg:text-display-hero">{department.title}</h1>
            <p className="mt-6 text-body-lg font-light text-champagne/90">{department.intro}</p>
            <div className="my-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-ivory/10 py-4 font-label text-[11px] uppercase tracking-[0.14em] text-ivory/90">
              <span>{loading ? "—" : lots.length} lots</span>
              <span className="h-3 w-px bg-ivory/20" />
              <span className="flex items-center gap-1.5 text-gold">
                <span className={`h-1.5 w-1.5 rounded-full bg-gold ${liveCount > 0 ? "animate-pulse" : ""}`} />
                {loading ? "—" : liveCount} live now
              </span>
              <span className="h-3 w-px bg-ivory/20" />
              <span>{department.credential}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
              <a href="#collection" className="label-caps group flex items-center gap-1.5 text-ivory transition-colors hover:text-gold">
                View the collection <Icon name="arrow_forward" size={15} className="transition-transform group-hover:translate-x-1" />
              </a>
              <Link href="/seller" className="label-caps group flex items-center gap-1.5 text-gold transition-colors hover:text-champagne">
                {department.consignLabel} <Icon name="arrow_forward" size={15} className="transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Sub-category strip */}
      {subStats.length > 0 && (
        <section className="w-full border-b border-neutral-300/60 bg-neutral-50">
          <div className={`${SHELL} py-6`}>
          <ScrollStrip label="sub-categories">
            <div role="tablist" aria-label="Sub-categories" className="flex min-w-max items-center gap-[2.4vw]">
              {[{ category: { id: "all", name: "All" }, count: lots.length, image: resolveMinioUrl(lots.find((p) => p.image_url)?.image_url) }, ...subStats].map(
                (s, i) => {
                  const active = sub === s.category.id;
                  return (
                    <div key={s.category.id} className="flex items-center gap-[2.4vw]">
                      {i > 0 && <span aria-hidden="true" className="h-8 w-px bg-neutral-300/60" />}
                      <button
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setSub(s.category.id);
                          resetPage();
                        }}
                        className={`group relative flex flex-col items-center gap-2 pb-2 transition-colors ${active ? "text-brand-600" : "text-neutral-500 hover:text-noir"}`}
                      >
                        <span className={`relative h-11 w-11 overflow-hidden rounded-full border bg-white p-0.5 transition-colors ${active ? "border-gold" : "border-neutral-300 group-hover:border-neutral-500"}`}>
                          {s.image ? (
                            <Image src={s.image} alt="" width={44} height={44} unoptimized className="h-full w-full rounded-full object-cover" />
                          ) : (
                            <Icon name="diamond" size={18} className="m-auto mt-2.5 block text-gold/50" />
                          )}
                        </span>
                        <span className={`label-caps whitespace-nowrap ${active ? "font-semibold" : ""}`}>
                          {s.category.name} <span className="text-neutral-400">{s.count}</span>
                        </span>
                        {active && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-gold" />}
                      </button>
                    </div>
                  );
                },
              )}
            </div>
          </ScrollStrip>
          </div>
        </section>
      )}

      {/* 3. Curators' selection: one screen tall on desktop, and it follows the sub-category strip. */}
      {lots.length > 0 && (
        <section className="flex w-full flex-col bg-neutral-50 py-[8vh] lg:h-[100svh] lg:min-h-[640px] lg:pb-[5vh] lg:pt-[calc(5rem+3vh)]">
          <div className={`${SHELL} flex min-h-0 flex-1 flex-col`}>
            <div className="mb-[4vh] flex shrink-0 flex-col justify-between gap-4 border-b border-neutral-300/60 pb-5 md:flex-row md:items-end">
              <div>
                <span className="label-caps text-brand-600">Curated highlights{subName ? ` · ${subName}` : ""}</span>
                <h2 className="mt-1 text-headline-lg-mobile font-bold text-noir lg:text-headline-lg">{department.selectionTitle}</h2>
              </div>
              <p className="max-w-sm text-body-md text-neutral-600">{department.selectionIntro}</p>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={sub}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="flex min-h-0 flex-1 flex-col"
              >
                {selection.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center py-[8vh] text-center">
                    <Icon name="diamond" size={36} weight={200} className="text-gold" />
                    <p className="mt-4 font-display text-title-lot font-bold text-noir">Nothing photographed in {subName ?? "this department"} yet</p>
                    <p className="mt-1 text-body-sm text-neutral-500">New lots are catalogued every week.</p>
                  </div>
                ) : (
                  <div className="grid min-h-0 flex-1 grid-cols-1 gap-[6vh] lg:grid-cols-12 lg:grid-rows-1 lg:gap-[4vw]">
                    <div className="min-h-0 lg:col-span-7">
                      <SelectionLot lot={selection[0]} index={0} tall />
                    </div>
                    {selection.length > 1 && (
                      <div className="flex min-h-0 flex-col gap-[4vh] lg:col-span-5">
                        {selection.slice(1).map((lot, i) => (
                          <div key={lot.id} className="min-h-0 lg:flex-1">
                            <SelectionLot lot={lot} index={i + 1} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </section>
      )}

      {/* 4. The collection */}
      <section id="collection" className={`w-full scroll-mt-20 border-t border-neutral-300/60 bg-neutral-100 ${SECTION_Y}`}>
        <div className={SHELL}>
          <div className="mb-[2vh] flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <span className="label-caps text-brand-600">The collection</span>
              <h2 className="mt-1 text-headline-lg-mobile font-bold text-noir lg:text-headline-lg">
                {sub === "all" ? `All ${department.title.toLowerCase()}` : subcats.find((c) => c.id === sub)?.name}
              </h2>
            </div>
            <span className="font-label text-[11px] uppercase tracking-[0.14em] text-brand-600">
              <span className="text-[20px] font-bold tracking-tight text-noir">{filtered.length}</span> lots catalogued
            </span>
          </div>

          <div className="mb-[6vh] grid grid-cols-1 items-end gap-6 border-b border-neutral-300/60 pb-[4vh] sm:grid-cols-2 lg:grid-cols-[minmax(220px,1fr)_repeat(3,minmax(150px,200px))] lg:gap-[2.4vw]">
            <label className="relative flex flex-col gap-1 sm:col-span-2 lg:col-span-1">
              <span className="font-label text-[10px] uppercase tracking-[0.16em] text-neutral-500">Search</span>
              <Icon name="search" size={17} className="absolute bottom-2.5 left-0 text-neutral-500" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  resetPage();
                }}
                placeholder="Title or lot number"
                className={`${underline} border-neutral-300 pl-7 text-noir placeholder:text-neutral-500`}
              />
            </label>
            {filterOptions.map(({ filter, values }) => (
              <div key={filter.field} className="flex flex-col gap-1">
                <span className="font-label text-[10px] uppercase tracking-[0.16em] text-neutral-500">{filter.label}</span>
                <CustomSelect
                  value={choices[filter.field] ?? ""}
                  onChange={(v) => {
                    setChoices((prev) => ({ ...prev, [filter.field]: v }));
                    resetPage();
                  }}
                  className="w-full"
                  options={[{ value: "", label: `All` }, ...values.map((v) => ({ value: v, label: v }))]}
                />
              </div>
            ))}
            <div className="flex flex-col gap-1">
              <span className="font-label text-[10px] uppercase tracking-[0.16em] text-neutral-500">Sort</span>
              <CustomSelect
                value={sort}
                onChange={(v) => {
                  setSort(v as SortKey);
                  resetPage();
                }}
                className="w-full"
                options={SORTS}
              />
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-x-[2.4vw] gap-y-[7vh] sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="aspect-[4/5] w-full animate-pulse bg-neutral-200" />
              ))}
            </div>
          ) : failed ? (
            <p className="py-[8vh] text-center text-body-md text-danger-600">The collection could not be loaded. Please refresh the page.</p>
          ) : pageItems.length === 0 ? (
            <div className="py-[8vh] text-center">
              <Icon name="search_off" size={36} weight={200} className="text-gold" />
              <p className="mt-4 font-display text-title-lot font-bold text-noir">No lots match these filters</p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setChoices({});
                  setSub("all");
                  resetPage();
                }}
                className="label-caps mt-4 border-b border-noir pb-1 text-noir"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-x-[2.4vw] gap-y-[7vh] sm:grid-cols-2 xl:grid-cols-4">
                {pageItems.map((lot, i) => (
                  <FeaturedAssetCard
                    key={lot.id}
                    property={lot}
                    auction={auctionByLot.get(lot.id) ?? null}
                    index={(currentPage - 1) * PAGE_SIZE + i}
                    linkTo="lot"
                  />
                ))}
              </div>
              <Pagination page={currentPage} totalPages={totalPages} onChange={setPage} />
            </>
          )}
        </div>
      </section>

      {/* 5. The promise */}
      <section className={`w-full bg-noir text-ivory ${SECTION_Y}`}>
        <div className={SHELL}>
          <div className="mb-[6vh] max-w-2xl">
            <span className="label-caps text-gold">{department.promise.eyebrow}</span>
            <h2 className="mt-1 text-headline-lg-mobile font-bold text-ivory lg:text-headline-lg">{department.promise.title}</h2>
          </div>
          <div className="grid grid-cols-1 border-y border-ivory/10 md:grid-cols-3 md:divide-x md:divide-ivory/10">
            {department.promise.items.map((item, i) => (
              <div
                key={item.title}
                className={`flex flex-col gap-3 py-[5vh] md:px-[2.4vw] ${i === 0 ? "md:pl-0" : ""} ${i === 2 ? "md:pr-0" : ""} ${
                  i > 0 ? "max-md:border-t max-md:border-ivory/10" : ""
                }`}
              >
                <Icon name={item.icon} size={30} weight={250} className="text-gold" />
                <h3 className="mt-3 text-title-lot font-bold text-ivory">{item.title}</h3>
                <p className="text-body-md font-light text-champagne/75">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. How to read a lot */}
      <section className={`w-full bg-neutral-50 ${SECTION_Y}`}>
        <div className={SHELL}>
          <div className="mb-[6vh] flex flex-col justify-between gap-4 border-b border-neutral-300/60 pb-6 md:flex-row md:items-end">
            <div>
              <span className="label-caps text-brand-600">The specialist’s glossary</span>
              <h2 className="mt-1 text-headline-lg-mobile font-bold text-noir lg:text-headline-lg">How to read a lot</h2>
            </div>
            <p className="max-w-sm text-body-md text-neutral-600">{department.glossary.intro}</p>
          </div>
          <div className="grid grid-cols-1 gap-[5vh] sm:grid-cols-2 lg:grid-cols-4 lg:gap-[2.4vw]">
            {department.glossary.items.map((item, i) => (
              <div key={item.title} className="flex flex-col border-t border-neutral-300/60 pt-5">
                <span className="font-display text-[56px] font-bold leading-none text-gold/35">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-4 text-title-lot font-bold text-noir">{item.title}</h3>
                <p className="mt-2 text-body-sm leading-relaxed text-neutral-600">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
