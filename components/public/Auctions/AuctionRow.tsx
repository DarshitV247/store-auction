"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import Icon from "@/components/public/Icon/Icon";
import { useAuth } from "@/lib/auth/session-context";
import { resolveMinioUrl } from "@/lib/utils/resolveMinioUrl";
import {
  auctionClockTarget,
  auctionHref,
  countdown,
  formatMoney,
  propertyHref,
} from "@/components/public/LandingData/catalogue";
import { auctionState } from "@/lib/auctions/clock";
import type { Auction, AuctionStatus } from "@/types/auction";
import type { Property } from "@/types/property";
import { useCurrency } from "@/lib/currency/store";

function shortCode(id: string): string {
  return id.replace(/-/g, "").slice(0, 6).toUpperCase();
}

function statusLine(auction: Auction, state: AuctionStatus): string {
  const date = (iso: string) =>
    new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  if (state === "live") return `Live now · Closes ${date(auction.ends_at)}`;
  if (state === "upcoming") return `Opens ${date(auction.starts_at)}`;
  return "Hammered";
}

/** Days, hours, minutes, seconds as plain figures separated by colons. No tiles. */
export function Clock({ target, now, label }: { target: string; now: number; label: string }) {
  const c = countdown(target, now);
  const parts = [
    { v: c.days, l: "Days" },
    { v: c.hours, l: "Hrs" },
    { v: c.mins, l: "Mins" },
    { v: c.secs, l: "Secs" },
  ];
  return (
    <div>
      <span className="block font-label text-[10px] uppercase tracking-[0.18em] text-neutral-500">{label}</span>
      <div className="mt-1 flex items-start gap-2 font-label">
        {parts.map((p, i) => (
          <div key={p.l} className="flex items-start gap-2">
            <div className="text-center">
              <span className={`block text-headline-sm font-bold leading-none tabular-nums ${i === 3 ? "text-brand-600" : "text-noir"}`}>
                {String(p.v).padStart(2, "0")}
              </span>
              <span className="mt-1 block text-[9px] uppercase tracking-[0.18em] text-neutral-500">{p.l}</span>
            </div>
            {i < 3 && <span className="text-[clamp(1.2rem,1.6vw,1.7rem)] leading-none text-neutral-300">:</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

interface AuctionRowProps {
  auction: Auction;
  property: Property | null;
  /** Shared clock, so a list of rows ticks together. */
  now: number;
  /** Extra controls on the photograph, top-right (a favourite toggle). */
  imageAction?: ReactNode;
}

/**
 * One saleroom in a schedule: photograph, status and title, the figures on a single hairline-divided
 * line, the countdown, and text links to enter the room or read the lot. Rows are divided by hairlines
 * from the list they sit in - no card.
 */
export function AuctionRow({ auction, property, now, imageAction }: AuctionRowProps) {
  // Prices below are in the visitor's currency; re-render when it changes.
  useCurrency();
  const { session } = useAuth();
  const image = resolveMinioUrl(auction.image_url);
  const enter = auctionHref(auction, session);
  const state = auctionState(auction, now);
  const live = state === "live";
  const minIncrement = auction.increments.length ? Math.min(...auction.increments.map(Number)) : null;

  return (
    <article className="grid grid-cols-1 items-center gap-6 border-b border-neutral-300/60 py-[4.5vh] lg:grid-cols-12 lg:gap-[2.4vw]">
      <div className="relative lg:col-span-2">
        <Link href={enter} className="group relative block aspect-[4/3] w-full overflow-hidden bg-white">
          {/* Only the lot's own photograph - a lot without one shows a plain mark, never a stock image.
              Lot photos are product shots of any shape, so they are shown whole (contain) on white
              rather than cropped to the frame. */}
          {image ? (
            <Image
              src={image}
              alt={auction.title}
              fill
              unoptimized
              sizes="(min-width:1024px) 16vw, 100vw"
              className="object-contain p-2 transition-transform duration-700 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-gold/40">
              <Icon name="gavel" size={36} weight={200} />
            </div>
          )}
        </Link>
        {imageAction && <div className="absolute right-2 top-2">{imageAction}</div>}
      </div>

      <div className="flex min-w-0 flex-col gap-2 lg:col-span-5">
        <span className="label-caps flex items-center gap-2 tracking-[0.15em] text-brand-600">
          <span className={`h-2 w-2 rounded-full bg-gold ${live ? "animate-pulse" : ""}`} />
          {statusLine(auction, state)}
        </span>
        <h3 className="text-headline-md font-bold text-noir">
          <Link href={enter} className="transition-colors hover:text-brand-600">
            {auction.title}
          </Link>
        </h3>
        <p className="line-clamp-1 text-body-md text-neutral-600">
          {[auction.category_name, auction.address].filter(Boolean).join(" · ")}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 font-label text-[11px] uppercase tracking-[0.12em] text-neutral-500">
          <span>Lot {shortCode(auction.id)}</span>
          <span className="h-3 w-px bg-neutral-300" />
          <span>
            {auction.bidder_count} {auction.bidder_count === 1 ? "bidder" : "bidders"}
          </span>
          <span className="h-3 w-px bg-neutral-300" />
          <span>
            {live ? "Current" : "Opening"}{" "}
            <span className="font-semibold text-noir">
              {formatMoney(live ? (auction.current_bid ?? auction.opening_bid) : auction.opening_bid)}
            </span>
          </span>
          <span className="h-3 w-px bg-neutral-300" />
          <span>
            Next bid <span className="font-semibold text-noir">{formatMoney(auction.minimum_bid)}</span>
          </span>
          {minIncrement !== null && (
            <>
              <span className="h-3 w-px bg-neutral-300" />
              <span>Steps of {formatMoney(minIncrement)}</span>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between lg:col-span-5 lg:justify-end lg:gap-[3vw]">
        {state !== "ended" && (
          <Clock target={auctionClockTarget(auction, now)} now={now} label={live ? "Closes in" : "Opens in"} />
        )}
        <div className="flex gap-6 sm:flex-col sm:items-end sm:gap-3">
          <Link
            href={enter}
            className="label-caps flex items-center gap-1 border-b border-noir pb-1 text-noir transition-colors hover:border-gold hover:text-brand-600"
          >
            <Icon name="gavel" size={14} /> {live ? "Enter saleroom" : "Preview saleroom"}
          </Link>
          {property && (
            <Link href={propertyHref(property.id, session)} className="label-caps text-neutral-500 transition-colors hover:text-noir">
              View lot details
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
