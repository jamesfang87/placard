"use client";

import { Check } from "lucide-react";
import Image from "next/image";
import { useState, type FormEvent } from "react";

import { TradingCard } from "@/components/card/TradingCard";
import { useGame } from "@/components/providers/GameProvider";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { postJson } from "@/lib/api-client";
import { getCardImageUrl } from "@/lib/card";
import {
  FINISH_META,
  MAX_TRADE_ITEMS,
  MIN_TRADE_ITEMS,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { CreateTradeResponse } from "@/types/api";
import type { CardWithArtwork } from "@/types/game";

interface TradeBuilderModalProps {
  onClose: () => void;
}

interface SelectableCardProps {
  card: CardWithArtwork;
  selected: boolean;
  onToggle: (cardId: string) => void;
}

function SelectableCard({ card, selected, onToggle }: SelectableCardProps) {
  return (
    <button
      type="button"
      onClick={() => onToggle(card.id)}
      aria-pressed={selected}
      className={cn(
        "flex w-full items-center gap-3 rounded-lg p-1.5 text-left transition-colors",
        selected ? "bg-accent-soft" : "hover:bg-surface-sunken",
      )}
    >
      <span className="relative h-[54px] w-10 shrink-0 overflow-hidden rounded bg-surface-sunken">
        <Image
          src={getCardImageUrl(card)}
          alt=""
          fill
          sizes="40px"
          className="object-cover"
          style={{ objectPosition: card.artwork.imagePosition ?? "50% 50%" }}
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block font-serif text-[16px] font-medium leading-[1.05] text-ink">
          {card.artwork.title}
        </span>
        <span className="mt-1 block truncate text-[10px] uppercase tracking-[0.1em] text-muted">
          {FINISH_META[card.finish].label}
        </span>
      </span>
      <span
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-full border",
          selected
            ? "border-ink bg-ink text-bg"
            : "border-line-strong text-transparent",
        )}
      >
        <Check size={11} strokeWidth={2.2} aria-hidden="true" />
      </span>
    </button>
  );
}

function SelectionPreview({
  label,
  cards,
}: {
  label: string;
  cards: CardWithArtwork[];
}) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
        {label}
      </p>
      {cards.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {cards.map((card) => (
            <div key={card.id} className="w-[84px] shrink-0 sm:w-[96px]">
              <TradingCard card={card} />
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-2 flex aspect-[5/7] w-[84px] items-center justify-center rounded-[10px] border border-dashed border-line-strong text-[10px] text-muted sm:w-[96px]">
          None
        </div>
      )}
    </div>
  );
}

export function TradeBuilderModal({ onClose }: TradeBuilderModalProps) {
  const { cards, friends, tradeableCards, profile, showToast, refresh } =
    useGame();
  const selectableFriends = friends.filter((friend) =>
    tradeableCards.some((card) => card.ownerId === friend.id),
  );
  const [friendId, setFriendId] = useState(selectableFriends[0]?.id ?? "");
  const [offeredIds, setOfferedIds] = useState<string[]>([]);
  const [requestedIds, setRequestedIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const friend = selectableFriends.find((candidate) => candidate.id === friendId);
  const myTradeCards = cards.filter(
    (card) => card.ownerId === profile.id && card.isForTrade,
  );
  const friendTradeCards = tradeableCards.filter(
    (card) => card.ownerId === friendId,
  );
  const offeredCards = offeredIds
    .map((id) => cards.find((card) => card.id === id) ?? null)
    .filter((card): card is CardWithArtwork => card !== null);
  const requestedCards = requestedIds
    .map((id) => tradeableCards.find((card) => card.id === id) ?? null)
    .filter((card): card is CardWithArtwork => card !== null);
  const isBalanced =
    offeredIds.length === requestedIds.length &&
    offeredIds.length >= MIN_TRADE_ITEMS &&
    offeredIds.length <= MAX_TRADE_ITEMS;

  const handleToggle = (
    cardId: string,
    currentIds: string[],
    setIds: (ids: string[]) => void,
  ): void => {
    setErrorMessage(null);

    if (currentIds.includes(cardId)) {
      setIds(currentIds.filter((id) => id !== cardId));
      return;
    }

    if (currentIds.length >= MAX_TRADE_ITEMS) {
      setErrorMessage(`Up to ${MAX_TRADE_ITEMS} cards per side.`);
      return;
    }

    setIds([...currentIds, cardId]);
  };

  const handleFriendChange = (nextFriendId: string): void => {
    setFriendId(nextFriendId);
    setRequestedIds([]);
    setErrorMessage(null);
  };

  const handleClose = (): void => {
    if (!isSubmitting) {
      onClose();
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();

    if (isSubmitting || !friend) {
      return;
    }

    if (!isBalanced) {
      setErrorMessage("Offer and request the same number of cards (1 to 3).");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await postJson<CreateTradeResponse>("/api/trades", {
        receiverId: friend.id,
        offeredCardIds: offeredIds,
        requestedCardIds: requestedIds,
      });
      showToast(`Trade proposed to @${friend.username}.`, "success");
      await refresh();
      onClose();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not propose the trade.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      open
      onClose={handleClose}
      eyebrow="Trade Builder"
      title="Propose a trade"
      className="max-w-3xl"
    >
      <form
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
        className="max-h-[75dvh] overflow-y-auto px-6 pb-6 sm:px-7 sm:pb-7"
      >
        {selectableFriends.length === 0 ? (
          <p className="mt-2 text-sm leading-relaxed text-muted">
            No friends have cards Up for Trade yet. Add a friend or ask them to
            mark a card first.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="trade-friend" className="text-xs font-medium text-ink">
                Trade with
              </label>
              <select
                id="trade-friend"
                value={friendId}
                onChange={(event) => handleFriendChange(event.target.value)}
                disabled={isSubmitting}
                className="h-9 rounded-lg border border-line bg-transparent px-2.5 text-xs text-ink"
              >
                {selectableFriends.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.displayName} (@{candidate.username})
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 grid gap-6 border-t border-line pt-4 sm:grid-cols-2">
              <section aria-label="Cards you give">
                <h3 className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
                  You give · {offeredIds.length}/{MAX_TRADE_ITEMS}
                </h3>
                {myTradeCards.length > 0 ? (
                  <div className="mt-2 space-y-1">
                    {myTradeCards.map((card) => (
                      <SelectableCard
                        key={card.id}
                        card={card}
                        selected={offeredIds.includes(card.id)}
                        onToggle={(cardId) =>
                          handleToggle(cardId, offeredIds, setOfferedIds)
                        }
                      />
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-xs leading-relaxed text-muted">
                    Mark a card Up for Trade from its card record first.
                  </p>
                )}
              </section>

              <section aria-label="Cards you request">
                <h3 className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
                  {friend ? `${friend.displayName.split(" ")[0]} gives` : "They give"}{" "}
                  · {requestedIds.length}/{MAX_TRADE_ITEMS}
                </h3>
                <div className="mt-2 space-y-1">
                  {friendTradeCards.map((card) => (
                    <SelectableCard
                      key={card.id}
                      card={card}
                      selected={requestedIds.includes(card.id)}
                      onToggle={(cardId) =>
                        handleToggle(cardId, requestedIds, setRequestedIds)
                      }
                    />
                  ))}
                </div>
              </section>
            </div>

            <div className="mt-5 grid gap-6 border-t border-line pt-4 sm:grid-cols-2">
              <SelectionPreview label="Your offer" cards={offeredCards} />
              <SelectionPreview label="Their cards" cards={requestedCards} />
            </div>
          </>
        )}

        {errorMessage ? (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-trade-soft px-3 py-2.5 text-xs leading-relaxed text-trade"
          >
            {errorMessage}
          </p>
        ) : null}

        <Button
          type="submit"
          size="lg"
          className="mt-5 w-full"
          disabled={isSubmitting || !isBalanced || !friend}
        >
          {isSubmitting ? "Proposing…" : "Propose trade"}
        </Button>
      </form>
    </Modal>
  );
}
