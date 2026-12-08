"use client";

import Image from "next/image";
import Link from "next/link";
import Icon from "@/components/public/Icon/Icon";
import { useAuth } from "@/lib/auth/session-context";
import { useLandingData } from "@/components/public/LandingData/LandingDataProvider";
import {
  auctionClockTarget,
  auctionHref,
  countdownLabel,
  formatMoney,
  propertyHref,
  useNow,
} from "@/components/public/LandingData/catalogue";
import { cachedProperties } from "@/lib/api/public-cache";
import { useCurrency } from "@/lib/currency/store";
import { auctionState } from "@/lib/auctions/clock";

/** The emerald and diamond collier from the approved design (ui.html). */
const HERO_IMAGE = "/images/landing/hero-emerald-collier.webp";

/** A text call to action: label, arrow and a gold hairline that draws in on hover. */
function TextLink({ href, children, tone }: { href: string; children: React.ReactNode; tone: "light" | "gold" }) {
  return (
    <Link
      href={href}
      className={`group label-caps relative inline-flex items-center gap-2 pb-2 tracking-[0.18em] ${
        tone === "gold" ? "text-gold" : "text-ivory"
      }`}
    >
      {children}
      <Icon name="arrow_forward" size={16} className="transition-transform duration-300 group-hover:translate-x-1" />
      <span className="absolute inset-x-0 bottom-0 h-px bg-current opacity-30" />
      <span className="absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-gold transition-transform duration-500 group-hover:scale-x-100" />
    </Link>
  );
}

export default function Hero() {
  // Prices below are in the visitor's currency; re-render when it changes.
  useCurrency();
  const { session } = useAuth();
  // Already fetched by the preloader, so the hero renders complete on its first frame.
  const { auctions, featured } = useLandingData();
  const now = useNow();

  // The lot on the plate: a live auction when there is one, then the next to open, then a featured lot.
  const auction = (auctions.live[0] ?? auctions.upcoming[0] ?? auctions.all[0])?.auction ?? null;
  const fallback = featured[0] ?? null;

  const title = auction?.title ?? fallback?.title ?? null;
  const category = auction?.category_name ?? fallback?.category_name ?? null;
  const plateHref = auction
    ? auctionHref(auction, session)
    : fallback
      ? propertyHref(fallback.id, session)
      : "/browse-properties";
  const catalogueSize = cachedProperties().length;
  const isLive = auction ? auctionState(auction, now) === "live" : false;

  return (
    <section className="relative isolate flex min-h-[100svh] w-full overflow-hidden bg-noir text-ivory">
      {/* The campaign photograph, edge to edge across the full screen. */}
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <Image
          src={HERO_IMAGE}
          alt=""
          fill
          priority
          // Served as is: the file is already a small webp, and on the server the image optimizer's
          // request for this photo at 1920px hung (the photo never showed, the tab kept loading).
          unoptimized
          sizes="100vw"
          className="object-cover object-[70%_center] opacity-70 lg:opacity-100"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-noir via-noir/75 to-transparent lg:via-noir/30" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-noir to-transparent" />
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute -left-[10vw] top-[10vh] -z-10 h-[60vh] w-[60vh] rounded-full bg-gold/10 blur-3xl" />

      <div className="flex w-full flex-col justify-between gap-[6vh] px-[6vw] pb-[7vh] pt-[calc(5rem+10vh)]">
        <div className="flex max-w-[44rem] flex-col items-start gap-[3.2vh] lg:max-w-[52vw]">
          <span className="label-caps flex items-center gap-2.5 tracking-[0.22em] text-gold">
            <span className="h-1.5 w-1.5 animate-ping rounded-full bg-gold" />
            The Provenix Saleroom · Jewellery First
          </span>

          <h1 className="text-display-hero-mobile lg:text-display-hero font-extrabold leading-[1.02] text-ivory">
            Rare Pieces.
            <br />
            <span className="font-semibold text-champagne">Openly Contested.</span>
          </h1>

          <p className="max-w-[34rem] text-body-lg font-light leading-relaxed text-champagne/85">
            Curated high jewellery, horological masterworks and rare collectibles, with protected checkout via
            certified independent appraisals and a secure P2P escrow framework.
          </p>

          <div className="flex flex-wrap items-center gap-x-[3vw] gap-y-4 pt-[1vh]">
            <TextLink href="/live-auctions" tone="light">Explore Live Auctions</TextLink>
            <TextLink href="/seller" tone="gold">Consign a Piece</TextLink>
          </div>
        </div>

        {/* What is in the saleroom now: an inline line divided by hairlines, not a panel. */}
        {title && (
          <div className="flex flex-col gap-4 border-t border-ivory/15 pt-[3vh] lg:max-w-[40vw]">
            <Link href={plateHref} className="group min-w-0">
              <span className="label-caps tracking-[0.18em] text-gold">
                {isLive ? "In the saleroom now" : "Next in the saleroom"}
                {category ? ` · ${category}` : ""}
              </span>
              <p className="mt-1 line-clamp-1 font-display text-title-lot font-bold text-ivory transition-colors group-hover:text-champagne">
                {title}
              </p>
            </Link>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-label text-[11px] uppercase tracking-[0.14em] text-champagne/80">
              {auction ? (
                <>
                  <span className="flex items-center gap-2 font-semibold text-ivory">
                    <span className={`h-2 w-2 rounded-full bg-gold ${isLive ? "animate-pulse" : ""}`} />
                    {isLive ? "Lot live now" : "Opening soon"}
                  </span>
                  <span className="h-3 w-px bg-ivory/20" />
                  <span>
                    {isLive ? "Current" : "Opening"}{" "}
                    <span className="ml-1 text-[17px] font-bold tracking-tight text-gold">
                      {formatMoney(isLive ? (auction.current_bid ?? auction.opening_bid) : auction.opening_bid)}
                    </span>
                  </span>
                  <span className="h-3 w-px bg-ivory/20" />
                  <span className="flex items-center gap-1.5">
                    <Icon name="schedule" size={14} className="text-gold" />
                    {countdownLabel(auctionClockTarget(auction, now), now)}
                  </span>
                  <span className="h-3 w-px bg-ivory/20" />
                  <span>
                    {auction.bidder_count} {auction.bidder_count === 1 ? "bidder" : "bidders"}
                  </span>
                </>
              ) : (
                <span>Reserve {formatMoney(fallback?.reserve_price)}</span>
              )}
              {catalogueSize > 0 && (
                <>
                  <span className="h-3 w-px bg-ivory/20" />
                  <span>{catalogueSize} lots catalogued</span>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
