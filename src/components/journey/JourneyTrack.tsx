import type { CSSProperties } from "react";
import { trainSide } from "@/components/brand/assets";
import { useCopy } from "@/lib/i18n/client";
import { type JourneyView, trainProgress } from "./derive";

interface Props {
  view: JourneyView;
  /** Stick to the top of the viewport while its container scrolls (calculator card). */
  sticky?: boolean;
  className?: string;
}

/**
 * The journey line: stations on a rail and a train that stands at the current one.
 *
 * The train position (--p, 0 to 1 along the line) follows the view's progress, so it advances
 * with every answer; data-pos is the current station and the CSS fallback. The train moves
 * with transforms only, and the whole graphic is aria-hidden: screen readers get the ordered
 * list with aria-current. It has no live region of its own; the calculator's result region
 * stays the only announcer.
 */
export function JourneyTrack({ view, sticky = false, className }: Props) {
  const { journey: copy } = useCopy();
  const count = view.stations.length;
  const current = view.stations[view.position];
  const along = count > 1 ? trainProgress(view) / (count - 1) : 0;
  // CSP allows inline styles (style-src 'unsafe-inline'); only a number is written here.
  const style = { "--p": along.toFixed(4) } as CSSProperties;

  return (
    <div
      className={`journey${className ? ` ${className}` : ""}`}
      role="group"
      aria-label={view.label}
      data-count={count}
      data-pos={view.position}
      data-progress={trainProgress(view).toFixed(2)}
      data-status={view.status}
      data-sticky={sticky ? "true" : undefined}
      data-testid="journey"
      style={style}
    >
      <p className="journey-head" aria-hidden="true">
        <span className="journey-step">{copy.stepOf(view.position + 1, count)}</span>
        <span className="journey-sep"> · </span>
        <span className="journey-current">{current?.label}</span>
      </p>

      <div className="journey-stage">
        <div className="journey-rail" aria-hidden="true">
          <span className="journey-fill" />
        </div>

        <ol className="journey-stations">
          {view.stations.map((station, i) => (
            <li
              key={station.id}
              className="journey-station"
              data-state={station.state}
              aria-current={i === view.position ? "step" : undefined}
            >
              <span className="journey-dot" aria-hidden="true" />
              <span className="journey-label">{station.label}</span>
              <span className="visually-hidden">: {copy.state[station.state]}</span>
            </li>
          ))}
        </ol>

        <div className="journey-train-layer" aria-hidden="true">
          <div className="journey-carrier">
            <div className="journey-motion">
              <picture className="journey-train">
                <source type="image/avif" srcSet={trainSide.avifSrcSet} sizes="(min-width: 768px) 132px, 72px" />
                <source type="image/webp" srcSet={trainSide.webpSrcSet} sizes="(min-width: 768px) 132px, 72px" />
                {/* Plain img inside picture: next/image would need an image optimiser binding on Workers. */}
                <img
                  src={trainSide.fallback}
                  alt=""
                  width={trainSide.width}
                  height={trainSide.height}
                  decoding="async"
                  loading="eager"
                  draggable={false}
                />
              </picture>
            </div>
          </div>
        </div>
      </div>

      {view.note ? <p className="journey-note">{view.note}</p> : null}
    </div>
  );
}
