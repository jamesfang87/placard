import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

import {
  EDITION_NUMBER_PADDING,
  MS_PER_HOUR,
  MS_PER_MINUTE,
  MS_PER_SECOND,
  SLOT_LABEL_PADDING,
} from "@/lib/constants";
import type { CountdownParts } from "@/types/game";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function getInitials(name: string, maxLetters = 2): string {
  const words = name
    .replace(/[@._-]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) {
    return "?";
  }

  return words
    .slice(0, maxLetters)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

export function formatCountdownParts(totalSeconds: number): CountdownParts {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / (MS_PER_HOUR / MS_PER_SECOND));
  const minutes = Math.floor(
    (safeSeconds % (MS_PER_HOUR / MS_PER_SECOND)) / (MS_PER_MINUTE / MS_PER_SECOND),
  );
  const seconds = safeSeconds % (MS_PER_MINUTE / MS_PER_SECOND);

  return {
    hours: String(hours).padStart(2, "0"),
    minutes: String(minutes).padStart(2, "0"),
    seconds: String(seconds).padStart(2, "0"),
    totalSeconds: safeSeconds,
  };
}

export function formatEditionNumber(editionNumber: number): string {
  return `#${String(editionNumber).padStart(EDITION_NUMBER_PADDING, "0")}`;
}

export function formatSlotNumber(slotNumber: number): string {
  return String(slotNumber).padStart(SLOT_LABEL_PADDING, "0");
}

export function formatCardDate(isoDate: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(isoDate));
}

export function formatJoinedMonth(isoDate: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(isoDate));
}

export function formatFinishOdds(weight: number): string {
  return `${Math.round(weight * 100)}%`;
}

export function formatBytes(bytes: number): string {
  const megabytes = bytes / (1024 * 1024);
  return `${megabytes.toFixed(megabytes >= 10 ? 0 : 1)} MB`;
}
