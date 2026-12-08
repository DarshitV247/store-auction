"use client";

import { useEffect } from "react";
import { LottieSvg } from "lottie-react";
import loadingAnimation from "./loading-animation.json";

/**
 * The Lottie "Loading" study. Loaded on the client only (lottie-web touches `window` on import),
 * and it reports the moment it mounts, so the loader can time its hold from when the animation
 * actually starts playing rather than from page load.
 */
export default function LoaderArt({ play, onStart }: { play: boolean; onStart: () => void }) {
  useEffect(() => {
    onStart();
  }, [onStart]);

  return (
    // A fixed square with the player's SVG forced to fill it - left alone it renders at the
    // animation's native 1080px.
    <div className="relative aspect-square w-[min(70vw,380px)] overflow-hidden [&_svg]:!h-full [&_svg]:!w-full">
      <LottieSvg src={loadingAnimation} autoplay={play} loop className="absolute inset-0 h-full w-full" />
    </div>
  );
}
