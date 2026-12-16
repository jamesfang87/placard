"use client";

import { ArrowLeftRight } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { postJson } from "@/lib/api-client";
import { getCardImageUrl } from "@/lib/card";
import { FINISH_META } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type {
  AcceptTradeResponse,
  DeclineTradeResponse,
} from "@/types/api";
import type { CardWithArtwork, Friend, ToastTone, TradeRequest } from "@/types/game";

interface TradeRequestCardProps {
  trade: TradeRequest;
  friend: Friend;
  theirCard: CardWithArtwork;
  yourCard: CardWithArtwork;
  onInspect: (cardId: string) => void;
  onAction: (message: string, tone?: ToastTone) => void;
  onResolved: (tradeId: string) => void;
}

interface TradeCardButtonProps {
  eyebrow: string;
  card: CardWithArtwork;
  onInspect: (cardId: string) => void;
}

function TradeCardButton({
  eyebrow,
  card,
  onInspect,
}: TradeCardButtonProps) {
  return (
    <button
      type="button"
      onClick={() => onInspect(card.id)}
      className="group -m-1.5 flex min-w-0 items-center gap-3 rounded-lg p-1.5 text-left transition-colors hover:bg-surface-sunken"
    >
      <span className="relative h-[60px] w-[43px] shrink-0 overflow-hidden rounded bg-surface-sunken">
        <Image
          src={getCardImageUrl(card)}
          alt=""
          fill
          sizes="43px"
          className="object-cover"
          style={{ objectPosition: card.artwork.imagePosition ?? "50% 50%" }}
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] font-medium uppercase tracking-[0.12em] text-muted">
          {eyebrow}
        </span>
        <span className="mt-0.5 line-clamp-2 block font-serif text-[17px] font-medium leading-[1.05] text-ink">
          {card.artwork.title}
        </span>
        <span className="mt-1 block truncate text-[11px] text-muted">
          {FINISH_META[card.finish].label}
        </span>
      </span>
    </button>
  );
}

export function TradeRequestCard({
  trade,
  friend,
  theirCard,
  yourCard,
  onInspect,
  onAction,
  onResolved,
}: TradeRequestCardProps) {
  const isIncoming = trade.direction === "incoming";
  const friendFirstName = friend.displayName.split(" ")[0];
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAccept = async (): Promise<void> => {
    if (isSubmitting) {
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await postJson<AcceptTradeResponse>(
        `/api/trades/${trade.id}/accept`,
        {},
      );
      onAction(
        `Trade accepted — ${result.cards_swapped} ${result.cards_swapped === 1 ? "card" : "cards"} swapped.`,
        "success",
      );
      onResolved(trade.id);
    } catch (error) {
      onAction(
        error instanceof Error ? error.message : "Could not accept the trade.",
        "error",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDecline = async (): Promise<void> => {
    if (isSubmitting) {
      return;
    }

    setIsSubmitting(true);

    try {
      await postJson<DeclineTradeResponse>(
        `/api/trades/${trade.id}/decline`,
        {},
      );
      onAction(
        isIncoming ? "Trade declined." : "Offer withdrawn.",
        "success",
      );
      onResolved(trade.id);
    } catch (error) {
      onAction(
        error instanceof Error ? error.message : "Could not update the trade.",
        "error",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <article className="py-5 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={friend.displayName} size="sm" />
          <div className="min-w-0">
            <p className="text-[13px] font-medium leading-snug text-ink">
              {isIncoming
                ? `${friend.displayName} proposes a trade`
                : `Waiting on ${friend.displayName}`}
            </p>
            <p className="mt-0.5 text-[11px] text-muted">
              {trade.createdAtLabel}
            </p>
          </div>
        </div>
        <span
          className={cn(
            "shrink-0 text-[10px] font-medium uppercase tracking-[0.12em]",
            isIncoming ? "text-trade" : "text-muted",
          )}
        >
          {isIncoming ? "Incoming" : "Outgoing"}
        </span>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:grid sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center sm:gap-4">
        <TradeCardButton
          eyebrow={`${friendFirstName} gives`}
          card={theirCard}
          onInspect={onInspect}
        />
        <span className="mx-auto flex size-6 rotate-90 items-center justify-center text-muted sm:rotate-0">
          <ArrowLeftRight size={13} strokeWidth={1.7} aria-hidden="true" />
        </span>
        <TradeCardButton
          eyebrow="You give"
          card={yourCard}
          onInspect={onInspect}
        />
      </div>

      <div className="mt-4 flex justify-end">
        <div className="flex items-center gap-1.5">
          {isIncoming ? (
            <>
              <Button
                size="sm"
                variant="ghost"
                disabled={isSubmitting}
                onClick={() => {
                  void handleDecline();
                }}
              >
                Decline
              </Button>
              <Button
                size="sm"
                disabled={isSubmitting}
                onClick={() => {
                  void handleAccept();
                }}
              >
                {isSubmitting ? "Working…" : "Accept trade"}
              </Button>
            </>
          ) : (
            <Button
              size="sm"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => {
                void handleDecline();
              }}
            >
              {isSubmitting ? "Working…" : "Withdraw offer"}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
