"use client";

import { useState } from "react";

import { CardGrid } from "@/components/binder/CardGrid";
import { CollectionShowcase } from "@/components/binder/CollectionShowcase";
import { useGame } from "@/components/providers/GameProvider";
import { PageIntro } from "@/components/ui/PageIntro";
import {
  SegmentedControl,
  type SegmentOption,
} from "@/components/ui/SegmentedControl";
import { mockCosmetics } from "@/lib/mock-data";
import {
  getCollectionProgress,
  getPrimaryOwnedCards,
} from "@/lib/selectors";
import type { BinderTab, Collection } from "@/types/game";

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

  const ownedByArtwork = getPrimaryOwnedCards(cards);
  const ownedArtworkIds = new Set(ownedByArtwork.keys());
  const artworkById = new Map(artworks.map((artwork) => [artwork.id, artwork]));
  const completedCollections = collections.filter((collection) =>
    getCollectionProgress(collection, ownedArtworkIds).isComplete,
  ).length;
  const visibleCollections =
    activeTab === "all"
      ? []
      : collections.filter((collection) => collection.category === activeTab);

  const getRewardFor = (collection: Collection) =>
    mockCosmetics.find(
      (cosmetic) => cosmetic.id === collection.rewardCosmeticId,
    );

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
          <p className="text-xs text-muted">
            {ownedByArtwork.size} of {artworks.length} works collected ·{" "}
            {cards.length} cards
          </p>

          {artworks.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line-strong p-6 text-sm text-muted">
              No works in the archive yet. Run the Met seed script to populate
              the catalog.
            </p>
          ) : (
            <CardGrid
              artworks={artworks}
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
