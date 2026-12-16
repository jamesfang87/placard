"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "@/components/providers/AuthProvider";
import { Button } from "@/components/ui/Button";
import { postJson } from "@/lib/api-client";
import { mapArtworkRowToArtwork, mapUserCardRowToCard } from "@/lib/card-mapper";
import {
  invalidateCatalogSnapshot,
  loadCatalogSnapshot,
} from "@/lib/catalog-client";
import {
  MAX_TRADE_ITEMS,
  MAX_WALL_SLOTS,
  PACK_COOLDOWN_MS,
  RECYCLE_TICKET_PAYOUTS,
  TOAST_DURATION_MS,
} from "@/lib/constants";
import {
  buyLocalShopPack,
  getLocalCards,
  getLocalCollections,
  localProfileToRow,
  localRowToAppProfile,
  openLocalPack,
  readLocalGuest,
  recycleLocalCard,
  toggleLocalWishlist,
  updateLocalCard,
} from "@/lib/local-guest";
import { localCatalogArtworks } from "@/lib/local-catalog";
import {
  getPrimaryOwnedCards,
  getRecycleCandidate,
} from "@/lib/selectors";
import { createClient } from "@/lib/supabase/client";
import { formatCardDate, formatSlotNumber } from "@/lib/utils";
import type {
  BuyShopPackResponse,
  OpenPackResponse,
  RecycleCardResponse,
} from "@/types/api";
import type { Database } from "@/types/database";
import type {
  Artwork,
  CardWithArtwork,
  Collection,
  Friend,
  PackSource,
  Profile,
  ToastMessage,
  ToastTone,
  TradeRequest,
  TradeView,
  WishlistMatch,
} from "@/types/game";

type UserCardRow = Database["public"]["Tables"]["user_cards"]["Row"];
type TradeRow = Database["public"]["Tables"]["trades"]["Row"];
function buildWishlistMatches(
  wishlistIds: readonly string[],
  tradeableCards: CardWithArtwork[],
  userId: string,
): WishlistMatch[] {
  const wantedIds = new Set(wishlistIds);

  return tradeableCards
    .filter(
      (card) => card.ownerId !== userId && wantedIds.has(card.artworkId),
    )
    .map((card) => ({
      card,
      ownerName: card.ownerHandle,
      ownerHandle: card.ownerHandle,
    }));
}

interface GameContextValue {
  userId: string;
  profile: Profile;
  artworks: Artwork[];
  collections: Collection[];
  cards: CardWithArtwork[];
  tickets: number;
  wishlistArtworkIds: string[];
  wishlistMatches: WishlistMatch[];
  tradeableCards: CardWithArtwork[];
  friends: Friend[];
  trades: TradeView[];
  recentCards: CardWithArtwork[];
  activeCard: CardWithArtwork | null;
  isPackOpen: boolean;
  packCards: CardWithArtwork[];
  packNewCardIds: string[];
  packSource: PackSource;
  nextPackAt: number | null;
  toast: ToastMessage | null;
  refresh: () => Promise<void>;
  openCard: (cardId: string) => void;
  closeCard: () => void;
  openPack: () => void;
  buyShopPack: (packId: string) => Promise<void>;
  closePack: () => void;
  toggleForTrade: (cardId: string) => void;
  toggleWishlist: (artworkId: string) => void;
  togglePinToWall: (cardId: string) => void;
  recycleCard: (cardId: string) => void;
  showToast: (message: string, tone?: ToastTone) => void;
}

const GameContext = createContext<GameContextValue | null>(null);
const RECENT_CARD_LIMIT = 6;
const TOAST_ERROR_FALLBACK = "Something went wrong. Please try again.";

function toProfile(row: Database["public"]["Tables"]["profiles"]["Row"]): Profile {
  return {
    id: row.id,
    displayName: row.username,
    username: row.username,
    friendCode: row.friend_code,
    museumTickets: row.museum_tickets,
    activeWallpaperId: row.active_wallpaper_id,
    joinedAt: row.created_at,
  };
}

function getMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function GameProvider({ children }: { children: ReactNode }) {
  const { user, profile: authProfile, isLocal } = useAuth();
  const userId = user?.id ?? authProfile?.id ?? "";

  const [profile, setProfile] = useState<Profile | null>(null);
  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [cards, setCards] = useState<CardWithArtwork[]>([]);
  const [tickets, setTickets] = useState(0);
  const [wishlistArtworkIds, setWishlistArtworkIds] = useState<string[]>([]);
  const [wishlistMatches, setWishlistMatches] = useState<WishlistMatch[]>([]);
  const [tradeableCards, setTradeableCards] = useState<CardWithArtwork[]>([]);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [trades, setTrades] = useState<TradeView[]>([]);
  const [recentCards, setRecentCards] = useState<CardWithArtwork[]>([]);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [isPackOpen, setIsPackOpen] = useState(false);
  const [packCards, setPackCards] = useState<CardWithArtwork[]>([]);
  const [packNewCardIds, setPackNewCardIds] = useState<string[]>([]);
  const [packSource, setPackSource] = useState<PackSource>({
    kind: "daily",
    name: "The Daily Archive",
  });
  const [nextPackAt, setNextPackAt] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const packBusyRef = useRef(false);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastTone = "default"): void => {
      setToast({ id: Date.now(), message, tone });

      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }

      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, TOAST_DURATION_MS);
    },
    [],
  );

  const loadData = useCallback(async (): Promise<void> => {
    if (!userId) {
      throw new Error("No signed-in collector.");
    }

    if (isLocal) {
      const guest = readLocalGuest();
      const row = localProfileToRow(guest.profile);
      const localCards = getLocalCards(guest);
      const openedAt = row.last_pack_opened_at
        ? Date.parse(row.last_pack_opened_at)
        : null;

      setProfile(localRowToAppProfile(row));
      setTickets(row.museum_tickets);
      setArtworks([...localCatalogArtworks]);
      setCollections(getLocalCollections());
      setCards(localCards);
      setWishlistArtworkIds(guest.wishlistArtworkIds);
      setWishlistMatches([]);
      setTradeableCards([]);
      setFriends([]);
      setTrades([]);
      setRecentCards(localCards.slice(0, RECENT_CARD_LIMIT));
      setNextPackAt(
        openedAt !== null && openedAt + PACK_COOLDOWN_MS > Date.now()
          ? openedAt + PACK_COOLDOWN_MS
          : null,
      );
      return;
    }

    const supabase = createClient();
    const [
      catalog,
      profileResult,
      ownedResult,
      wishlistResult,
      profilesResult,
      recentResult,
      friendshipsResult,
      tradesResult,
    ] = await Promise.all([
      loadCatalogSnapshot(supabase),
      supabase.from("profiles").select("*").eq("id", userId).single(),
      supabase
        .from("user_cards")
        .select("*")
        .eq("owner_id", userId)
        .order("captured_at", { ascending: false }),
      supabase.from("wishlists").select("artwork_id").eq("user_id", userId),
      supabase.from("profiles").select("id, username, friend_code"),
      supabase
        .from("user_cards")
        .select("*")
        .order("captured_at", { ascending: false })
        .limit(RECENT_CARD_LIMIT),
      supabase
        .from("friendships")
        .select("*")
        .or(`user_id.eq.${userId},friend_id.eq.${userId}`)
        .eq("status", "accepted"),
      supabase
        .from("trades")
        .select("*")
        .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
        .eq("status", "pending")
        .order("created_at", { ascending: false }),
    ]);

    for (const result of [
      profileResult,
      ownedResult,
      wishlistResult,
      profilesResult,
      recentResult,
      friendshipsResult,
      tradesResult,
    ]) {
      if (result.error) {
        throw new Error(result.error.message);
      }
    }

    if (!profileResult.data) {
      throw new Error("Profile not found.");
    }

    const artworkRowById = catalog.artworkRowById;
    const profileRows = profilesResult.data ?? [];
    const profileById = new Map(profileRows.map((row) => [row.id, row]));

    const mapCard = (row: UserCardRow): CardWithArtwork | null => {
      const artworkRow = artworkRowById.get(row.artwork_id);

      if (!artworkRow) {
        return null;
      }

      return mapUserCardRowToCard(
        row,
        mapArtworkRowToArtwork(artworkRow),
        profileById.get(row.owner_id)?.username ?? "collector",
        profileById.get(row.original_capturer_id)?.username ?? "collector",
      );
    };

    const ownCards = (ownedResult.data ?? [])
      .map(mapCard)
      .filter((card): card is CardWithArtwork => card !== null);
    const ownWishlistIds = (wishlistResult.data ?? []).map((row) => row.artwork_id);
    const cardById = new Map(ownCards.map((card) => [card.id, card]));

    for (const row of recentResult.data ?? []) {
      if (!cardById.has(row.id)) {
        const mapped = mapCard(row);
        if (mapped) {
          cardById.set(mapped.id, mapped);
        }
      }
    }

    const tradeRows = tradesResult.data ?? [];
    const tradeIds = tradeRows.map((trade) => trade.id);
    const [tradeItemsResult, tradeableResult] = await Promise.all([
      tradeIds.length > 0
        ? supabase.from("trade_items").select("*").in("trade_id", tradeIds)
        : Promise.resolve({ data: [], error: null }),
      supabase
        .from("user_cards")
        .select("*")
        .eq("is_for_trade", true)
        .order("captured_at", { ascending: false })
        .limit(MAX_TRADE_ITEMS * 50),
    ]);

    if (tradeItemsResult.error) {
      throw new Error(tradeItemsResult.error.message);
    }
    if (tradeableResult.error) {
      throw new Error(tradeableResult.error.message);
    }

    const tradeItems = tradeItemsResult.data ?? [];
    const missingCardIds = Array.from(
      new Set(
        tradeItems
          .map((item) => item.user_card_id)
          .filter((cardId) => !cardById.has(cardId)),
      ),
    );

    if (missingCardIds.length > 0) {
      const { data: extraCards, error: extraError } = await supabase
        .from("user_cards")
        .select("*")
        .in("id", missingCardIds);

      if (extraError) {
        throw new Error(extraError.message);
      }

      for (const row of extraCards ?? []) {
        const mapped = mapCard(row);
        if (mapped) {
          cardById.set(mapped.id, mapped);
        }
      }
    }

    const loadedTradeableCards = (tradeableResult.data ?? [])
      .map(mapCard)
      .filter((card): card is CardWithArtwork => card !== null);

    const acceptedFriendIds = new Set<string>();
    for (const friendship of friendshipsResult.data ?? []) {
      acceptedFriendIds.add(
        friendship.user_id === userId ? friendship.friend_id : friendship.user_id,
      );
    }

    const loadedFriends: Friend[] = Array.from(acceptedFriendIds).map((friendId) => {
      const row = profileById.get(friendId);
      return {
        id: friendId,
        displayName: row?.username ?? "Collector",
        username: row?.username ?? "collector",
        friendCode: row?.friend_code ?? "",
        activityLabel: "Collector",
      };
    });

    const matches: WishlistMatch[] = [];
    for (const card of loadedTradeableCards) {
      if (card.ownerId === userId || !ownWishlistIds.includes(card.artworkId)) {
        continue;
      }

      const owner = profileById.get(card.ownerId);
      matches.push({
        card,
        ownerName: owner?.username ?? card.ownerHandle,
        ownerHandle: owner?.username ?? card.ownerHandle,
      });
    }

    const tradeViews: TradeView[] = [];
    for (const trade of tradeRows as TradeRow[]) {
      const isIncoming = trade.receiver_id === userId;
      const friendId = isIncoming ? trade.sender_id : trade.receiver_id;
      const items = tradeItems.filter((item) => item.trade_id === trade.id);
      const theirItem = items.find((item) => item.from_user_id === friendId);
      const yourItem = items.find((item) => item.from_user_id === userId);
      const theirCard = theirItem ? cardById.get(theirItem.user_card_id) : null;
      const yourCard = yourItem ? cardById.get(yourItem.user_card_id) : null;
      const friendRow = profileById.get(friendId);
      const friend: Friend = {
        id: friendId,
        displayName: friendRow?.username ?? "Collector",
        username: friendRow?.username ?? "collector",
        friendCode: friendRow?.friend_code ?? "",
        activityLabel: "Collector",
      };

      if (!theirCard || !yourCard) {
        continue;
      }

      const tradeRequest: TradeRequest = {
        id: trade.id,
        direction: isIncoming ? "incoming" : "outgoing",
        friendId,
        theirCardId: theirCard.id,
        yourCardId: yourCard.id,
        createdAtLabel: formatCardDate(trade.created_at),
      };
      tradeViews.push({
        trade: tradeRequest,
        friend,
        theirCard,
        yourCard,
      });
    }

    const recentMapped = (recentResult.data ?? [])
      .map(mapCard)
      .filter((card): card is CardWithArtwork => card !== null);

    const profileRow = profileResult.data;
    const openedAt = profileRow.last_pack_opened_at
      ? new Date(profileRow.last_pack_opened_at).getTime()
      : null;

    setProfile(toProfile(profileRow));
    setTickets(profileRow.museum_tickets);
    setArtworks(catalog.artworks);
    setCollections(catalog.collections);
    setCards(ownCards);
    setWishlistArtworkIds(ownWishlistIds);
    setWishlistMatches(matches);
    setTradeableCards(loadedTradeableCards);
    setFriends(loadedFriends);
    setTrades(tradeViews);
    setRecentCards(recentMapped);
    setNextPackAt(openedAt !== null && openedAt + PACK_COOLDOWN_MS > Date.now() ? openedAt + PACK_COOLDOWN_MS : null);
  }, [isLocal, userId]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void loadData()
        .catch((error: unknown) => {
          console.error("Live data load failed:", getMessage(error, "unknown"));
          if (active) {
            setLoadError(getMessage(error, "Could not load your collection."));
          }
        })
        .finally(() => {
          if (active) {
            setInitialLoading(false);
          }
        });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [loadData]);

  const refresh = useCallback(async (): Promise<void> => {
    try {
      await loadData();
    } catch (error) {
      console.error("Refresh failed:", getMessage(error, "unknown"));
      showToast(getMessage(error, "Could not refresh your collection."), "error");
    }
  }, [loadData, showToast]);

  const retryLoad = (): void => {
    setInitialLoading(true);
    setLoadError(null);
    void loadData()
      .catch((error: unknown) => {
        setLoadError(getMessage(error, "Could not load your collection."));
      })
      .finally(() => setInitialLoading(false));
  };

  const allKnownCards = useMemo(() => {
    const map = new Map<string, CardWithArtwork>();
    for (const card of [
      ...packCards,
      ...recentCards,
      ...wishlistMatches.map((match) => match.card),
      ...trades.flatMap((view) => [view.theirCard, view.yourCard]),
      ...cards,
    ]) {
      map.set(card.id, card);
    }
    return map;
  }, [cards, packCards, recentCards, trades, wishlistMatches]);

  const activeCard = activeCardId
    ? allKnownCards.get(activeCardId) ?? null
    : null;

  const openCard = useCallback(
    (cardId: string): void => {
      if (!allKnownCards.has(cardId)) {
        showToast("That card is not available in your current view.", "error");
        return;
      }
      setActiveCardId(cardId);
    },
    [allKnownCards, showToast],
  );

  const closeCard = useCallback((): void => {
    setActiveCardId(null);
  }, []);

  const openPack = useCallback((): void => {
    if (packBusyRef.current) {
      return;
    }

    packBusyRef.current = true;
    const existingArtworkIds = new Set(
      cards.map((card) => card.artworkId),
    );
    const knownArtworkIds = new Set(artworks.map((artwork) => artwork.id));

    void (async () => {
      try {
        const result: OpenPackResponse = isLocal
          ? openLocalPack()
          : await postJson<OpenPackResponse>("/api/packs/open", {});
        const newCardIds = result.cards
          .filter((card) => !existingArtworkIds.has(card.artworkId))
          .map((card) => card.id);
        const catalogChanged = result.cards.some(
          (card) => !knownArtworkIds.has(card.artworkId),
        );
        if (catalogChanged && !isLocal) {
          invalidateCatalogSnapshot();
          void refresh();
        }
        setPackCards(result.cards);
        setPackNewCardIds(newCardIds);
        setPackSource({ kind: "daily", name: "The Daily Archive" });
        setIsPackOpen(true);
        setNextPackAt(new Date(result.next_available_at).getTime());
        setCards((current) => [...result.cards, ...current]);
        setRecentCards((current) =>
          [...result.cards, ...current].slice(0, RECENT_CARD_LIMIT),
        );
      } catch (error) {
        showToast(
          getMessage(error, "Could not open the Daily Archive."),
          "error",
        );
      } finally {
        packBusyRef.current = false;
      }
    })();
  }, [artworks, cards, isLocal, refresh, showToast]);

  const buyShopPack = useCallback(
    async (packId: string): Promise<void> => {
      if (packBusyRef.current) {
        return;
      }

      packBusyRef.current = true;
      const existingArtworkIds = new Set(
        cards.map((card) => card.artworkId),
      );
      const knownArtworkIds = new Set(artworks.map((artwork) => artwork.id));

      try {
        const result: BuyShopPackResponse = isLocal
          ? buyLocalShopPack(packId)
          : await postJson<BuyShopPackResponse>("/api/packs/buy", { packId });
        const newCardIds = result.cards
          .filter((card) => !existingArtworkIds.has(card.artworkId))
          .map((card) => card.id);
        const catalogChanged = result.cards.some(
          (card) => !knownArtworkIds.has(card.artworkId),
        );
        if (catalogChanged && !isLocal) {
          invalidateCatalogSnapshot();
          void refresh();
        }
        setPackCards(result.cards);
        setPackNewCardIds(newCardIds);
        setPackSource({ kind: "shop", name: result.pack.name });
        setIsPackOpen(true);
        setTickets(result.museum_tickets);
        setCards((current) => [...result.cards, ...current]);
        setRecentCards((current) =>
          [...result.cards, ...current].slice(0, RECENT_CARD_LIMIT),
        );
      } catch (error) {
        showToast(
          getMessage(error, "Could not buy that pack. Try again."),
          "error",
        );
      } finally {
        packBusyRef.current = false;
      }
    },
    [artworks, cards, isLocal, refresh, showToast],
  );

  const closePack = useCallback((): void => {
    setIsPackOpen(false);
  }, []);

  const toggleForTrade = useCallback(
    (cardId: string): void => {
      const card = cards.find((candidate) => candidate.id === cardId);

      if (!card) {
        showToast("Only cards in your binder can be listed for trade.", "error");
        return;
      }

      const nextForTrade = !card.isForTrade;
      const applyForTrade = (value: boolean): void => {
        setCards((current) =>
          current.map((candidate) =>
            candidate.id === cardId
              ? { ...candidate, isForTrade: value }
              : candidate,
          ),
        );
        setRecentCards((current) =>
          current.map((candidate) =>
            candidate.id === cardId
              ? { ...candidate, isForTrade: value }
              : candidate,
          ),
        );
      };
      const tradeMessage = (): string =>
        nextForTrade
          ? `${card.artwork.title} is now up for trade.`
          : `${card.artwork.title} is no longer up for trade.`;

      if (isLocal) {
        updateLocalCard(cardId, { isForTrade: nextForTrade });
        applyForTrade(nextForTrade);
        showToast(tradeMessage(), "success");
        return;
      }

      applyForTrade(nextForTrade);

      void (async () => {
        const supabase = createClient();
        const { error } = await supabase
          .from("user_cards")
          .update({ is_for_trade: nextForTrade })
          .eq("id", cardId)
          .eq("owner_id", userId);

        if (error) {
          applyForTrade(!nextForTrade);
          showToast(getMessage(error, TOAST_ERROR_FALLBACK), "error");
          return;
        }

        showToast(tradeMessage(), "success");
      })();
    },
    [cards, isLocal, showToast, userId],
  );

  const toggleWishlist = useCallback(
    (artworkId: string): void => {
      const isWishlisted = wishlistArtworkIds.includes(artworkId);
      const artwork = artworks.find((candidate) => candidate.id === artworkId);

      const previousIds = wishlistArtworkIds;
      const nextIds = isWishlisted
        ? wishlistArtworkIds.filter((id) => id !== artworkId)
        : [...wishlistArtworkIds, artworkId];
      const applyWishlist = (ids: string[]): void => {
        setWishlistArtworkIds(ids);
        setWishlistMatches(
          buildWishlistMatches(ids, tradeableCards, userId),
        );
      };
      const wishlistMessage = (): string =>
        isWishlisted
          ? `Removed ${artwork?.title ?? "work"} from your wishlist.`
          : `Added ${artwork?.title ?? "work"} to your wishlist.`;

      if (isLocal) {
        toggleLocalWishlist(artworkId);
        applyWishlist(nextIds);
        showToast(wishlistMessage(), "success");
        return;
      }

      applyWishlist(nextIds);

      void (async () => {
        const supabase = createClient();
        const result = isWishlisted
          ? await supabase
              .from("wishlists")
              .delete()
              .eq("user_id", userId)
              .eq("artwork_id", artworkId)
          : await supabase
              .from("wishlists")
              .insert({ user_id: userId, artwork_id: artworkId });

        if (result.error) {
          applyWishlist(previousIds);
          showToast(getMessage(result.error, TOAST_ERROR_FALLBACK), "error");
          return;
        }

        showToast(wishlistMessage(), "success");
      })();
    },
    [
      artworks,
      isLocal,
      showToast,
      tradeableCards,
      userId,
      wishlistArtworkIds,
    ],
  );

  const togglePinToWall = useCallback(
    (cardId: string): void => {
      const card = cards.find((candidate) => candidate.id === cardId);

      if (!card) {
        showToast("Only cards in your binder can be pinned to the wall.", "error");
        return;
      }

      let nextSlot: number | null = card.gallerySlot;

      if (card.gallerySlot !== null) {
        nextSlot = null;
      } else {
        const occupied = new Set(
          cards
            .map((candidate) => candidate.gallerySlot)
            .filter((slot): slot is number => slot !== null),
        );

        let freeSlot: number | null = null;
        for (let slot = 0; slot < MAX_WALL_SLOTS; slot += 1) {
          if (!occupied.has(slot)) {
            freeSlot = slot;
            break;
          }
        }

        if (freeSlot === null) {
          showToast(
            `Your wall is full (${MAX_WALL_SLOTS}/${MAX_WALL_SLOTS}). Unpin a work first.`,
            "error",
          );
          return;
        }

        nextSlot = freeSlot;
      }

      const chosenSlot = nextSlot;

      const previousSlot = card.gallerySlot;
      const applyPin = (slot: number | null): void => {
        setCards((current) =>
          current.map((candidate) =>
            candidate.id === cardId
              ? { ...candidate, gallerySlot: slot }
              : candidate,
          ),
        );
      };
      const pinMessage = (): string =>
        chosenSlot === null
          ? `Removed ${card.artwork.title} from your Gallery Wall.`
          : `Pinned ${card.artwork.title} to slot ${formatSlotNumber(chosenSlot + 1)}.`;

      if (isLocal) {
        updateLocalCard(cardId, { gallerySlot: chosenSlot });
        applyPin(chosenSlot);
        showToast(pinMessage(), "success");
        return;
      }

      applyPin(chosenSlot);

      void (async () => {
        const supabase = createClient();
        const { error } = await supabase
          .from("user_cards")
          .update({ gallery_slot: chosenSlot })
          .eq("id", cardId)
          .eq("owner_id", userId);

        if (error) {
          applyPin(previousSlot);
          showToast(getMessage(error, TOAST_ERROR_FALLBACK), "error");
          return;
        }

        showToast(pinMessage(), "success");
      })();
    },
    [cards, isLocal, showToast, userId],
  );

  const recycleCard = useCallback(
    (cardId: string): void => {
      const card = cards.find((candidate) => candidate.id === cardId);

      if (!card) {
        showToast("Only cards in your binder can be recycled.", "error");
        return;
      }

      const recycledCard = getRecycleCandidate(cards, card.artworkId);

      if (!recycledCard) {
        showToast("Only duplicate copies can be recycled.", "error");
        return;
      }

      const recycledCardId = recycledCard.id;

      void (async () => {
        try {
          const result: RecycleCardResponse = isLocal
            ? recycleLocalCard(recycledCardId)
            : await postJson<RecycleCardResponse>(
                `/api/cards/${recycledCardId}/recycle`,
                {},
              );
          setTickets(result.museum_tickets);
          setCards((current) =>
            current.filter((candidate) => candidate.id !== recycledCardId),
          );
          setRecentCards((current) =>
            current.filter((candidate) => candidate.id !== recycledCardId),
          );
          setTradeableCards((current) =>
            current.filter((candidate) => candidate.id !== recycledCardId),
          );
          setWishlistMatches((current) =>
            current.filter((match) => match.card.id !== recycledCardId),
          );
          setTrades((current) =>
            current.filter(
              (view) =>
                view.yourCard.id !== recycledCardId &&
                view.theirCard.id !== recycledCardId,
            ),
          );

          if (activeCardId === recycledCardId) {
            const replacement = getPrimaryOwnedCards(
              cards.filter((candidate) => candidate.id !== recycledCardId),
            ).get(card.artworkId)?.card;
            setActiveCardId(replacement?.id ?? null);
          }

          showToast(
            `Recycled for ${result.payout} Museum Tickets · ${RECYCLE_TICKET_PAYOUTS[recycledCard.finish]} ticket rate.`,
            "success",
          );
        } catch (error) {
          showToast(
            getMessage(error, "Could not recycle this card."),
            "error",
          );
        }
      })();
    },
    [activeCardId, cards, isLocal, showToast],
  );

  const isSwitchingProfile =
    profile !== null && profile.id !== userId && loadError === null;

  if (initialLoading || isSwitchingProfile) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-5">
        <div>
          <p className="eyebrow">Placard</p>
          <h1 className="mt-3 font-serif text-4xl leading-none tracking-[-0.02em] text-ink">
            Opening your binder…
          </h1>
        </div>
      </main>
    );
  }

  if (loadError || !profile || profile.id !== userId) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-5">
        <div className="w-full max-w-md">
          <p className="eyebrow">Connection paused</p>
          <h1 className="mt-3 font-serif text-4xl leading-[1.02] tracking-[-0.02em] text-ink">
            We couldn&apos;t load your collection.
          </h1>
          <p className="mt-4 text-xs leading-relaxed text-muted">
            {loadError ?? "Make sure the database migrations have been applied."}
          </p>
          <Button size="lg" className="mt-6 w-full" onClick={retryLoad}>
            Try again
          </Button>
        </div>
      </main>
    );
  }

  return (
    <GameContext.Provider
      value={{
        userId,
        profile,
        artworks,
        collections,
        cards,
        tickets,
        wishlistArtworkIds,
        wishlistMatches,
        tradeableCards,
        friends,
        trades,
        recentCards,
        activeCard,
        isPackOpen,
        packCards,
        packNewCardIds,
        packSource,
        nextPackAt,
        toast,
        refresh,
        openCard,
        closeCard,
        openPack,
        buyShopPack,
        closePack,
        toggleForTrade,
        toggleWishlist,
        togglePinToWall,
        recycleCard,
        showToast,
      }}
    >
      {children}
    </GameContext.Provider>
  );
}

export function useGame(): GameContextValue {
  const context = useContext(GameContext);

  if (!context) {
    throw new Error("useGame must be used within a GameProvider.");
  }

  return context;
}
