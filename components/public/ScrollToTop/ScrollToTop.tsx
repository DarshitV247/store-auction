"use client";

import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { useState } from "react";
import Icon from "@/components/public/Icon/Icon";

/** How far down the page (px) before the button appears. */
const SHOW_AFTER = 500;
/** The progress ring's radius, in the 48x48 viewBox. */
const RADIUS = 22;

/**
 * "Back to top" for the landing page only (the user, 2026-10-30): a noir disc with a gold arrow in
 * the bottom-right corner, clear of the Provenix AI tab on the screen edge. A thin gold ring around
 * it fills as the page is read. Scroll position is read through motion values, so scrolling never
 * re-renders the page.
 */
export default function ScrollToTop() {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const { scrollY, scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, restDelta: 0.001 });
  const [visible, setVisible] = useState(false);

  useMotionValueEvent(scrollY, "change", (y) => {
    const next = y > SHOW_AFTER;
    if (next !== visible) setVisible(next);
  });

  if (pathname !== "/") return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          key="scroll-to-top"
          type="button"
          aria-label="Back to top"
          onClick={() => window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" })}
          initial={{ opacity: 0, y: 12, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.9 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          // Bottom-right corner; the AI tab keeps out of this corner (see AIAssistant's BOTTOM_CLEAR).
          className="group fixed bottom-[calc(var(--tabbar-h,0px)+var(--buybar-h,0px)+1.25rem)] right-5 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-gold/35 bg-noir text-gold shadow-[0_10px_30px_-10px_rgba(17,17,17,0.55)] transition-colors hover:bg-charcoal sm:bottom-[calc(var(--tabbar-h,0px)+var(--buybar-h,0px)+1.75rem)] sm:right-7"
        >
          {/* Reading progress, drawn as a ring that fills clockwise from the top. */}
          <svg aria-hidden="true" viewBox="0 0 48 48" className="absolute inset-0 h-full w-full -rotate-90">
            <circle cx="24" cy="24" r={RADIUS} fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1.5" />
            <motion.circle
              cx="24"
              cy="24"
              r={RADIUS}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              style={{ pathLength: progress }}
            />
          </svg>
          <Icon name="arrow_upward" size={18} className="relative transition-transform duration-300 group-hover:-translate-y-0.5" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
