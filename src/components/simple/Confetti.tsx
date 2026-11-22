"use client";

import { useEffect, useRef } from "react";

/** The usual party mix: every colour of the rainbow, bright. */
const COLORS = ["#ff4d4d", "#ff9f1c", "#ffd60a", "#3ddc84", "#2ec4f1", "#4d7cff", "#a259ff", "#ff5fa2"];
const COUNT = 140;
const DURATION_MS = 3200;

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  angle: number;
  spin: number;
  wobble: number;
  /** Steady fall speed once the burst has slowed down, in px per frame. */
  fall: number;
  color: string;
}

/**
 * A short burst of confetti over the screen when the amount is shown. Decoration only: hidden
 * from screen readers, never catches a tap, and skipped when the system asks for less motion.
 */
export function Confetti() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    // Two cannons just below the top corners of the column, shooting up and inwards.
    const column = Math.min(width, 440);
    const left = (width - column) / 2;
    const pieces: Piece[] = Array.from({ length: COUNT }, (_, i) => {
      const fromLeft = i % 2 === 0;
      const angle = (fromLeft ? -60 : -120) + (Math.random() - 0.5) * 50;
      const speed = 11 + Math.random() * 11;
      return {
        x: fromLeft ? left + 8 : left + column - 8,
        y: height * 0.28,
        vx: Math.cos((angle * Math.PI) / 180) * speed,
        vy: Math.sin((angle * Math.PI) / 180) * speed,
        w: 6 + Math.random() * 6,
        h: 8 + Math.random() * 8,
        angle: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.3,
        wobble: Math.random() * Math.PI * 2,
        fall: 2.5 + Math.random() * 1.5,
        color: COLORS[i % COLORS.length] ?? "#da0019",
      };
    });

    let frame = 0;
    const start = performance.now();
    let last = start;
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 16.7, 3);
      last = now;
      const t = (now - start) / DURATION_MS;
      ctx.clearRect(0, 0, width, height);
      ctx.globalAlpha = t < 0.75 ? 1 : Math.max(0, (1 - t) / 0.25);
      for (const p of pieces) {
        // The burst slows down fast; then each piece drifts down at its own pace, swaying.
        p.vx *= 0.94 ** dt;
        p.vy *= 0.94 ** dt;
        p.wobble += 0.1 * dt;
        p.x += (p.vx + Math.sin(p.wobble) * 0.8) * dt;
        p.y += (p.vy + p.fall) * dt;
        p.angle += p.spin * dt;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        // Flip on one axis so the pieces seem to tumble.
        ctx.scale(1, Math.cos(p.wobble));
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (t < 1) frame = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, width, height);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return <canvas ref={canvasRef} className="sf-confetti" aria-hidden="true" />;
}
