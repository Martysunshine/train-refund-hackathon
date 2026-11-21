"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { heroTrain } from "./assets";

interface Props {
  /** Optional overlay, e.g. the example estimate card. */
  children?: ReactNode;
  className?: string;
}

const MAX_TILT_DEG = 3;

/**
 * Pre-rendered 3D train for the hero. On devices with a fine pointer the render tilts a few
 * degrees toward the pointer (transform only, one rAF per frame, eased by a CSS transition).
 * Touch devices and reduced-motion users get the still image.
 */
export function HeroTrain({ children, className }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!fine.matches || reduced.matches) return;

    const area = stage.closest<HTMLElement>("[data-hero-area]") ?? stage;
    let frame = 0;
    let x = 0;
    let y = 0;

    const apply = () => {
      frame = 0;
      stage.style.setProperty("--tilt-x", `${(-y * MAX_TILT_DEG).toFixed(2)}deg`);
      stage.style.setProperty("--tilt-y", `${(x * MAX_TILT_DEG).toFixed(2)}deg`);
    };
    const onMove = (e: PointerEvent) => {
      const r = area.getBoundingClientRect();
      x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const onLeave = () => {
      x = 0;
      y = 0;
      if (!frame) frame = requestAnimationFrame(apply);
    };

    area.addEventListener("pointermove", onMove, { passive: true });
    area.addEventListener("pointerleave", onLeave);
    return () => {
      area.removeEventListener("pointermove", onMove);
      area.removeEventListener("pointerleave", onLeave);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className={`hero-train${className ? ` ${className}` : ""}`}>
      <div className="hero-train-stage" ref={stageRef}>
        <picture className="hero-train-picture">
          <source
            type="image/avif"
            srcSet={heroTrain.avifSrcSet}
            sizes="(min-width: 1024px) 620px, (min-width: 768px) 80vw, 100vw"
          />
          <source
            type="image/webp"
            srcSet={heroTrain.webpSrcSet}
            sizes="(min-width: 1024px) 620px, (min-width: 768px) 80vw, 100vw"
          />
          {/* Plain img inside picture: next/image would need an image optimiser binding on Workers. */}
          <img
            className="hero-train-img"
            src={heroTrain.fallback}
            alt=""
            width={heroTrain.width}
            height={heroTrain.height}
            fetchPriority="high"
            decoding="async"
            draggable={false}
          />
        </picture>
      </div>
      {children}
    </div>
  );
}
