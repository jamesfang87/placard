"use client";

import { useSyncExternalStore } from "react";

const subscribeToHydration = () => () => {};

export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
}
