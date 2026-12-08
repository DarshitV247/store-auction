"use client";

interface Props {
  min: number;
  max: number;
  valueMin: number;
  valueMax: number;
  onChange: (min: number, max: number) => void;
}

/** Positions along the track; the prices they stand for are spread on a log scale. */
const STEPS = 1000;

/** A price people would pick: two significant figures (1,234 -> 1,200; 87,654 -> 88,000). */
function round(value: number): number {
  if (value < 100) return Math.round(value);
  const unit = 10 ** (Math.floor(Math.log10(value)) - 1);
  return Math.round(value / unit) * unit;
}

/**
 * Two thumbs on one hairline track: ivory thumbs with a gold ring, the chosen range in gold.
 *
 * Lots run from a few dollars to millions, so the track is logarithmic: $100, $1k, $10k and $100k
 * each get their share of it, rather than everything under $100k sitting in the first few pixels.
 * The ends of the track are exactly `min` and `max`.
 */
export default function PriceRangeSlider({ min, max, valueMin, valueMax, onChange }: Props) {
  const low = Math.max(1, min);
  const span = Math.log(Math.max(max, low + 1) / low);
  const toPos = (value: number) =>
    value <= low ? 0 : value >= max ? STEPS : Math.round((Math.log(value / low) / span) * STEPS);
  const toPrice = (pos: number) => (pos <= 0 ? min : pos >= STEPS ? max : Math.min(max, Math.max(min, round(low * Math.exp((pos / STEPS) * span)))));

  const posMin = toPos(valueMin);
  const posMax = toPos(valueMax);

  return (
    <div className="dual-range relative h-5">
      <style>{`
        .dual-range input[type="range"] {
          position: absolute;
          width: 100%;
          top: 0;
          left: 0;
          margin: 0;
          -webkit-appearance: none;
          appearance: none;
          background: transparent;
          pointer-events: none;
        }
        .dual-range input[type="range"]::-webkit-slider-thumb {
          -webkit-appearance: none;
          pointer-events: auto;
          width: 16px;
          height: 16px;
          border-radius: 9999px;
          background: var(--color-ivory);
          border: 2px solid var(--color-gold);
          cursor: pointer;
          margin-top: 2px;
          transition: transform 0.15s ease;
        }
        .dual-range input[type="range"]::-webkit-slider-thumb:hover { transform: scale(1.15); }
        .dual-range input[type="range"]::-moz-range-thumb {
          pointer-events: auto;
          width: 16px;
          height: 16px;
          border-radius: 9999px;
          background: var(--color-ivory);
          border: 2px solid var(--color-gold);
          cursor: pointer;
        }
        .dual-range input[type="range"]::-webkit-slider-runnable-track {
          height: 20px;
          background: transparent;
        }
        .dual-range input[type="range"]:focus-visible::-webkit-slider-thumb {
          box-shadow: 0 0 0 4px rgb(201 168 76 / 25%);
        }
      `}</style>

      <div className="absolute top-1/2 h-px w-full -translate-y-1/2 bg-neutral-300" />
      <div
        className="absolute top-1/2 h-[2px] -translate-y-1/2 bg-gold"
        style={{ left: `${(posMin / STEPS) * 100}%`, right: `${100 - (posMax / STEPS) * 100}%` }}
      />

      <input
        type="range"
        aria-label="Minimum price"
        min={0}
        max={STEPS}
        value={posMin}
        onChange={(e) => onChange(toPrice(Math.min(Number(e.target.value), posMax - 1)), valueMax)}
      />
      <input
        type="range"
        aria-label="Maximum price"
        min={0}
        max={STEPS}
        value={posMax}
        onChange={(e) => onChange(valueMin, toPrice(Math.max(Number(e.target.value), posMin + 1)))}
      />
    </div>
  );
}
