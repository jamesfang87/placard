"use client";

import { TradingCard } from "@/components/card/TradingCard";
import { useGame } from "@/components/providers/GameProvider";
import { FINISH_META, FINISH_ORDER } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { CardWithArtwork } from "@/types/game";

interface FeaturedCardStageProps {
  className?: string;
}

export function FeaturedCardStage({ className }: FeaturedCardStageProps) {
  const { cards, openCard } = useGame();
  let featuredCard: CardWithArtwork | null = null;

  for (const card of cards) {
    if (
      !featuredCard ||
      FINISH_ORDER.indexOf(card.finish) > FINISH_ORDER.indexOf(featuredCard.finish)
    ) {
      featuredCard = card;
    }
  }

  if (!featuredCard) {
    return (
      <section
        aria-label="Featured card"
        className={cn(
          "flex flex-col justify-center rounded-2xl border border-line bg-wall p-6 sm:p-8",
          className,
        )}
      >
        <p className="eyebrow">Featured card</p>
        <p className="mt-3 font-serif text-[1.8rem] leading-[1.05] tracking-[-0.02em] text-ink">
          Your first card will appear here.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="Featured card"
      data-tour="featured-card"
      className={cn(
        "flex flex-col rounded-2xl border border-line bg-wall p-6 sm:p-8",
        className,
      )}
    >
      <div className="flex flex-1 items-center justify-center py-2">
        <div className="w-[64%] max-w-[236px]">
          <TradingCard
            card={featuredCard}
            onActivate={() => openCard(featuredCard.id)}
          />
        </div>
      </div>

      <div className="mt-5 flex items-baseline justify-between gap-4">
        <p className="truncate font-serif text-lg font-medium leading-none text-ink">
          {featuredCard.artwork.title}
        </p>
        <p className="shrink-0 text-[11px] text-muted">
          {FINISH_META[featuredCard.finish].label}
        </p>
      </div>
    </section>
  );
}
