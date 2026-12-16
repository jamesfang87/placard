import Image from "next/image";

import { Avatar } from "@/components/ui/Avatar";
import { cn } from "@/lib/utils";
import type { WishlistMatch } from "@/types/game";

interface WishlistMatchesProps {
  matches: WishlistMatch[];
  totalWishlistCount: number;
  onInspect: (cardId: string) => void;
  className?: string;
}

export function WishlistMatches({
  matches,
  totalWishlistCount,
  onInspect,
  className,
}: WishlistMatchesProps) {
  return (
    <section
      aria-labelledby="wishlist-matches-title"
      className={cn(
        "rounded-2xl border border-line bg-surface p-5 sm:p-6",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-trade"
            />
            Wishlist Matches
          </p>
          <h2
            id="wishlist-matches-title"
            className="mt-2.5 font-serif text-[1.9rem] leading-[1.02] tracking-[-0.02em] text-ink"
          >
            {matches.length === 0
              ? "Nothing on the radar yet."
              : `${matches.length} ${matches.length === 1 ? "work" : "works"} friends would trade.`}
          </h2>
        </div>
        <span className="shrink-0 text-xs text-muted">
          {matches.length} of {totalWishlistCount} wishlist works
        </span>
      </div>

      {matches.length > 0 ? (
        <div className="mt-5 grid gap-x-5 gap-y-4 border-t border-line pt-4 sm:grid-cols-2 xl:grid-cols-4">
          {matches.map(({ card, ownerName, ownerHandle }) => (
            <button
              key={card.id}
              type="button"
              onClick={() => onInspect(card.id)}
              aria-label={`Inspect ${card.artwork.title}, up for trade from @${ownerHandle}`}
              className="group flex min-w-0 items-center gap-3 rounded-lg py-1 text-left transition-opacity hover:opacity-70"
            >
              <span className="relative h-[58px] w-[42px] shrink-0 overflow-hidden rounded bg-surface-sunken">
                <Image
                  src={card.artwork.officialImageUrl}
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
                <span className="line-clamp-2 block font-serif text-[17px] font-medium leading-[1.05] text-ink">
                  {card.artwork.title}
                </span>
                <span className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted">
                  <Avatar name={ownerName} size="xs" />
                  <span className="truncate">@{ownerHandle}</span>
                </span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <p className="mt-5 border-t border-line pt-4 text-sm text-muted">
          No wishlist works are up for trade yet.
        </p>
      )}
    </section>
  );
}
