import { Lock, Maximize2 } from "lucide-react";
import Image from "next/image";

import { TradingCard } from "@/components/card/TradingCard";
import type { Artwork, OwnedCardEntry } from "@/types/game";

interface OwnedCardTileProps {
  entry: OwnedCardEntry;
  onOpenDetails: (cardId: string) => void;
}

export function OwnedCardTile({ entry, onOpenDetails }: OwnedCardTileProps) {
  const { card, count } = entry;

  return (
    <div className="relative">
      <TradingCard card={card} />

      {count > 1 ? (
        <span className="absolute -left-1.5 -top-1.5 z-30 rounded-full bg-ink px-1.5 py-0.5 font-mono text-[9px] font-medium leading-none text-bg">
          ×{count}
        </span>
      ) : null}

      <button
        type="button"
        onClick={() => onOpenDetails(card.id)}
        aria-label={`Open full record for ${card.artwork.title}`}
        title="Open full record"
        className="absolute -right-1.5 -top-1.5 z-30 flex size-7 items-center justify-center rounded-full border border-line bg-bg text-muted transition-colors hover:text-ink"
      >
        <Maximize2 size={12} strokeWidth={1.8} aria-hidden="true" />
      </button>
    </div>
  );
}

interface LockedCardTileProps {
  artwork: Artwork;
  isWishlisted: boolean;
}

export function LockedCardTile({ artwork, isWishlisted }: LockedCardTileProps) {
  return (
    <div
      className="relative aspect-[5/7] overflow-hidden rounded-[10px] border border-line bg-surface-sunken"
      aria-label={`${artwork.title} by ${artwork.artist}, not yet collected`}
    >
      <Image
        src={artwork.officialImageUrl}
        alt=""
        fill
        sizes="(max-width: 640px) 50vw, 220px"
        className="object-cover opacity-30 grayscale blur-[1px] contrast-125 dark:opacity-20"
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
        <span className="absolute left-2 top-2 rounded bg-surface/80 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.12em] text-trade backdrop-blur-sm">
          Wanted
        </span>
      ) : null}
    </div>
  );
}

interface CardGridProps {
  artworks: Artwork[];
  ownedByArtwork: Map<string, OwnedCardEntry>;
  wishlistArtworkIds: readonly string[];
  onOpenDetails: (cardId: string) => void;
}

export function CardGrid({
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
}
