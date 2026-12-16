"use client";

import { QrCode } from "lucide-react";
import QRCode from "qrcode";
import { useState, type FormEvent } from "react";

import { FriendQrModal } from "@/components/social/FriendQrModal";
import { useGame } from "@/components/providers/GameProvider";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { postJson } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { FriendRequestResponse } from "@/types/api";
import type { WishlistMatch } from "@/types/game";

interface FriendsPanelProps {
  matches: WishlistMatch[];
  className?: string;
}

const QR_SIZE = 208;
const QR_DARK = "#171716";
const QR_LIGHT = "#ffffff";

export function FriendsPanel({ matches, className }: FriendsPanelProps) {
  const { friends, profile, showToast, refresh } = useGame();
  const [query, setQuery] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const sendFriendQuery = async (rawQuery: string): Promise<void> => {
    const trimmedQuery = rawQuery.trim();

    if (!trimmedQuery) {
      showToast("Enter a username or friend code first.", "error");
      return;
    }

    if (isSubmitting) {
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await postJson<FriendRequestResponse>("/api/friends", {
        query: trimmedQuery,
      });
      showToast(
        result.status === "accepted"
          ? `You and @${result.friend.username} are now friends.`
          : `Friend request sent to @${result.friend.username}.`,
        "success",
      );
      setQuery("");
      await refresh();
    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : "Could not send the friend request.",
        "error",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    void sendFriendQuery(query);
  };

  const handleOpenQr = async (): Promise<void> => {
    try {
      if (!qrDataUrl) {
        const payload = JSON.stringify({
          type: "placard-friend",
          code: profile.friendCode,
        });
        const generated = await QRCode.toDataURL(payload, {
          width: QR_SIZE,
          margin: 1,
          color: { dark: QR_DARK, light: QR_LIGHT },
        });
        setQrDataUrl(generated);
      }

      setQrOpen(true);
    } catch (error) {
      console.error("Could not generate QR code:", error);
      showToast("Could not generate a QR code.", "error");
    }
  };

  const getMatchCount = (friendId: string): number =>
    matches.filter((match) => match.card.ownerId === friendId).length;

  return (
    <section
      aria-labelledby="friends-title"
      className={cn(
        "rounded-2xl border border-line bg-surface p-5 sm:p-6",
        className,
      )}
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2
          id="friends-title"
          className="font-serif text-[1.6rem] leading-none tracking-[-0.02em] text-ink"
        >
          Friends
        </h2>
        <span className="text-xs text-muted">{friends.length} friends</span>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
        <label htmlFor="friend-lookup" className="sr-only">
          Add a friend by username or friend code
        </label>
        <input
          id="friend-lookup"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Username or friend code"
          autoComplete="off"
          disabled={isSubmitting}
          className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-transparent px-3 text-[13px] text-ink placeholder:text-muted/60"
        />
        <Button
          type="submit"
          size="sm"
          aria-label="Send friend request"
          className="h-10 px-4"
          disabled={isSubmitting}
        >
          Add
        </Button>
      </form>

      <button
        type="button"
        onClick={() => {
          void handleOpenQr();
        }}
        className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-ink"
      >
        <QrCode size={13} strokeWidth={1.7} aria-hidden="true" />
        Scan a QR code
      </button>

      {friends.length === 0 ? (
        <p className="mt-4 border-t border-line pt-4 text-xs leading-relaxed text-muted">
          No friends yet. Add someone by handle, friend code, or QR.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-line border-t border-line">
          {friends.map((friend) => {
            const matchCount = getMatchCount(friend.id);

            return (
              <li key={friend.id} className="flex items-center gap-3 py-3.5 last:pb-0">
                <Avatar name={friend.displayName} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-ink">
                    {friend.displayName}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-muted">
                    @{friend.username}
                    {friend.friendCode ? ` · ${friend.friendCode}` : ""}
                  </p>
                </div>
                {matchCount > 0 ? (
                  <span className="shrink-0 text-[10px] font-medium uppercase tracking-[0.1em] text-trade">
                    {matchCount} {matchCount === 1 ? "match" : "matches"}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <FriendQrModal
        open={qrOpen}
        qrDataUrl={qrDataUrl}
        onClose={() => setQrOpen(false)}
        onScanned={(friendCode) => {
          setQrOpen(false);
          void sendFriendQuery(friendCode);
        }}
      />
    </section>
  );
}
