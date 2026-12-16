"use client";

import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { useGame } from "@/components/providers/GameProvider";
import { Avatar } from "@/components/ui/Avatar";
import { getCardImageUrl } from "@/lib/card";
import { cn, formatCardDate } from "@/lib/utils";

interface ActivityFeedProps {
  className?: string;
}

export function ActivityFeed({ className }: ActivityFeedProps) {
  const { recentCards, openCard } = useGame();

  return (
    <div className={cn("min-w-0", className)}>
      <div className="flex items-center justify-between gap-4 pb-4">
        <h2
          id="activity-title"
          className="font-serif text-[1.6rem] leading-none tracking-[-0.02em] text-ink"
        >
          Recent cards
        </h2>
        <Link
          href="/social"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted transition-colors hover:text-ink"
        >
          View all
          <ArrowUpRight size={12} strokeWidth={1.8} aria-hidden="true" />
        </Link>
      </div>

      {recentCards.length === 0 ? (
        <p className="border-t border-line pt-4 text-xs leading-relaxed text-muted">
          No cards minted yet. Your captures and archive draws will show up here.
        </p>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {recentCards.map((card) => (
            <li key={card.id}>
              <button
                type="button"
                onClick={() => openCard(card.id)}
                className="group flex w-full items-center gap-3 py-3.5 text-left"
              >
                <Avatar name={card.ownerHandle} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] text-muted">
                    <strong className="font-medium text-ink">
                      @{card.ownerHandle}
                    </strong>{" "}
                    {card.captureType === "field_capture"
                      ? card.isVerifiedVisit
                        ? "captured a work on a Verified Visit"
                        : "captured a work"
                      : "drew from the Daily Archive"}
                  </span>
                  <span className="mt-1 block truncate font-serif text-[18px] font-medium leading-tight text-ink">
                    {card.artwork.title}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-muted sm:hidden">
                    {formatCardDate(card.capturedAt)}
                  </span>
                </span>
                <span className="relative size-11 shrink-0 overflow-hidden rounded-md bg-surface-sunken">
                  <Image
                    src={getCardImageUrl(card)}
                    alt=""
                    fill
                    sizes="44px"
                    className="object-cover"
                    style={{
                      objectPosition: card.artwork.imagePosition ?? "50% 50%",
                    }}
                  />
                </span>
                <span className="hidden w-[72px] shrink-0 text-right text-[11px] text-muted sm:block">
                  {formatCardDate(card.capturedAt)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
