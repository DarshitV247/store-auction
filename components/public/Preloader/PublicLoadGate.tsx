"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import PreloaderGate from "./PreloaderGate";
import { pendingPageLoads, usePendingPageLoads } from "@/components/public/PageData/pageLoading";
import { isAuth, isPublic } from "@/components/public/Transitions/RouteTransition";

/** The longest the first-visit curtain waits for a page's data before lifting regardless. */
const MAX_COVER_MS = 12_000;

/**
 * The loading screen for whichever public page a visitor lands on first, not only the home page:
 * it stays up until that page's data (reported through usePageLoading) is in, so the page is
 * revealed filled in. Later page changes are held by the route sweep instead (RouteTransition).
 * Dashboards and the sign-in screens never get it.
 */
export default function PublicLoadGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // Only the page the visitor arrived on decides; navigating later never brings the curtain back.
  const [enabled] = useState(() => isPublic(pathname) && !isAuth(pathname));
  const pending = usePendingPageLoads();
  // A request that never settles must not leave the visitor behind the curtain for good.
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setExpired(true), MAX_COVER_MS);
    return () => clearTimeout(timer);
  }, []);
  const [peak, setPeak] = useState(0);
  if (pending > peak) setPeak(pending);

  return (
    <PreloaderGate
      isLoading={pending > 0 && !expired}
      progress={peak === 0 ? 0 : 1 - pending / peak}
      onceKey="provenix:landing-preloader"
      enabled={enabled}
      loadingNow={() => pendingPageLoads() > 0 && !expired}
    >
      {children}
    </PreloaderGate>
  );
}
