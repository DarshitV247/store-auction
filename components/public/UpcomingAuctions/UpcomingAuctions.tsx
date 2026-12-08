"use client";

import Link from "next/link";
import { useState } from "react";
import Icon from "@/components/public/Icon/Icon";
import { AuctionRow } from "@/components/public/Auctions/AuctionRow";
import {
  useLandingData,
  type AuctionTab,
} from "@/components/public/LandingData/LandingDataProvider";
import { SECTION_Y, SHELL, useNow } from "@/components/public/LandingData/catalogue";

const TABS: { key: AuctionTab; label: string }[] = [
  { key: "all", label: "All Salerooms" },
  { key: "live", label: "Live Now" },
  { key: "upcoming", label: "Upcoming" },
];

export default function UpcomingAuctions() {
  const [activeTab, setActiveTab] = useState<AuctionTab>("all");
  // All three tabs are prefetched by LandingDataProvider, so changing tab is instant.
  const { auctions, errors } = useLandingData();
  const rows = auctions[activeTab];
  const error = errors.auctions;
  const now = useNow();

  return (
    <section className={`w-full bg-neutral-50 ${SECTION_Y}`}>
      <div className={SHELL}>
        <div className="mb-[5vh] flex flex-col justify-between gap-8 md:flex-row md:items-end">
          <div>
            <span className="label-caps tracking-[0.2em] text-brand-600">Saleroom Schedules</span>
            <h2 className="mt-3 text-headline-lg-mobile lg:text-headline-lg font-bold text-noir">
              Live &amp; Upcoming Auctions
            </h2>
          </div>
          <div role="tablist" className="flex flex-wrap gap-x-[2.4vw] gap-y-3 max-md:gap-x-6">
            {TABS.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.key)}
                  className={`label-caps relative pb-2 transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-gold after:transition-transform ${
                    active ? "text-noir after:scale-x-100" : "text-neutral-500 after:scale-x-0 hover:text-noir"
                  }`}
                >
                  {tab.label}
                  {tab.key !== "all" && ` (${auctions[tab.key].length})`}
                </button>
              );
            })}
          </div>
        </div>

        {error ? (
          <p className="border-t border-neutral-300/60 py-12 text-sm text-danger-600">{error}</p>
        ) : rows.length === 0 ? (
          <p className="border-t border-neutral-300/60 py-12 text-sm text-neutral-500">No salerooms in this schedule right now.</p>
        ) : (
          <div className="border-t border-neutral-300/60">
            {rows.map(({ auction, property }) => (
              <AuctionRow key={auction.id} auction={auction} property={property} now={now} />
            ))}
          </div>
        )}

        {!error && rows.length > 0 && (
          <div className="mt-[5vh] flex justify-center">
            <Link href="/live-auctions" className="label-caps flex items-center gap-1 text-brand-600 hover:text-noir">
              View all auctions <Icon name="north_east" size={14} />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
