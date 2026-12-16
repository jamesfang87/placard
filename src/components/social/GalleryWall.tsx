"use client";

import { ArrowUpRight, Plus, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { TradingCard } from "@/components/card/TradingCard";
import { Modal } from "@/components/ui/Modal";
import { getCardImageUrl } from "@/lib/card";
import { FINISH_META } from "@/lib/constants";
import type { CardWithArtwork } from "@/types/game";

interface GalleryWallProps {
  slots: (CardWithArtwork | null)[];
  ownedCards: CardWithArtwork[];
  onPin: (cardId: string) => void;
  onUnpin: (cardId: string) => void;
  onOpenCard: (cardId: string) => void;
}

export function GalleryWall({
  slots,
  ownedCards,
  onPin,
  onUnpin,
  onOpenCard,
}: GalleryWallProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const pinnedCount = slots.filter((card) => card !== null).length;
  const unpinnedCards = ownedCards.filter((card) => card.gallerySlot === null);

  const handlePin = (cardId: string): void => {
    onPin(cardId);
    setPickerOpen(false);
  };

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
              <TradingCard
                card={card}
                variant="lite"
                onActivate={() => onOpenCard(card.id)}
              />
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
            <button
              key={`empty-slot-${index}`}
              type="button"
              onClick={() => setPickerOpen(true)}
              aria-label="Add a work to the gallery wall"
              className="flex aspect-[5/7] flex-col items-center justify-center gap-2 rounded-[10px] border border-dashed border-line-strong text-muted transition-colors hover:border-ink/35 hover:text-ink"
            >
              <Plus size={15} strokeWidth={1.7} aria-hidden="true" />
              <span className="text-xs">Add work</span>
            </button>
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

      <Modal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        eyebrow="Gallery Wall"
        title="Add a work"
      >
        <div className="px-6 pb-6 sm:px-7 sm:pb-7">
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Choose one of your cards to pin to the wall.
          </p>

          {unpinnedCards.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-line-strong p-5 text-center">
              <p className="text-sm text-ink">No cards available to pin yet.</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Open a Daily Archive pack or capture a work in the museum first.
              </p>
              <Link
                href="/"
                onClick={() => setPickerOpen(false)}
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-ink underline decoration-line-strong underline-offset-4"
              >
                Go to Home
                <ArrowUpRight size={12} strokeWidth={1.8} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <ul className="mt-4 max-h-[55dvh] divide-y divide-line overflow-y-auto border-y border-line">
              {unpinnedCards.map((card) => (
                <li key={card.id}>
                  <button
                    type="button"
                    onClick={() => handlePin(card.id)}
                    className="group flex w-full items-center gap-3 py-3 text-left transition-opacity hover:opacity-70"
                  >
                    <span className="relative h-[58px] w-[42px] shrink-0 overflow-hidden rounded-[5px] bg-surface-sunken">
                      <Image
                        src={getCardImageUrl(card)}
                        alt=""
                        fill
                        sizes="42px"
                        className="object-cover"
                        style={{
                          objectPosition: card.artwork.imagePosition ?? "50% 50%",
                        }}
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 block font-serif text-[17px] font-medium leading-[1.08] text-ink">
                        {card.artwork.title}
                      </span>
                      <span className="mt-1 block truncate text-[11px] text-muted">
                        {card.artwork.artist} · {FINISH_META[card.finish].label}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full border border-line-strong px-3 py-1.5 text-[11px] font-medium text-ink transition-colors group-hover:border-ink">
                      Pin
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Modal>
    </section>
  );
}
