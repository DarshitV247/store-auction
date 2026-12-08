"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Preloader, { CURTAIN_MS } from "./Preloader";

/**
 * How long the loader stays up once the Lottie has started playing, even when the data is already
 * in: the animation opens on a single dot and only spells out "Loading." about 2.2s in, so lifting
 * any earlier cuts it off mid-word.
 */
const ART_HOLD_MS = 2900;

/** If the animation has not started by now (a failed chunk, a slow device), stop waiting for it. */
const ART_TIMEOUT_MS = 4000;

/** useLayoutEffect warns during SSR; on the server there is nothing to measure anyway. */
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function alreadyShown(key: string): boolean {
  try {
    return window.sessionStorage.getItem(key) === "1";
  } catch {
    // Private mode or blocked storage: fall back to showing it, which is the safe default.
    return false;
  }
}

function markShown(key: string): void {
  try {
    window.sessionStorage.setItem(key, "1");
  } catch {
    // Nothing to do - the preloader simply shows again next time.
  }
}

type Phase = "loading" | "lifting" | "done";

/**
 * Covers its children with the loading curtain until the data is in, then lifts it and lets the
 * page rise into place underneath.
 *
 * The children stay mounted the whole time, so the page is fully painted before the curtain moves.
 * `onceKey` limits the full animation to the first visit in a browser session: later visits are
 * still covered while their data loads (so it never pops in afterwards), but the curtain lifts as
 * soon as it is in, and a page with nothing to load renders straight away.
 *
 * `loadingNow` is read once, when the gate decides, for callers whose `isLoading` prop cannot be
 * current yet on the first render (a count that children update from their own effects).
 */
export default function PreloaderGate({
  isLoading,
  progress,
  onceKey,
  enabled = true,
  loadingNow,
  children,
}: {
  isLoading: boolean;
  progress: number;
  onceKey?: string;
  /** False renders the children as if the gate were not there (pages that never load data). */
  enabled?: boolean;
  loadingNow?: () => boolean;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  // Disabled pages (sign-in, dashboards) never render the curtain, not even in the server HTML.
  const [skipped, setSkipped] = useState(!enabled);
  const [held, setHeld] = useState(false);
  const [phase, setPhase] = useState<Phase>("loading");

  // sessionStorage cannot be read while rendering without breaking hydration, so the decision is
  // made in a layout effect, before the browser paints. Decided once, on mount.
  useIsomorphicLayoutEffect(() => {
    const seen = onceKey ? alreadyShown(onceKey) : false;
    const loading = loadingNow ? loadingNow() : isLoading;
    if (!enabled || (seen && !loading)) setSkipped(true);
    else if (seen) setHeld(true);
  }, []);

  // The hold is timed from the moment the animation starts playing, alongside the requests rather
  // than after them. Reduced motion has nothing to watch, so it only waits for the data.
  const [artStarted, setArtStarted] = useState(false);
  const onArtStart = useCallback(() => setArtStarted(true), []);

  useEffect(() => {
    const timer = setTimeout(
      () => setHeld(true),
      reduce ? 400 : artStarted ? ART_HOLD_MS : ART_TIMEOUT_MS,
    );
    return () => clearTimeout(timer);
  }, [artStarted, reduce]);

  const ready = !isLoading && held;

  // Ready: lift the curtain, then unmount it once it has cleared the screen. Once only - pages
  // that load later (after a navigation) toggle `ready` again, and must not bring it back.
  const lifted = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    if (skipped || !ready || lifted.current) return;
    lifted.current = true;
    if (onceKey) markShown(onceKey);
    timers.current = [
      setTimeout(() => setPhase("lifting"), 0),
      setTimeout(() => setPhase("done"), CURTAIN_MS + 250),
    ];
  }, [skipped, ready, onceKey]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const covered = !skipped && phase !== "done";

  // Keep the page unscrollable while covered, so nobody lands part-way down a hidden page.
  useEffect(() => {
    if (!covered) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [covered]);

  // A return visit renders the page exactly as it would without this component in the tree.
  if (skipped) return <>{children}</>;

  const revealing = phase !== "loading";

  return (
    <>
      {phase !== "done" && <Preloader progress={progress} exiting={phase === "lifting"} onArtStart={onArtStart} />}
      {/* The page rises a little as the curtain lifts off it. Transform and opacity only; once
          settled, framer-motion writes `transform: none`, so fixed children (the navbar) behave. */}
      <motion.div
        aria-hidden={!revealing}
        initial={false}
        animate={
          revealing
            ? { opacity: 1, y: 0, scale: 1 }
            : reduce
              ? { opacity: 0 }
              : { opacity: 0, y: "10vh", scale: 0.985 }
        }
        transition={{ duration: reduce ? 0.3 : 1.15, ease: [0.22, 1, 0.36, 1], delay: revealing ? 0.18 : 0 }}
        style={{ transformOrigin: "50% 0%" }}
      >
        {children}
      </motion.div>
    </>
  );
}

