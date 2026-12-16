"use client";

import { useMemo, useState } from "react";

import { CardGrid } from "@/components/binder/CardGrid";
import { CollectionShowcase } from "@/components/binder/CollectionShowcase";
import { useGame } from "@/components/providers/GameProvider";
import { PageIntro } from "@/components/ui/PageIntro";
import {
  SegmentedControl,
  type SegmentOption,
} from "@/components/ui/SegmentedControl";
import { FINISH_ORDER } from "@/lib/constants";
import { mockCosmetics } from "@/lib/mock-data";
import {
  getCollectionProgress,
  getPrimaryOwnedCards,
} from "@/lib/selectors";
import type { BinderTab, Collection } from "@/types/game";

type BinderSort = "owned" | "rarity-desc" | "rarity-asc" | "title";

const BINDER_TABS: SegmentOption<BinderTab>[] = [
  { value: "all", label: "All Cards" },
  { value: "museum", label: "Museums" },
  { value: "movement", label: "Movements" },
  { value: "culture", label: "Cultures" },
  { value: "theme", label: "Themes" },
];

export function BinderScreen() {
  const {
    cards,
    wishlistArtworkIds,
    openCard,
    artworks,
    collections,
  } = useGame();
  const [activeTab, setActiveTab] = useState<BinderTab>("all");
  const [sortMode, setSortMode] = useState<BinderSort>("owned");

  const ownedByArtwork = useMemo(() => getPrimaryOwnedCards(cards), [cards]);
  const ownedArtworkIds = useMemo(
    () => new Set(ownedByArtwork.keys()),
    [ownedByArtwork],
  );
  const sortedArtworks = useMemo(() => [...artworks].sort((a, b) => {
    if (sortMode === "rarity-desc" || sortMode === "rarity-asc") {
      const aEntry = ownedByArtwork.get(a.id);
      const bEntry = ownedByArtwork.get(b.id);

      if (aEntry && !bEntry) {
        return -1;
      }

      if (!aEntry && bEntry) {
        return 1;
      }

      if (aEntry && bEntry) {
        const rarityDifference =
          FINISH_ORDER.indexOf(aEntry.card.finish) -
          FINISH_ORDER.indexOf(bEntry.card.finish);

        if (rarityDifference !== 0) {
          return sortMode === "rarity-desc"
            ? -rarityDifference
            : rarityDifference;
        }
      }

      return a.title.localeCompare(b.title);
    }

    if (sortMode === "owned") {
      const ownershipDifference =
        Number(!ownedByArtwork.has(a.id)) - Number(!ownedByArtwork.has(b.id));

      if (ownershipDifference !== 0) {
        return ownershipDifference;
      }
    }

    return a.title.localeCompare(b.title);
  }), [artworks, ownedByArtwork, sortMode]);
  const artworkById = useMemo(
    () => new Map(artworks.map((artwork) => [artwork.id, artwork])),
    [artworks],
  );
  const completedCollections = useMemo(
    () =>
      collections.filter((collection) =>
        getCollectionProgress(collection, ownedArtworkIds).isComplete,
      ).length,
    [collections, ownedArtworkIds],
  );
  const visibleCollections = useMemo(
    () =>
      activeTab === "all"
        ? []
        : collections.filter((collection) => collection.category === activeTab),
    [activeTab, collections],
  );
  const rewardByCollectionId = useMemo(
    () =>
      new Map<string, (typeof mockCosmetics)[number] | undefined>(
        collections.map((collection) => [
          collection.id,
          mockCosmetics.find(
            (cosmetic) => cosmetic.id === collection.rewardCosmeticId,
          ),
        ]),
      ),
    [collections],
  );
  const getRewardFor = (collection: Collection) =>
    rewardByCollectionId.get(collection.id);

  return (
    <div className="space-y-7 sm:space-y-8">
      <PageIntro
        title="Your Binder"
        aside={
          <div className="flex gap-8">
            <div>
              <p className="eyebrow">Works</p>
              <p className="mt-2 font-mono text-[13px] text-ink">
                {ownedByArtwork.size} / {artworks.length}
              </p>
            </div>
            <div>
              <p className="eyebrow">Sets complete</p>
              <p className="mt-2 font-mono text-[13px] text-ink">
                {completedCollections} / {collections.length}
              </p>
            </div>
          </div>
        }
      />

      <SegmentedControl
        options={BINDER_TABS}
        value={activeTab}
        onChange={setActiveTab}
        ariaLabel="Browse collections by category"
        layoutId="binder-tab"
      />

      {activeTab === "all" ? (
        <section aria-label="All cards" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted">
              {ownedByArtwork.size} of {artworks.length} works collected ·{" "}
              {cards.length} cards
            </p>
            <label className="inline-flex items-center gap-2 text-xs text-muted">
              <span>Sort</span>
              <select
                aria-label="Sort binder cards"
                value={sortMode}
                onChange={(event) => setSortMode(event.target.value as BinderSort)}
                className="h-9 rounded-full border border-line bg-surface px-3 text-xs font-medium text-ink outline-none transition-colors hover:border-line-strong focus-visible:ring-2 focus-visible:ring-accent"
              >
                <option value="owned">Owned first</option>
                <option value="rarity-desc">Rarity: high to low</option>
                <option value="rarity-asc">Rarity: low to high</option>
                <option value="title">Title A–Z</option>
              </select>
            </label>
          </div>

          {artworks.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line-strong p-6 text-sm text-muted">
              No works in the archive yet. Run the Met seed script to populate
              the catalog.
            </p>
          ) : (
            <CardGrid
              artworks={sortedArtworks}
              ownedByArtwork={ownedByArtwork}
              wishlistArtworkIds={wishlistArtworkIds}
              onOpenDetails={openCard}
            />
          )}
        </section>
      ) : null}

      {activeTab !== "all" ? (
        <div className="space-y-6">
          {visibleCollections.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line-strong p-6 text-sm text-muted">
              No collections in this room yet.
            </p>
          ) : (
            visibleCollections.map((collection) => (
              <CollectionShowcase
                key={collection.id}
                collection={collection}
                ownedByArtwork={ownedByArtwork}
                ownedArtworkIds={ownedArtworkIds}
                artworkById={artworkById}
                wishlistArtworkIds={wishlistArtworkIds}
                reward={getRewardFor(collection)}
                onOpenDetails={openCard}
              />
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
