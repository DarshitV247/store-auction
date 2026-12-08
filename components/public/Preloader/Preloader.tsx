"use client";

import dynamic from "next/dynamic";
import { motion, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { useEffect } from "react";

// The Lottie touches `window` on import, so it is loaded on the client only. The placeholder holds
// the same square so nothing shifts when the animation arrives.
const LoaderArt = dynamic(() => import("./LoaderArt"), {
  ssr: false,
  loading: () => <div className="aspect-square w-[min(70vw,380px)]" />,
});

/** The house easing - a long, soft deceleration. */
export const EASE_LUXE = [0.76, 0, 0.24, 1] as const;

/** How long the curtain takes to lift once the data is in. */
export const CURTAIN_MS = 1100;

interface PreloaderProps {
  /** 0..1 share of the landing requests that have settled. */
  progress: number;
  /** True once the data is in and the minimum hold has passed: the curtain lifts. */
  exiting: boolean;
  /** Called once the Lottie is on screen and playing. */
  onArtStart: () => void;
}

/**
 * The full-screen loading curtain: the Lottie "Loading" study on noir, a gold progress line that
 * follows the real requests, and on exit a lift with a half-round lower edge that flattens as it
 * clears the screen. Only transform, opacity and one SVG path animate, so it holds 60fps.
 */
export default function Preloader({ progress, exiting, onArtStart }: PreloaderProps) {
  const reduce = useReducedMotion();

  // The line eases toward the real progress instead of jumping between steps.
  const shown = useSpring(0, { stiffness: 60, damping: 20, mass: 0.6 });
  useEffect(() => {
    shown.set(exiting ? 1 : Math.max(0.06, progress * 0.94));
  }, [progress, exiting, shown]);
  const percent = useTransform(shown, (v) => `${String(Math.round(v * 100)).padStart(3, "0")}%`);

  const duration = reduce ? 0.4 : CURTAIN_MS / 1000;

  return (
    <motion.div
      role="status"
      aria-live="polite"
      aria-label="Loading"
      className="fixed inset-0 z-[200] will-change-transform"
      initial={false}
      animate={exiting ? (reduce ? { opacity: 0 } : { y: "-100%" }) : { y: 0, opacity: 1 }}
      transition={{ duration, ease: EASE_LUXE }}
      style={{ pointerEvents: exiting ? "none" : "auto" }}
    >
      {/* The curtain itself. */}
      <div className="absolute inset-0 bg-noir" />

      {/* The half-round lower edge: hangs below the curtain, invisible until it lifts, then
          flattens as the curtain clears the top of the screen. */}
      {!reduce && (
        <svg
          aria-hidden="true"
          className="absolute left-0 top-full h-[22vh] w-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <motion.path
            className="fill-noir"
            initial={false}
            animate={{ d: exiting ? "M0 0 L100 0 Q50 0 0 0 Z" : "M0 0 L100 0 Q50 100 0 0 Z" }}
            transition={{ duration, ease: [0.5, 0, 0.3, 1] }}
          />
        </svg>
      )}

      <motion.div
        className="relative flex h-full flex-col items-center justify-center"
        initial={{ opacity: 0, y: 12 }}
        animate={exiting ? { opacity: 0, y: -48 } : { opacity: 1, y: 0 }}
        transition={{ duration: exiting ? 0.45 : 0.6, ease: EASE_LUXE }}
      >
        <LoaderArt play={!reduce} onStart={onArtStart} />

        <div className="-mt-[2vh] flex w-[min(60vw,260px)] flex-col items-center gap-3">
          <div className="relative h-px w-full overflow-hidden bg-ivory/15">
            <motion.span className="absolute inset-0 origin-left bg-gold" style={{ scaleX: shown }} />
          </div>
          <div className="flex w-full items-center justify-between font-label text-[10px] uppercase tracking-[0.24em] text-champagne/70">
            <span>Preparing the saleroom</span>
            <motion.span className="tabular-nums text-gold">{percent}</motion.span>
          </div>
        </div>
      </motion.div>

      <span className="sr-only">Loading page content</span>
    </motion.div>
  );
}
