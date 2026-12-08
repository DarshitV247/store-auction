"use client";

import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { pendingPageLoads, usePendingPageLoads } from "@/components/public/PageData/pageLoading";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

/** Which way the next page lies in the navigation: it slides in from that side. */
export type SlideDirection = "left" | "right";

/**
 * idle: nothing on screen.
 * covering: a link was clicked - the panel sweeps in, then the route changes behind it.
 * revealing: the new route is in - the panel sweeps out.
 * auto: the route changed without a click we handled (a router.push after sign-in, say) - the
 *       panel starts already covering the new page and sweeps out, so it still reads as a switch.
 */
type Phase = "idle" | "covering" | "revealing" | "auto";

interface RouteTransitionValue {
  /** Navigate to `href` behind a panel sweeping in from `direction`. */
  go: (href: string, direction?: SlideDirection) => void;
}

const RouteTransitionContext = createContext<RouteTransitionValue | null>(null);

/** One leg of the sweep: across in, or across out. */
const LEG_S = 0.45;
/** How far the curved edge reaches beyond the panel, as a share of the viewport width. */
const EDGE_VW = 14;
/** The edge paths, in a 100x100 box stretched over the edge's area. */
const CURVE_OUT_LEFT = "M100 0 Q0 50 100 100 Z";
const FLAT_LEFT = "M100 0 Q100 50 100 100 Z";
const CURVE_OUT_RIGHT = "M0 0 Q100 50 0 100 Z";
const FLAT_RIGHT = "M0 0 Q0 50 0 100 Z";
const EASE = [0.76, 0, 0.24, 1] as const;
/** The longest we wait for the new route to commit before revealing anyway. */
const ROUTE_TIMEOUT_MS = 1500;
/** The panel waits for the new page's data (usePageLoading), but never longer than this. */
const DATA_TIMEOUT_MS = 8000;

/** The public site in reading order - the navbar, left to right, then the account pages. */
const SITE_ORDER = [
  "/",
  "/live-auctions",
  "/collections/jewellery",
  "/collections/watches",
  "/collections/carpets",
  "/collections/japanese-vintage-cards",
  "/browse-properties",
  "/seller",
  "/about",
  "/contact",
  "/login",
  "/signup",
];

const PUBLIC_PREFIXES = [
  "/live-auctions",
  "/collections",
  "/browse-properties",
  "/about",
  "/contact",
  "/faq",
  "/help",
  "/safe-and-secure",
  "/shipping",
  "/terms",
  "/privacy",
];
const AUTH_PREFIXES = ["/login", "/signup", "/forgot-password", "/reset-password", "/set-password", "/verify-email"];

const matches = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);
export const isAuth = (path: string) => AUTH_PREFIXES.some((p) => matches(path, p));
/** The seller marketing page is public; /seller/... is the seller's own dashboard. */
export const isPublic = (path: string) =>
  path === "/" || path === "/seller" || isAuth(path) || PUBLIC_PREFIXES.some((p) => matches(path, p));

/**
 * Whether a move between two paths gets the sweep: moves around the public site, and signing in
 * (sign-in or sign-up to a dashboard) - except between two auth pages (sign-in and sign-up glide
 * their own panels across). Inside the signed-in app nothing sweeps: from a dashboard to any page,
 * and from a public page it links to (Contact Support, say) back into a dashboard.
 */
function shouldAnimate(from: string, to: string): boolean {
  if (from === to) return false;
  if (isAuth(from) && isAuth(to)) return false;
  if (!isPublic(from)) return false;
  // Into a dashboard: only straight after signing in.
  if (!isPublic(to)) return isAuth(from);
  return true;
}

/** A path's place in SITE_ORDER (its closest listed ancestor), or -1. */
function orderOf(path: string): number {
  let best = -1;
  let bestLen = -1;
  SITE_ORDER.forEach((p, i) => {
    if ((p === "/" ? path === "/" : matches(path, p)) && p.length > bestLen) {
      best = i;
      bestLen = p.length;
    }
  });
  return best;
}

/**
 * Which side the destination lies on. Up a level (a lot back to its catalogue) or back home is
 * left; otherwise compare positions in the site order; anything else is onward, to the right.
 */
export function directionFor(from: string, to: string): SlideDirection {
  if (to === "/" || (from.startsWith(`${to}/`) && to !== "/")) return "left";
  const a = orderOf(from);
  const b = orderOf(to);
  if (a !== -1 && b !== -1 && a !== b) return b > a ? "right" : "left";
  return "right";
}

/**
 * Directional page transitions for the public site.
 *
 * Every internal link click on a public page is caught (window, capture phase) and played as a
 * sweep: a plain noir panel comes in from the side the destination lies on, the route changes
 * behind it, and it carries on out the other side. Route changes made in code (router.push after
 * sign-in) get the second half - the panel is already covering the new page and sweeps off it.
 * Inside the signed-in app nothing sweeps (see shouldAnimate): dashboard pages, and public pages
 * they link to like Contact Support, open straight away; only signing in sweeps into a dashboard.
 * Like the loading curtain, the moving edge is half-round and flattens as the panel settles.
 *
 * The panel moves on `transform` only and the edges are one SVG path each, so the sweep stays on
 * the compositor and holds 60fps however heavy the pages behind it are.
 */
export function RouteTransitionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("idle");
  const [direction, setDirection] = useState<SlideDirection>("right");
  const pending = useRef<{ href: string; fromPath: string } | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The panel stays across the screen until the new page's data is in, so it is revealed filled
  // in rather than empty. dataTimedOut gives up on a slow request; autoChecked lets an "auto"
  // reveal hold for the first commit, before the new page has had a chance to report.
  const pendingLoads = usePendingPageLoads();
  const [dataTimedOut, setDataTimedOut] = useState(false);
  const [autoChecked, setAutoChecked] = useState(false);

  // A route change we did not start: decided during render, so the covering panel is in the same
  // commit as the new page and there is never a frame of it unveiled.
  const [seenPath, setSeenPath] = useState(pathname);
  if (pathname !== seenPath) {
    setSeenPath(pathname);
    if (phase === "idle" && !reduce && shouldAnimate(seenPath, pathname)) {
      setDirection(directionFor(seenPath, pathname));
      setPhase("auto");
    }
  }

  const go = useCallback(
    (href: string, dir?: SlideDirection) => {
      if (phase !== "idle") return;
      const to = new URL(href, window.location.origin).pathname;
      if (reduce || !shouldAnimate(pathname, to)) {
        router.push(href);
        return;
      }
      router.prefetch(href);
      pending.current = { href, fromPath: pathname };
      setDirection(dir ?? directionFor(pathname, to));
      setPhase("covering");
    },
    [phase, reduce, router, pathname],
  );

  // Catch internal link clicks site-wide. Next's <Link> steps aside when the click is already
  // default-prevented, so this takes over the navigation without breaking other click handlers.
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.hasAttribute("download") || (anchor.target && anchor.target !== "_self")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      // Same page (an in-page #anchor, or only the query changing) stays instant, as do moves the
      // sweep does not apply to.
      if (url.pathname === window.location.pathname) return;
      if (!shouldAnimate(window.location.pathname, url.pathname)) return;
      e.preventDefault();
      go(url.pathname + url.search + url.hash);
    }
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, [go]);

  // The panel is fully across: change the route behind it.
  const onCovered = useCallback(() => {
    const target = pending.current;
    if (!target) return;
    router.push(target.href);
    timeout.current = setTimeout(() => setPhase("revealing"), ROUTE_TIMEOUT_MS);
  }, [router]);

  // The new route has committed: reveal it on the next frame, once it has painted and its data
  // is in. Read live, not from pendingLoads: the page reports in this same commit.
  useEffect(() => {
    const target = pending.current;
    if (phase !== "covering" || !target || pathname === target.fromPath) return;
    if (timeout.current) clearTimeout(timeout.current);
    if (pendingPageLoads() > 0 && !dataTimedOut) return;
    const frame = requestAnimationFrame(() => setPhase("revealing"));
    return () => cancelAnimationFrame(frame);
  }, [pathname, phase, pendingLoads, dataTimedOut]);

  // One frame after an "auto" change commits, the new page has reported whether it is loading.
  useEffect(() => {
    if (phase !== "auto") return;
    const frame = requestAnimationFrame(() => setAutoChecked(true));
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  const autoHold = phase === "auto" && (!autoChecked || pendingLoads > 0) && !dataTimedOut;
  const waitingForData = (phase === "covering" || phase === "auto") && pendingLoads > 0;
  useEffect(() => {
    if (!waitingForData) return;
    const timer = setTimeout(() => setDataTimedOut(true), DATA_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [waitingForData]);

  useEffect(() => () => {
    if (timeout.current) clearTimeout(timeout.current);
  }, []);

  const value = useMemo(() => ({ go }), [go]);

  // From the side the destination lies on, across, and out the other side - far enough that the
  // curved edge clears the screen too.
  const travel = `${100 + EDGE_VW}vw`;
  const enterFrom = direction === "right" ? travel : `-${travel}`;
  const exitTo = direction === "right" ? `-${travel}` : travel;
  // Coming in from the right, the leading edge is the panel's left side and the trailing edge
  // its right; from the left, the other way round.
  const leadingIsLeft = direction === "right";
  const covering = phase === "covering";

  return (
    <RouteTransitionContext.Provider value={value}>
      {children}
      <AnimatePresence>
        {phase !== "idle" && (
          <motion.div
            key="route-panel"
            aria-hidden="true"
            className="fixed inset-0 z-[180] bg-noir will-change-transform"
            // An "auto" reveal starts already covering the page; a click starts off-screen.
            initial={{ x: phase === "auto" ? "0vw" : enterFrom }}
            animate={{ x: covering || autoHold ? "0vw" : exitTo }}
            transition={{ duration: LEG_S, ease: EASE }}
            onAnimationComplete={() => {
              if (covering) onCovered();
              else if (autoHold) return;
              else {
                pending.current = null;
                setPhase("idle");
                setDataTimedOut(false);
                setAutoChecked(false);
              }
            }}
          >
            {/* Both edges start half-round. The leading edge flattens as the panel covers the
                screen; the trailing edge (off-screen until then) flattens as the panel leaves -
                the same curve-to-flat motion as the loading curtain's lower edge. */}
            <svg
              className="absolute right-full top-0 h-full"
              style={{ width: `${EDGE_VW}vw` }}
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              <motion.path
                className="fill-noir"
                initial={{ d: CURVE_OUT_LEFT }}
                animate={{ d: covering && !leadingIsLeft ? CURVE_OUT_LEFT : FLAT_LEFT }}
                transition={{ duration: LEG_S, ease: [0.5, 0, 0.3, 1] }}
              />
            </svg>
            <svg
              className="absolute left-full top-0 h-full"
              style={{ width: `${EDGE_VW}vw` }}
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              <motion.path
                className="fill-noir"
                initial={{ d: CURVE_OUT_RIGHT }}
                animate={{ d: covering && leadingIsLeft ? CURVE_OUT_RIGHT : FLAT_RIGHT }}
                transition={{ duration: LEG_S, ease: [0.5, 0, 0.3, 1] }}
              />
            </svg>
          </motion.div>
        )}
      </AnimatePresence>
    </RouteTransitionContext.Provider>
  );
}

/** The transition API, or null outside the provider (callers then navigate normally). */
export function useRouteTransition(): RouteTransitionValue | null {
  return useContext(RouteTransitionContext);
}
