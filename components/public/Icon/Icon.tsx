"use client";

import type { CSSProperties } from "react";

/**
 * A Google Material Symbols icon.
 *
 * The font is loaded once in app/layout.tsx. Sizing is done through font-size rather than
 * width/height, which is how the icon font works - `size` sets both the box and the glyph so an
 * icon lines up with text of the same size.
 */
export interface IconProps {
  /** Material Symbols glyph name, e.g. "chevron_left", "gavel", "search". */
  name: string;
  /** Pixel size of the glyph. Defaults to 20, matching the inline text around it. */
  size?: number;
  /** Fill the glyph rather than outlining it. */
  filled?: boolean;
  /** Stroke weight, 100-700. */
  weight?: number;
  className?: string;
  style?: CSSProperties;
}

export default function Icon({
  name,
  size = 20,
  filled = false,
  weight = 400,
  className = "",
  style,
}: IconProps) {
  return (
    <span
      aria-hidden="true"
      translate="no"
      className={`material-symbols-outlined select-none ${className}`}
      style={{
        fontSize: size,
        width: size,
        height: size,
        lineHeight: 1,
        // The variable axes the Material Symbols font exposes. Without an explicit FILL the
        // glyph inherits whatever the last icon set, which is why this is always written out.
        fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' ${weight}, 'GRAD' 0, 'opsz' ${size}`,
        ...style,
      }}
    >
      {name}
    </span>
  );
}
