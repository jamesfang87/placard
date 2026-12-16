import { Lock, Maximize2 } from "lucide-react";
import Image from "next/image";
import { memo } from "react";

import { TradingCard } from "@/components/card/TradingCard";
import type { Artwork, OwnedCardEntry } from "@/types/game";

interface OwnedCardTileProps {
  entry: OwnedCardEntry;
  onOpenDetails: (cardId: string) => void;
}

export const OwnedCardTile = memo(function OwnedCardTile({
  entry,
  onOpenDetails,
}: OwnedCardTileProps) {
  const { card, count } = entry;

  return (
    <div className="binder-tile relative">
      <TradingCard
        card={card}
        variant="lite"
        onActivate={() => onOpenDetails(card.id)}
      />

      {count > 1 ? (
        <span className="pointer-events-none absolute left-1 top-1 z-30 rounded-full bg-ink px-1.5 py-0.5 font-mono text-[9px] font-medium leading-none text-bg shadow-[0_2px_6px_rgba(0,0,0,0.35)]">
          ×{count}
        </span>
      ) : null}

      <span
        aria-hidden="true"
        title="Open full record"
        className="pointer-events-none absolute right-1 top-1 z-30 flex size-7 items-center justify-center rounded-full border border-line bg-bg/95 text-muted shadow-[0_2px_6px_rgba(0,0,0,0.25)]"
      >
        <Maximize2 size={12} strokeWidth={1.8} aria-hidden="true" />
      </span>
    </div>
  );
});

interface LockedCardTileProps {
  artwork: Artwork;
  isWishlisted: boolean;
}

export const LockedCardTile = memo(function LockedCardTile({
  artwork,
  isWishlisted,
}: LockedCardTileProps) {
  return (
    <div
      className="binder-tile relative aspect-[5/7] overflow-hidden rounded-[10px] border border-line bg-surface-sunken"
      aria-label={`${artwork.title} by ${artwork.artist}, not yet collected`}
    >
      <Image
        src={artwork.officialImageUrl}
        alt=""
        fill
        draggable={false}
        sizes="(max-width: 640px) 50vw, 220px"
        className="object-cover opacity-30 grayscale dark:opacity-20"
        style={{ objectPosition: artwork.imagePosition ?? "50% 50%" }}
      />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-3 text-center">
        <Lock size={13} strokeWidth={1.7} className="text-muted" aria-hidden="true" />
        <span className="line-clamp-2 font-serif text-[1.05rem] font-medium leading-[1.05] text-ink/80">
          {artwork.title}
        </span>
        <span className="line-clamp-1 text-[9px] uppercase tracking-[0.12em] text-muted">
          {artwork.artist}
        </span>
      </div>
      {isWishlisted ? (
        <span className="absolute left-2 top-2 rounded bg-surface/90 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.12em] text-trade">
          Wanted
        </span>
      ) : null}
    </div>
  );
});

interface CardGridProps {
  artworks: Artwork[];
  ownedByArtwork: Map<string, OwnedCardEntry>;
  wishlistArtworkIds: readonly string[];
  onOpenDetails: (cardId: string) => void;
}

export const CardGrid = memo(function CardGrid({
  artworks,
  ownedByArtwork,
  wishlistArtworkIds,
  onOpenDetails,
}: CardGridProps) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 sm:gap-x-5 md:grid-cols-4 lg:grid-cols-5 lg:gap-x-6">
      {artworks.map((artwork) => {
        const entry = ownedByArtwork.get(artwork.id);

        if (entry) {
          return (
            <OwnedCardTile
              key={artwork.id}
              entry={entry}
              onOpenDetails={onOpenDetails}
            />
          );
        }

        return (
          <LockedCardTile
            key={artwork.id}
            artwork={artwork}
            isWishlisted={wishlistArtworkIds.includes(artwork.id)}
          />
        );
      })}
    </div>
  );
});
