/**
 * The parchment band behind a page header.
 *
 * Replaces the 109 KB hero-bg.png that used to sit behind every public page header: the artwork
 * was a flat ground plus a soft bloom, which CSS draws for nothing. One element, no request, no
 * layout shift, and it scales to any viewport instead of being letterboxed or cropped.
 *
 * Purely decorative, so it is hidden from assistive technology. The parent needs `relative`.
 */
export default function BannerBackdrop() {
  return (
    <div aria-hidden="true" className="absolute inset-0 bg-neutral-50">
      {/* Warm gilt bloom off the top right, matching the hero. */}
      <div className="absolute inset-0 bg-[radial-gradient(120%_110%_at_85%_0%,rgba(156,124,46,0.20)_0%,rgba(156,124,46,0.07)_42%,transparent_74%)]" />
      {/* Settles the band into the page below rather than ending on a hard edge. */}
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-neutral-50" />
      <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-brand-500/35 to-transparent" />
    </div>
  );
}
