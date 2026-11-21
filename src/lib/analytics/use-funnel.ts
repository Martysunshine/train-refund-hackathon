"use client";

import { useCallback, useRef } from "react";
import type { FunnelEvent } from "./events";

/**
 * Counts each funnel event at most once per form attempt, in memory.
 * When disabled (the default), nothing leaves the browser.
 */
export function useFunnel(enabled: boolean) {
  const sent = useRef(new Set<FunnelEvent>());

  const track = useCallback(
    (event: FunnelEvent) => {
      if (!enabled || sent.current.has(event)) return;
      sent.current.add(event);
      try {
        void fetch("/api/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event }),
          keepalive: true,
          credentials: "omit",
        }).catch(() => undefined);
      } catch {
        // Counting must never affect the calculator.
      }
    },
    [enabled],
  );

  const newAttempt = useCallback(() => {
    sent.current = new Set();
  }, []);

  return { track, newAttempt };
}
