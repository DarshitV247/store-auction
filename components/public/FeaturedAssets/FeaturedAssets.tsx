"use client";

import { useMemo } from "react";
import Link from "next/link";
import { FeaturedAssetCard } from "./FeaturedAssetCard";
import Icon from "@/components/public/Icon/Icon";
import { useLandingData } from "@/components/public/LandingData/LandingDataProvider";
import { SECTION_Y, SHELL } from "@/components/public/LandingData/catalogue";
import { cachedAuctions, cachedProperties } from "@/lib/api/public-cache";
import type { Auction } from "@/types/auction";

export default function FeaturedAssets() {
  // Fetched once by LandingDataProvider before the page is revealed.
  const { featured: properties, errors } = useLandingData();

  // The open auction for each lot, if it has one, so the card can show its clock and bids.
  const auctionByProperty = useMemo(() => {
    const map = new Map<string, Auction>();
    for (const a of cachedAuctions()) {
      if (a.status !== "ended" && !map.has(a.property_id)) map.set(a.property_id, a);
    }
    return map;
  }, []);
  const total = cachedProperties().length;

  return (
    <section id="live-catalogue" className={`w-full bg-neutral-100 ${SECTION_Y}`}>
      <div className={SHELL}>
        <div className="mb-[6vh] flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <span className="label-caps flex items-center gap-2 tracking-[0.2em] text-brand-600">
              <span className="h-2 w-2 animate-pulse rounded-full bg-gold" />
              Saleroom Catalogue
            </span>
            <h2 className="mt-3 text-headline-lg-mobile lg:text-headline-lg font-bold text-noir">
              Featured Auction Lots
            </h2>
          </div>
          <Link href="/browse-properties" className="label-caps flex items-center gap-1 text-brand-600 hover:text-noir">
            Complete roster{total > 0 ? ` (${total})` : ""} <Icon name="north_east" size={14} />
          </Link>
        </div>

        {errors.featured ? (
          <p className="text-sm text-danger-500">{errors.featured}</p>
        ) : properties.length === 0 ? (
          <p className="text-sm text-neutral-500">No featured lots available.</p>
        ) : (
          <div className="grid grid-cols-1 gap-x-[2.4vw] gap-y-[7vh] sm:grid-cols-2 xl:grid-cols-4">
            {properties.map((property, i) => (
              <FeaturedAssetCard
                key={property.id}
                property={property}
                auction={auctionByProperty.get(property.id)}
                index={i}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
