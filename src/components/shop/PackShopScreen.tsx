"use client";

import { Sparkles, Ticket } from "lucide-react";
import { useState } from "react";

import { useGame } from "@/components/providers/GameProvider";
import { ShopBoosterPack } from "@/components/shop/ShopBoosterPack";
import {
  getPackTheme,
  packThemeStyle,
  type PackThemeStyle,
} from "@/components/shop/packThemes";
import { Button } from "@/components/ui/Button";
import { PageIntro } from "@/components/ui/PageIntro";
import {
  PACK_SIZE,
  SHOP_PACK_COST,
  SHOP_WISHLIST_WEIGHT,
} from "@/lib/constants";
import type { Artwork } from "@/types/game";

export function PackShopScreen() {
  const { artworks, cards, collections, tickets, buyShopPack } = useGame();
  const [pendingPackId, setPendingPackId] = useState<string | null>(null);

  const artworkById = new Map(artworks.map((artwork) => [artwork.id, artwork]));
  const ownedArtworkIds = new Set(cards.map((card) => card.artworkId));
  const packs = collections.filter(
    (collection) => collection.artworkIds.length >= PACK_SIZE,
  );

  const handleBuy = async (packId: string): Promise<void> => {
    if (pendingPackId !== null) {
      return;
    }

    setPendingPackId(packId);

    try {
      await buyShopPack(packId);
    } finally {
      setPendingPackId(null);
    }
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      <PageIntro
        eyebrow="Pack Shop"
        title="Choose a pack."
        lede={`Each focused pack holds ${PACK_SIZE} works drawn only from one collection, so the odds of finding the work you want are much higher. Wishlisted works are ${SHOP_WISHLIST_WEIGHT}× as likely.`}
        aside={
          <div className="inline-flex items-center gap-4 rounded-2xl border border-line bg-surface px-5 py-4">
            <span className="flex size-10 items-center justify-center rounded-full border border-line bg-bg text-accent-strong">
              <Ticket size={17} strokeWidth={1.7} aria-hidden="true" />
            </span>
            <div>
              <p className="eyebrow">Museum Tickets</p>
              <p className="mt-1 font-mono text-[1.8rem] leading-none text-ink">
                {tickets}
              </p>
            </div>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <Sparkles size={12} strokeWidth={1.7} aria-hidden="true" />
          {PACK_SIZE} cards per pack
        </span>
        <span>{SHOP_PACK_COST} tickets per focused pack</span>
        <span>Recycle duplicates in your binder to earn tickets</span>
      </div>

      {packs.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line-strong p-6 text-sm text-muted">
          No focused packs are available yet.
        </p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {packs.map((pack) => {
            const theme = getPackTheme(pack.name);
            const themeStyle: PackThemeStyle = packThemeStyle(theme);
            const packArtworks = pack.artworkIds
              .map((artworkId) => artworkById.get(artworkId))
              .filter((artwork): artwork is Artwork => artwork !== undefined);
            const ownCount = pack.artworkIds.filter((artworkId) =>
              ownedArtworkIds.has(artworkId),
            ).length;
            const isPending = pendingPackId === pack.id;
            const canAfford = tickets >= SHOP_PACK_COST;
            const missingTickets = SHOP_PACK_COST - tickets;

            return (
              <article
                key={pack.id}
                className="shop-pack-card flex flex-col rounded-2xl border border-line bg-surface p-5"
                style={themeStyle}
              >
                <div
                  className="shop-pack-card__stage"
                  onDragStart={(event) => event.preventDefault()}
                >
                  <ShopBoosterPack pack={pack} artworks={packArtworks} />
                </div>

                <div className="mt-5 flex flex-1 flex-col">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="font-serif text-[1.55rem] leading-[1.02] tracking-[-0.015em] text-ink">
                      {pack.name}
                    </h2>
                    <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                      {ownCount} / {pack.artworkIds.length} owned
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-muted">
                    {pack.description}
                  </p>

                  <div className="mt-4 flex items-center gap-2 border-t border-line pt-4 text-[11px] text-muted">
                    <Ticket size={12} strokeWidth={1.7} aria-hidden="true" />
                    <span>
                      {canAfford
                        ? `${SHOP_PACK_COST} tickets · 3 cards from this collection`
                        : `${SHOP_PACK_COST} tickets · need ${missingTickets} more`}
                    </span>
                  </div>

                  <Button
                    size="md"
                    className="mt-3 w-full"
                    disabled={pendingPackId !== null || !canAfford}
                    onClick={() => {
                      void handleBuy(pack.id);
                    }}
                  >
                    {isPending
                      ? "Opening…"
                      : canAfford
                        ? `Buy pack · ${SHOP_PACK_COST} tickets`
                        : `Need ${missingTickets} more tickets`}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
