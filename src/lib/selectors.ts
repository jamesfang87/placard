import { FINISH_ORDER, MAX_WALL_SLOTS } from "@/lib/constants";
import type {
  CardWithArtwork,
  Collection,
  CollectionProgressSummary,
  Cosmetic,
  OwnedCardEntry,
} from "@/types/game";

function finishRank(card: CardWithArtwork): number {
  return FINISH_ORDER.indexOf(card.finish);
}

function isBetterRepresentative(
  candidate: CardWithArtwork,
  current: CardWithArtwork,
): boolean {
  const rankDifference = finishRank(candidate) - finishRank(current);

  if (rankDifference !== 0) {
    return rankDifference > 0;
  }

  return Date.parse(candidate.capturedAt) > Date.parse(current.capturedAt);
}

export function getPrimaryOwnedCards(
  cards: CardWithArtwork[],
): Map<string, OwnedCardEntry> {
  const grouped = new Map<string, CardWithArtwork[]>();

  for (const card of cards) {
    const existing = grouped.get(card.artworkId);

    if (existing) {
      existing.push(card);
      continue;
    }

    grouped.set(card.artworkId, [card]);
  }

  const entries = new Map<string, OwnedCardEntry>();

  for (const [artworkId, group] of grouped) {
    const representative = group.reduce((best, candidate) =>
      isBetterRepresentative(candidate, best) ? candidate : best,
    );

    entries.set(artworkId, { card: representative, count: group.length });
  }

  return entries;
}

export function getCollectionProgress(
  collection: Collection,
  ownedArtworkIds: ReadonlySet<string>,
): CollectionProgressSummary {
  const totalCount = collection.artworkIds.length;
  const ownedCount = collection.artworkIds.filter((artworkId) =>
    ownedArtworkIds.has(artworkId),
  ).length;

  if (totalCount === 0) {
    return { ownedCount: 0, totalCount: 0, percent: 0, isComplete: false };
  }

  return {
    ownedCount,
    totalCount,
    percent: Math.round((ownedCount / totalCount) * 100),
    isComplete: ownedCount === totalCount,
  };
}

export function getPinnedSlots(
  cards: CardWithArtwork[],
): (CardWithArtwork | null)[] {
  return Array.from({ length: MAX_WALL_SLOTS }, (_, slotNumber) => {
    return (
      cards.find((card) => card.gallerySlot === slotNumber) ?? null
    );
  });
}

export function getUnlockedCosmetics(
  cosmetics: Cosmetic[],
  collections: Collection[],
  ownedArtworkIds: ReadonlySet<string>,
): Cosmetic[] {
  const unlockedIds = new Set(
    cosmetics
      .filter((cosmetic) => cosmetic.defaultUnlocked)
      .map((cosmetic) => cosmetic.id),
  );

  for (const collection of collections) {
    const progress = getCollectionProgress(collection, ownedArtworkIds);

    if (progress.isComplete) {
      unlockedIds.add(collection.rewardCosmeticId);
    }
  }

  return cosmetics.filter((cosmetic) => unlockedIds.has(cosmetic.id));
}

export function getCosmeticSourceLabel(
  cosmetic: Cosmetic,
  collections: Collection[],
): string {
  if (cosmetic.defaultUnlocked) {
    return "Included with Placard";
  }

  const collection = collections.find(
    (candidate) => candidate.rewardCosmeticId === cosmetic.id,
  );

  return collection
    ? `Reward for ${collection.name}`
    : "Collection reward";
}

export function getWishlistMatches(
  wishlistArtworkIds: readonly string[],
  communityCards: CardWithArtwork[],
): CardWithArtwork[] {
  const wantedIds = new Set(wishlistArtworkIds);

  return communityCards.filter(
    (card) => card.isForTrade && wantedIds.has(card.artworkId),
  );
}

export function getRecycleCandidate(
  cards: CardWithArtwork[],
  artworkId: string,
): CardWithArtwork | null {
  const copies = cards.filter((card) => card.artworkId === artworkId);

  if (copies.length < 2) {
    return null;
  }

  // Keep the best copy (highest finish, newest capture) and recycle the worst extra.
  const sorted = [...copies].sort((a, b) => {
    const rankDifference = finishRank(b) - finishRank(a);

    if (rankDifference !== 0) {
      return rankDifference;
    }

    return Date.parse(b.capturedAt) - Date.parse(a.capturedAt);
  });

  return sorted[sorted.length - 1] ?? null;
}
