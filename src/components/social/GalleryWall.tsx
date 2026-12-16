"use client";

import { ArrowUpRight, Plus, X } from "lucide-react";
import Link from "next/link";

import { TradingCard } from "@/components/card/TradingCard";
import type { CardWithArtwork } from "@/types/game";

interface GalleryWallProps {
  slots: (CardWithArtwork | null)[];
  onUnpin: (cardId: string) => void;
}

export function GalleryWall({ slots, onUnpin }: GalleryWallProps) {
  const pinnedCount = slots.filter((card) => card !== null).length;

  return (
    <section
      aria-labelledby="gallery-wall-title"
      className="rounded-2xl border border-line bg-surface p-5 sm:p-6"
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2
          id="gallery-wall-title"
          className="font-serif text-[1.6rem] leading-none tracking-[-0.02em] text-ink"
        >
          Gallery Wall
        </h2>
        <span className="text-xs text-muted">
          {pinnedCount} of {slots.length} pinned
        </span>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 sm:gap-x-6">
        {slots.map((card, index) =>
          card ? (
            <div key={card.id} className="relative">
              <TradingCard card={card} />
              <button
                type="button"
                onClick={() => onUnpin(card.id)}
                aria-label={`Remove ${card.artwork.title} from the wall`}
                title="Remove from wall"
                className="absolute -right-1.5 -top-1.5 z-30 flex size-7 items-center justify-center rounded-full border border-line bg-bg text-muted transition-colors hover:text-ink"
              >
                <X size={12} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <Link
              key={`empty-slot-${index}`}
              href="/binder"
              aria-label="Empty wall slot. Add a work from the binder."
              className="flex aspect-[5/7] flex-col items-center justify-center gap-2 rounded-[10px] border border-dashed border-line-strong text-muted transition-colors hover:border-ink/35 hover:text-ink"
            >
              <Plus size={15} strokeWidth={1.7} aria-hidden="true" />
              <span className="text-xs">Add work</span>
            </Link>
          ),
        )}
      </div>

      <div className="mt-5 flex justify-end">
        <Link
          href="/binder"
          className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink"
        >
          Browse the binder
          <ArrowUpRight size={12} strokeWidth={1.8} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
