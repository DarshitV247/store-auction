"use client";

import Image from "next/image";
import Link from "next/link";
import Icon from "@/components/public/Icon/Icon";
import { useAuth } from "@/lib/auth/session-context";
import { resolveMinioUrl } from "@/lib/utils/resolveMinioUrl";
import {
  auctionClockTarget,
  auctionHref,
  countdownLabel,
  formatMoney,
  lotLabel,
  propertyHref,
  useNow,
} from "@/components/public/LandingData/catalogue";
import { auctionState } from "@/lib/auctions/clock";
import type { Auction } from "@/types/auction";
import type { Property } from "@/types/property";
import { useCurrency } from "@/lib/currency/store";

/** Shown for a lot with no photograph yet - the tourbillon study from the approved design. */
const FALLBACK_IMAGE = "/images/landing/lot-flying-tourbillon.webp";

interface FeaturedAssetCardProps {
  property: Property;
  /** The open auction for this lot, if any - adds the clock, bid count and current bid. */
  auction?: Auction | null;
  /** Position in the catalogue, shown as the lot number. */
  index?: number;
  /** Where the card opens: the auction room when the lot has one (landing), or always the lot page
      (the catalogue, where visitors are reading before they bid). */
  linkTo?: "auction" | "lot";
}

/** A catalogue lot: photograph edge to edge, type underneath. No frame, no shadow. */
export function FeaturedAssetCard({ property, auction = null, index, linkTo = "auction" }: FeaturedAssetCardProps) {
  // Prices below are in the visitor's currency; re-render when it changes.
  useCurrency();
  const { session } = useAuth();
  const now = useNow();
  const href = auction && linkTo === "auction" ? auctionHref(auction, session) : propertyHref(property.id, session);
  const image = resolveMinioUrl(property.image_url);
  const live = auction ? auctionState(auction, now) === "live" : false;

  return (
    <Link href={href} className="group flex h-full flex-col">
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-neutral-100">
        <Image
          src={image ?? FALLBACK_IMAGE}
          alt={property.title}
          fill
          unoptimized={!!image}
          sizes="(max-width:768px) 100vw, (max-width:1280px) 50vw, 25vw"
          className="object-cover transition-transform duration-[1200ms] group-hover:scale-105"
        />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between bg-gradient-to-b from-noir/55 to-transparent p-2.5 pb-8 sm:p-4 sm:pb-10">
          {index !== undefined && (
            <span className="hidden font-label text-[10px] font-semibold tracking-[0.2em] text-ivory sm:inline">
              {lotLabel(index)}
            </span>
          )}
          <span className="ml-auto flex items-center gap-1 font-label text-[10px] font-semibold uppercase tracking-[0.16em] text-ivory drop-shadow">
            <Icon name="verified" size={13} className="text-gold" /> Vetted
          </span>
        </div>
        {auction && (
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-noir/85 to-transparent px-2.5 pb-2 pt-8 font-label text-[10px] uppercase tracking-[0.1em] sm:px-4 sm:pb-3 sm:pt-10 sm:text-[11px] sm:tracking-[0.14em]">
            <span className="flex items-center gap-1.5 text-gold">
              <Icon name="timer" size={13} />
              {live ? `${countdownLabel(auctionClockTarget(auction, now), now)} left` : `Opens in ${countdownLabel(auctionClockTarget(auction, now), now)}`}
            </span>
            <span className="hidden text-champagne sm:inline">
              {auction.bidder_count} {auction.bidder_count === 1 ? "bidder" : "bidders"}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 pt-3 sm:gap-5 sm:pt-5">
        <div>
        <span className="label-caps text-[10px] text-neutral-500">{property.category_name}</span>
        <h3 className="mt-1 line-clamp-2 text-[14px] font-bold leading-snug tracking-tight sm:mt-1.5 sm:text-[17px] text-noir transition-colors group-hover:text-brand-600">
          {property.title}
        </h3>
        {property.address && (
          <p className="mt-1 line-clamp-1 text-[12.5px] text-neutral-500">{property.address}</p>
        )}

        </div>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-neutral-200 pt-2.5 sm:pt-4">
          <div>
            <span className="block font-label text-[10px] uppercase tracking-[0.16em] text-neutral-500">
              {auction ? (live ? "Current bid" : "Opening bid") : "Reserve"}
            </span>
            <span className="font-label text-[16px] font-bold tracking-tight text-brand-600 sm:text-[20px]">
              {formatMoney(auction ? (auction.current_bid ?? auction.opening_bid) : property.reserve_price)}
            </span>
          </div>
          <span className="label-caps hidden items-center gap-1 pb-1 text-noir sm:flex">
            {auction ? (
              <>
                <Icon name="gavel" size={14} /> {live ? "Place bid" : "Preview"}
              </>
            ) : (
              <>
                View lot <Icon name="arrow_forward" size={14} className="transition-transform group-hover:translate-x-1" />
              </>
            )}
          </span>
        </div>
      </div>
    </Link>
  );
}
