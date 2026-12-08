"use client";

import Icon from "@/components/public/Icon/Icon";

/** Page numbers with gaps: 1 … 4 5 6 … 51. Never more than seven entries, however long the list. */
function pageWindow(current: number, total: number): Array<number | "gap"> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const out: Array<number | "gap"> = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push("gap");
    out.push(n);
  });
  return out;
}

/** Prev · 01 02 … 51 · Next, with the current page underlined in gold. */
export default function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-[8vh] flex flex-wrap items-center justify-center gap-1 border-t border-neutral-300/70 pt-[4vh]">
      <button
        type="button"
        onClick={() => onChange(Math.max(1, page - 1))}
        disabled={page === 1}
        aria-label="Previous page"
        className="label-caps flex h-10 items-center gap-1 px-3 text-noir transition-colors hover:text-brand-600 disabled:opacity-30"
      >
        <Icon name="arrow_back" size={15} /> Prev
      </button>
      {pageWindow(page, totalPages).map((n, i) =>
        n === "gap" ? (
          <span key={`gap-${i}`} className="px-1 font-label text-neutral-400">
            …
          </span>
        ) : (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            aria-current={n === page ? "page" : undefined}
            className={`relative flex h-10 min-w-10 items-center justify-center px-2 font-label text-[13px] font-semibold tabular-nums transition-colors after:absolute after:inset-x-2 after:bottom-1 after:h-[2px] ${
              n === page ? "text-noir after:bg-gold" : "text-neutral-500 after:bg-transparent hover:text-noir"
            }`}
          >
            {String(n).padStart(2, "0")}
          </button>
        ),
      )}
      <button
        type="button"
        onClick={() => onChange(Math.min(totalPages, page + 1))}
        disabled={page === totalPages}
        aria-label="Next page"
        className="label-caps flex h-10 items-center gap-1 px-3 text-noir transition-colors hover:text-brand-600 disabled:opacity-30"
      >
        Next <Icon name="arrow_forward" size={15} />
      </button>
    </nav>
  );
}
