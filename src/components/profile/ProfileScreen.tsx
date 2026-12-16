"use client";

import { Share2 } from "lucide-react";

import { CosmeticsShelf } from "@/components/profile/CosmeticsShelf";
import { SettingsPanel } from "@/components/profile/SettingsPanel";
import { useAuth } from "@/components/providers/AuthProvider";
import { useGame } from "@/components/providers/GameProvider";
import { GalleryWall } from "@/components/social/GalleryWall";
import { Button } from "@/components/ui/Button";
import { mockCosmetics } from "@/lib/mock-data";
import {
  getCollectionProgress,
  getCosmeticSourceLabel,
  getPinnedSlots,
  getPrimaryOwnedCards,
  getUnlockedCosmetics,
} from "@/lib/selectors";
import { formatJoinedMonth } from "@/lib/utils";

export function ProfileScreen() {
  const {
    profile,
    cards,
    artworks,
    collections,
    wishlistArtworkIds,
    togglePinToWall,
    openCard,
    showToast,
  } = useGame();
  const { isAnonymous } = useAuth();

  const ownedByArtwork = getPrimaryOwnedCards(cards);
  const ownedArtworkIds = new Set(ownedByArtwork.keys());
  const pinnedSlots = getPinnedSlots(cards);
  const completedCollections = collections.filter((collection) =>
    getCollectionProgress(collection, ownedArtworkIds).isComplete,
  ).length;
  const unlockedCosmetics = getUnlockedCosmetics(
    mockCosmetics,
    collections,
    ownedArtworkIds,
  );

  const sourceLabels: Record<string, string> = {};
  for (const cosmetic of mockCosmetics) {
    sourceLabels[cosmetic.id] = getCosmeticSourceLabel(cosmetic, collections);
  }

  const stats = [
    {
      label: "Works",
      value: ownedByArtwork.size,
      suffix: ` / ${artworks.length}`,
    },
    {
      label: "Cards",
      value: cards.length,
      suffix: cards.length > ownedByArtwork.size ? " incl. duplicates" : "",
    },
    {
      label: "Sets complete",
      value: completedCollections,
      suffix: ` / ${collections.length}`,
    },
    {
      label: "On wishlist",
      value: wishlistArtworkIds.length,
      suffix: "",
    },
  ];

  const handleShare = (): void => {
    showToast(
      `Share your friend code ${profile.friendCode} to invite a friend.`,
    );
  };

  return (
    <div className="space-y-6 sm:space-y-7">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full border border-line bg-surface-sunken font-serif text-2xl font-medium text-ink">
            {profile.displayName.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h1 className="font-serif text-[2.5rem] leading-none tracking-[-0.02em] text-ink sm:text-[3rem]">
              {profile.displayName}{" "}
              <span className="ml-1 align-middle font-sans text-[13px] font-normal tracking-normal text-muted">
                @{profile.username}
              </span>
            </h1>
            <p className="mt-2 text-xs text-muted">
              Friend code{" "}
              <span className="font-mono tracking-[0.06em] text-ink/80">
                {profile.friendCode}
              </span>{" "}
              · Collector since {formatJoinedMonth(profile.joinedAt)} ·{" "}
              {isAnonymous ? "Guest pass" : "Linked account"}
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={handleShare}
          className="w-fit"
        >
          <Share2 size={13} strokeWidth={1.7} aria-hidden="true" />
          Share profile
        </Button>
      </header>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-y border-line py-5 sm:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label}>
            <dt className="eyebrow">{stat.label}</dt>
            <dd className="mt-2 font-serif text-[1.8rem] leading-none tracking-[-0.01em] text-ink">
              {stat.value}
              <span className="font-sans text-[11px] font-normal text-muted">
                {stat.suffix}
              </span>
            </dd>
          </div>
        ))}
      </dl>

      <GalleryWall
        slots={pinnedSlots}
        ownedCards={cards}
        onPin={togglePinToWall}
        onUnpin={togglePinToWall}
        onOpenCard={openCard}
      />

      <div className="profile-deferred grid items-start gap-4 lg:grid-cols-12 lg:gap-5">
        <CosmeticsShelf
          className="lg:col-span-6"
          unlocked={unlockedCosmetics}
          lockedCount={mockCosmetics.length - unlockedCosmetics.length}
          activeWallpaperId={profile.activeWallpaperId}
          sourceLabels={sourceLabels}
        />
        <SettingsPanel className="lg:col-span-6" />
      </div>
    </div>
  );
}
