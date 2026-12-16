"use client";

import { useState } from "react";

import { FriendsPanel } from "@/components/social/FriendsPanel";
import { TradeBuilderModal } from "@/components/social/TradeBuilderModal";
import { TradeRequestCard } from "@/components/social/TradeRequestCard";
import { WishlistMatches } from "@/components/social/WishlistMatches";
import { useGame } from "@/components/providers/GameProvider";
import { PageIntro } from "@/components/ui/PageIntro";

export function SocialScreen() {
  const {
    wishlistArtworkIds,
    wishlistMatches,
    trades,
    openCard,
    showToast,
    refresh,
  } = useGame();
  const [isTradeBuilderOpen, setIsTradeBuilderOpen] = useState(false);

  const incomingCount = trades.filter(
    (view) => view.trade.direction === "incoming",
  ).length;
  const outgoingCount = trades.length - incomingCount;

  return (
    <div className="space-y-7 sm:space-y-8">
      <PageIntro title="Friends & trades." />

      <WishlistMatches
        matches={wishlistMatches}
        totalWishlistCount={wishlistArtworkIds.length}
        onInspect={openCard}
      />

      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
        <section
          aria-labelledby="trade-desk-title"
          className="rounded-2xl border border-line bg-surface p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2
              id="trade-desk-title"
              className="font-serif text-[1.6rem] leading-none tracking-[-0.02em] text-ink"
            >
              Trade desk
            </h2>
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted">
                {incomingCount} incoming · {outgoingCount} outgoing
              </span>
              <button
                type="button"
                onClick={() => setIsTradeBuilderOpen(true)}
                className="inline-flex h-8 items-center rounded-full border border-line-strong px-3.5 text-xs font-medium text-ink transition-colors hover:bg-surface-sunken"
              >
                Build a trade
              </button>
            </div>
          </div>

          {trades.length === 0 ? (
            <p className="mt-4 border-t border-line pt-4 text-xs leading-relaxed text-muted">
              No open trades yet. Mark cards Up for Trade and build an offer.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-line border-t border-line">
              {trades.map(({ trade, friend, theirCard, yourCard }) => (
                <TradeRequestCard
                  key={trade.id}
                  trade={trade}
                  friend={friend}
                  theirCard={theirCard}
                  yourCard={yourCard}
                  onInspect={openCard}
                  onAction={showToast}
                  onResolved={() => {
                    void refresh();
                  }}
                />
              ))}
            </div>
          )}
        </section>

        <FriendsPanel matches={wishlistMatches} className="lg:col-span-5" />
      </div>

      {isTradeBuilderOpen ? (
        <TradeBuilderModal onClose={() => setIsTradeBuilderOpen(false)} />
      ) : null}
    </div>
  );
}
