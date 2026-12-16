"use client";

import { useSyncExternalStore } from "react";

import { MS_PER_SECOND } from "@/lib/constants";

let clockNow = 0;
let clockTimer: number | null = null;
const clockListeners = new Set<() => void>();

function tickClock(): void {
  clockNow = Date.now();

  for (const listener of clockListeners) {
    listener();
  }
}

function subscribeToClock(listener: () => void): () => void {
  clockListeners.add(listener);

  if (clockTimer === null) {
    clockNow = Date.now();
    clockTimer = window.setInterval(tickClock, MS_PER_SECOND);
  }

  listener();

  return () => {
    clockListeners.delete(listener);

    if (clockListeners.size === 0 && clockTimer !== null) {
      window.clearInterval(clockTimer);
      clockTimer = null;
    }
  };
}

function getClockSnapshot(): number {
  return clockNow;
}

function getServerClockSnapshot(): number {
  return 0;
}

export function useCountdown(deadline: number | null): number {
  const now = useSyncExternalStore(
    subscribeToClock,
    getClockSnapshot,
    getServerClockSnapshot,
  );

  if (deadline === null || now === 0) {
    return 0;
  }

  return Math.max(0, Math.ceil((deadline - now) / MS_PER_SECOND));
}
