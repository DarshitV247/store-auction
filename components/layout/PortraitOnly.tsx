import { Smartphone } from "lucide-react";

/**
 * Provenix is portrait-only on phones. A phone turned sideways gets this message over the page
 * (shown purely by CSS: .portrait-only in globals.css); turning it back shows the page again,
 * nothing lost. Tablets and computers are unaffected. An installed app is locked to portrait by
 * the manifest (app/manifest.ts).
 */
export function PortraitOnly() {
  return (
    <div className="portrait-only" role="alert" aria-live="polite">
      <Smartphone className="portrait-only-icon h-12 w-12" aria-hidden="true" />
      <p className="text-lg font-semibold">Please rotate your phone</p>
      <p className="text-sm opacity-80">Provenix works in portrait. Turn your phone upright to continue.</p>
    </div>
  );
}
