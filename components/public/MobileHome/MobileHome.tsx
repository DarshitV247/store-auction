"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { CurrencyPicker } from "@/components/currency/CurrencyPicker";
import { useDepartments } from "@/components/public/Categories/Categories";
import Footer from "@/components/public/Footer/Footer";
import Icon from "@/components/public/Icon/Icon";
import { MobileSearchBar, PublicTabBar } from "@/components/public/MobileChrome/MobileChrome";
import { useLandingData, type AuctionRow } from "@/components/public/LandingData/LandingDataProvider";
import {
  auctionClockTarget,
  auctionHref,
  countdownLabel,
  formatMoney,
  propertyHref,
  useNow,
} from "@/components/public/LandingData/catalogue";
import { cachedProperties } from "@/lib/api/public-cache";
import { useAuth } from "@/lib/auth/session-context";
import { useCurrency } from "@/lib/currency/store";
import { resolveMinioUrl } from "@/lib/utils/resolveMinioUrl";
import { auctionState } from "@/lib/auctions/clock";
import type { Property } from "@/types/property";

const FALLBACK_IMAGE = "/images/landing/lot-flying-tourbillon.webp";
const HERO_IMAGE = "/images/landing/hero-emerald-collier.webp";

/** How many lots the "More to explore" grid shows. */
const EXPLORE_COUNT = 8;

const QUICK_LINKS = [
  { label: "Live Auctions", href: "/live-auctions", icon: "gavel" },
  { label: "All Lots", href: "/browse-properties", icon: "grid_view" },
  { label: "Sell With Us", href: "/seller", icon: "sell" },
  { label: "How It Works", href: "/safe-and-secure", icon: "verified_user" },
  { label: "Contact", href: "/contact", icon: "call" },
];

function SectionHead({ title, href, action = "See all" }: { title: string; href?: string; action?: string }) {
  return (
    <div className="mb-3 flex items-end justify-between px-4">
      <h2 className="text-[18px] font-bold text-noir">{title}</h2>
      {href ? (
        <Link href={href} className="flex items-center gap-0.5 text-[13px] font-semibold text-brand-600">
          {action} <Icon name="chevron_right" size={16} />
        </Link>
      ) : null}
    </div>
  );
}

/** A side-scrolling row that runs to the screen edge, like an app shelf. */
function Shelf({ children }: { children: ReactNode }) {
  return <div className="no-scrollbar flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1">{children}</div>;
}

/** A lot in an auction: photo, live clock or opening time, current or opening bid. */
function AuctionCard({ row, now }: { row: AuctionRow; now: number }) {
  const { session } = useAuth();
  const { auction, property } = row;
  const live = auctionState(auction, now) === "live";
  const image = resolveMinioUrl(property?.image_url ?? null);
  const clock = countdownLabel(auctionClockTarget(auction, now), now);

  return (
    <Link href={auctionHref(auction, session)} className="w-[46vw] max-w-[220px] shrink-0 snap-start">
      <div className="relative aspect-square overflow-hidden rounded-xl bg-neutral-100">
        <Image
          src={image ?? FALLBACK_IMAGE}
          alt={property?.title ?? "Auction lot"}
          fill
          unoptimized={!!image}
          sizes="50vw"
          className="object-cover"
        />
        <span
          className={`absolute left-2 top-2 flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
            live ? "bg-danger-600 text-white" : "bg-noir/80 text-gold"
          }`}
        >
          {live ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> : null}
          {live ? `LIVE · ${clock}` : `Opens in ${clock}`}
        </span>
      </div>
      <p className="mt-2 line-clamp-2 text-[13.5px] font-medium leading-snug text-noir">
        {property?.title ?? "Auction lot"}
      </p>
      <p className="mt-1 text-[11px] text-neutral-500">{live ? "Current bid" : "Opening bid"}</p>
      <p className="font-label text-[16px] font-bold text-brand-600">
        {formatMoney(auction.current_bid ?? auction.opening_bid)}
      </p>
    </Link>
  );
}

/** A lot for sale: photo, category, title, price. */
function LotCard({ property }: { property: Property }) {
  const { session } = useAuth();
  const image = resolveMinioUrl(property.image_url);

  return (
    <Link href={propertyHref(property.id, session)} className="flex flex-col">
      <div className="relative aspect-square overflow-hidden rounded-xl bg-neutral-100">
        <Image
          src={image ?? FALLBACK_IMAGE}
          alt={property.title}
          fill
          unoptimized={!!image}
          sizes="50vw"
          className="object-cover"
        />
        <span className="absolute left-2 top-2 flex items-center gap-0.5 rounded-full bg-white/90 px-1.5 py-0.5 text-[10px] font-semibold text-noir">
          <Icon name="verified" size={12} className="text-brand-600" /> Vetted
        </span>
      </div>
      <p className="mt-2 text-[10.5px] uppercase tracking-wide text-neutral-500">{property.category_name}</p>
      <p className="line-clamp-2 text-[13.5px] font-medium leading-snug text-noir">{property.title}</p>
      <p className="mt-1 font-label text-[16px] font-bold text-brand-600">{formatMoney(property.reserve_price)}</p>
    </Link>
  );
}

/**
 * The landing page on phones and tablets, laid out like a shopping app: a search bar up top,
 * department tiles, a promo banner, then shelves of live lots, featured lots and upcoming sales,
 * and a bottom tab bar. The desktop landing page is unchanged.
 */
export default function MobileHome() {
  // Prices are in the visitor's currency; re-render when it changes.
  useCurrency();
  const { featured, auctions, errors } = useLandingData();
  const departments = useDepartments();
  const now = useNow();

  const live = auctions.live;
  const upcoming = auctions.upcoming;
  const featuredIds = new Set(featured.map((p) => p.id));
  const explore = cachedProperties()
    .filter((p) => !featuredIds.has(p.id))
    .slice(0, EXPLORE_COUNT);

  return (
    <div className="min-h-screen bg-neutral-50 lg:hidden">
      {/* Header: wordmark, currency, then the search bar - stays at the top while scrolling. */}
      <header className="sticky top-0 z-40 bg-noir px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <div className="mb-3 flex items-center justify-between">
          <Link href="/" aria-label="Provenix home">
            <Image
              src="/images/landing/logo-light.webp"
              alt="PROVENIX"
              width={480}
              height={96}
              priority
              className="h-7 w-auto object-contain"
            />
          </Link>
          <CurrencyPicker tone="light" alignRight />
        </div>
        <MobileSearchBar />
      </header>

      {/* Quick links under the search bar, like an app's chip row. */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto bg-charcoal px-4 py-2.5">
        {QUICK_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-ivory/15 px-3 py-1.5 text-[12.5px] text-ivory"
          >
            <Icon name={link.icon} size={15} className="text-gold" />
            {link.label}
          </Link>
        ))}
      </div>

      {/* Departments as round tiles. */}
      <section className="pt-5">
        <Shelf>
          {departments.map((dept) => (
            <Link key={dept.title} href={dept.href} className="flex w-[19vw] min-w-[68px] max-w-[96px] shrink-0 snap-start flex-col items-center gap-1.5">
              <span className="relative aspect-square w-full overflow-hidden rounded-full border-2 border-gold/60 bg-noir">
                <Image src={dept.image} alt={dept.title} fill sizes="20vw" className="object-cover" />
              </span>
              <span className="text-center text-[11.5px] font-medium leading-tight text-noir">{dept.short}</span>
            </Link>
          ))}
        </Shelf>
      </section>

      {/* Promo banner. */}
      <section className="px-4 pt-5">
        <Link href="/live-auctions" className="relative flex h-44 flex-col justify-end overflow-hidden rounded-2xl bg-noir p-4">
          <Image src={HERO_IMAGE} alt="" fill priority sizes="100vw" className="object-cover opacity-70" />
          <div className="absolute inset-0 bg-gradient-to-t from-noir via-noir/40 to-transparent" />
          <div className="relative">
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">Vetted · Escrow protected</span>
            <p className="mt-1 text-[20px] font-bold leading-tight text-ivory">Bid on rare jewellery, watches and art</p>
            <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-gold px-3 py-1.5 text-[12.5px] font-semibold text-noir">
              Enter the saleroom <Icon name="arrow_forward" size={15} />
            </span>
          </div>
        </Link>
      </section>

      {errors.auctions ? <p className="px-4 pt-6 text-sm text-danger-600">{errors.auctions}</p> : null}

      {live.length > 0 ? (
        <section className="pt-7">
          <SectionHead title="Live now" href="/live-auctions" />
          <Shelf>
            {live.map((row) => (
              <AuctionCard key={row.auction.id} row={row} now={now} />
            ))}
          </Shelf>
        </section>
      ) : null}

      {featured.length > 0 ? (
        <section className="pt-7">
          <SectionHead title="Featured lots" href="/browse-properties" />
          <div className="grid grid-cols-2 gap-x-3 gap-y-5 px-4">
            {featured.map((property) => (
              <LotCard key={property.id} property={property} />
            ))}
          </div>
        </section>
      ) : errors.featured ? (
        <p className="px-4 pt-6 text-sm text-danger-600">{errors.featured}</p>
      ) : null}

      {upcoming.length > 0 ? (
        <section className="pt-7">
          <SectionHead title="Coming up" href="/live-auctions" />
          <Shelf>
            {upcoming.map((row) => (
              <AuctionCard key={row.auction.id} row={row} now={now} />
            ))}
          </Shelf>
        </section>
      ) : null}

      {/* Why buy here, in one strip. */}
      <section className="mx-4 mt-7 grid grid-cols-3 divide-x divide-neutral-200 rounded-2xl bg-white py-4 text-center">
        {[
          { icon: "verified", label: "Certified appraisals" },
          { icon: "lock", label: "Escrow-protected payment" },
          { icon: "workspace_premium", label: "Provenance on record" },
        ].map((item) => (
          <div key={item.label} className="flex flex-col items-center gap-1 px-2">
            <Icon name={item.icon} size={22} className="text-brand-600" />
            <span className="text-[11px] leading-tight text-neutral-600">{item.label}</span>
          </div>
        ))}
      </section>

      {explore.length > 0 ? (
        <section className="pb-8 pt-7">
          <SectionHead title="More to explore" href="/browse-properties" />
          <div className="grid grid-cols-2 gap-x-3 gap-y-5 px-4">
            {explore.map((property) => (
              <LotCard key={property.id} property={property} />
            ))}
          </div>
        </section>
      ) : null}

      <Footer />
      <PublicTabBar />
    </div>
  );
}
