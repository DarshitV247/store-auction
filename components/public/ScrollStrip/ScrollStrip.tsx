"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "@/components/public/Icon/Icon";

/**
 * A horizontal row that scrolls sideways with arrow buttons instead of a scrollbar.
 *
 * The scrollbar is hidden (touch and trackpad swiping still work); the arrows page by most of the
 * visible width and fade out at either end. Soft edge fades hint that more is hidden.
 */
export default function ScrollStrip({
  children,
  label,
  tone = "light",
}: {
  children: ReactNode;
  label: string;
  /** "dark" for strips on a noir section: dark edge fades, outlined ivory arrows. */
  tone?: "light" | "dark";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const frame = requestAnimationFrame(update);
    el.addEventListener("scroll", update, { passive: true });
    // Content arrives after data loads and the width changes with the window.
    const observer = new ResizeObserver(update);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [update]);

  function page(direction: -1 | 1) {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: "smooth" });
  }

  const dark = tone === "dark";
  const arrow = `absolute top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full transition-all duration-300 ${
    dark
      ? "border border-gold/40 bg-noir text-gold shadow-[0_6px_20px_-8px_rgba(0,0,0,0.7)] hover:border-gold hover:bg-gold hover:text-noir"
      : "border border-neutral-300 bg-ivory text-noir shadow-[0_6px_20px_-8px_rgba(17,17,17,0.35)] hover:border-noir hover:bg-noir hover:text-ivory"
  }`;
  const fade = dark ? "from-noir" : "from-neutral-50";

  return (
    <div className="relative">
      {/* Edge fades, shown only on the side that has more to scroll to. */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 left-0 z-[5] w-16 bg-gradient-to-r ${fade} to-transparent transition-opacity duration-300 ${canLeft ? "opacity-100" : "opacity-0"}`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 right-0 z-[5] w-16 bg-gradient-to-l ${fade} to-transparent transition-opacity duration-300 ${canRight ? "opacity-100" : "opacity-0"}`}
      />

      <button
        type="button"
        onClick={() => page(-1)}
        aria-label={`Scroll ${label} left`}
        tabIndex={canLeft ? 0 : -1}
        className={`${arrow} -left-2 sm:-left-5 ${canLeft ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        <Icon name="chevron_left" size={20} />
      </button>
      <button
        type="button"
        onClick={() => page(1)}
        aria-label={`Scroll ${label} right`}
        tabIndex={canRight ? 0 : -1}
        className={`${arrow} -right-2 sm:-right-5 ${canRight ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        <Icon name="chevron_right" size={20} />
      </button>

      <div ref={ref} className="no-scrollbar overflow-x-auto scroll-smooth">
        {children}
      </div>
    </div>
  );
}
