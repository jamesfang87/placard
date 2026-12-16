import { memo } from "react";

import { CollectionProgress } from "@/components/binder/CollectionProgress";
import { LockedCardTile, OwnedCardTile } from "@/components/binder/CardGrid";
import { getCollectionProgress } from "@/lib/selectors";
import type {
  Artwork,
  Collection,
  Cosmetic,
  OwnedCardEntry,
} from "@/types/game";

interface CollectionShowcaseProps {
  collection: Collection;
  ownedByArtwork: Map<string, OwnedCardEntry>;
  ownedArtworkIds: ReadonlySet<string>;
  artworkById: Map<string, Artwork>;
  wishlistArtworkIds: readonly string[];
  reward?: Cosmetic;
  onOpenDetails: (cardId: string) => void;
}

export const CollectionShowcase = memo(function CollectionShowcase({
  collection,
  ownedByArtwork,
  ownedArtworkIds,
  artworkById,
  wishlistArtworkIds,
  reward,
  onOpenDetails,
}: CollectionShowcaseProps) {
  const progress = getCollectionProgress(collection, ownedArtworkIds);

  return (
    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <CollectionProgress
        collection={collection}
        progress={progress}
        reward={reward}
      />

      <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-7 border-t border-line pt-5 sm:grid-cols-4 sm:gap-x-5 lg:grid-cols-5 lg:gap-x-6">
        {collection.artworkIds.map((artworkId) => {
          const artwork = artworkById.get(artworkId);
          const entry = ownedByArtwork.get(artworkId);

          if (!artwork) {
            return null;
          }

          if (entry) {
            return (
              <OwnedCardTile
                key={artworkId}
                entry={entry}
                onOpenDetails={onOpenDetails}
              />
            );
          }

          return (
            <LockedCardTile
              key={artworkId}
              artwork={artwork}
              isWishlisted={wishlistArtworkIds.includes(artworkId)}
            />
          );
        })}
      </div>
    </section>
  );
});
