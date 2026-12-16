import { mapUserCardRowToCard } from "@/lib/card-mapper";
import {
  FINISH_ORDER,
  FINISH_WEIGHTS,
  PACK_COOLDOWN_MS,
  PACK_SIZE,
  RECYCLE_TICKET_PAYOUTS,
  SHOP_PACK_COST,
  SHOP_WISHLIST_WEIGHT,
} from "@/lib/constants";
import {
  getLocalArtwork,
  localCatalogArtworks,
  localCatalogCollections,
} from "@/lib/local-catalog";
import type { BuyShopPackResponse } from "@/types/api";
import type { Database } from "@/types/database";
import type {
  Artwork,
  CardWithArtwork,
  Collection,
  FinishType,
  Profile,
} from "@/types/game";

const LOCAL_GUEST_STORAGE_KEY = "placard.guest.v1";
const LOCAL_GUEST_ID = "11111111-1111-4111-8111-111111111111";
const LOCAL_GUEST_HANDLE = "collector_local";
const LOCAL_GUEST_FRIEND_CODE = "LOCA-L001";
const LOCAL_STORAGE_VERSION = 1;

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

interface LocalGuestProfile {
  id: string;
  username: string;
  friendCode: string;
  museumTickets: number;
  lastPackOpenedAt: string | null;
  activeWallpaperId: string | null;
  joinedAt: string;
  onboardedAt: string | null;
}

interface LocalGuestCard {
  id: string;
  artworkId: string;
  ownerId: string;
  originalCapturerId: string;
  captureType: "field_capture" | "archive_draw";
  userPhotoUrl: string | null;
  finish: FinishType;
  editionNumber: number;
  isVerifiedVisit: boolean;
  capturedAt: string;
  isForTrade: boolean;
  gallerySlot: number | null;
}

export interface LocalGuestState {
  version: number;
  profile: LocalGuestProfile;
  cards: LocalGuestCard[];
  wishlistArtworkIds: string[];
}

function createEmptyLocalGuest(): LocalGuestState {
  return {
    version: LOCAL_STORAGE_VERSION,
    profile: {
      id: LOCAL_GUEST_ID,
      username: LOCAL_GUEST_HANDLE,
      friendCode: LOCAL_GUEST_FRIEND_CODE,
      museumTickets: 0,
      lastPackOpenedAt: null,
      activeWallpaperId: null,
      joinedAt: new Date().toISOString(),
      onboardedAt: null,
    },
    cards: [],
    wishlistArtworkIds: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isLocalGuestState(value: unknown): value is LocalGuestState {
  if (!isRecord(value) || !isRecord(value.profile)) {
    return false;
  }

  const { profile } = value;

  return (
    value.version === LOCAL_STORAGE_VERSION &&
    typeof profile.id === "string" &&
    typeof profile.username === "string" &&
    typeof profile.friendCode === "string" &&
    typeof profile.museumTickets === "number" &&
    typeof profile.joinedAt === "string" &&
    Array.isArray(value.cards) &&
    Array.isArray(value.wishlistArtworkIds)
  );
}

export function readLocalGuest(): LocalGuestState {
  try {
    const raw = window.localStorage.getItem(LOCAL_GUEST_STORAGE_KEY);

    if (!raw) {
      const fresh = createEmptyLocalGuest();
      writeLocalGuest(fresh);
      return fresh;
    }

    const parsed: unknown = JSON.parse(raw);

    if (isLocalGuestState(parsed)) {
      return parsed;
    }
  } catch (error) {
    console.warn("Could not read the local guest pass; starting fresh.", error);
  }

  const fresh = createEmptyLocalGuest();
  writeLocalGuest(fresh);
  return fresh;
}

export function writeLocalGuest(state: LocalGuestState): void {
  try {
    window.localStorage.setItem(LOCAL_GUEST_STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn("Could not save the local guest pass.", error);
  }
}

function updateLocalGuest(
  updater: (state: LocalGuestState) => LocalGuestState,
): LocalGuestState {
  const next = updater(readLocalGuest());
  writeLocalGuest(next);
  return next;
}

export function localProfileToRow(profile: LocalGuestProfile): ProfileRow {
  return {
    id: profile.id,
    username: profile.username,
    friend_code: profile.friendCode,
    museum_tickets: profile.museumTickets,
    last_pack_opened_at: profile.lastPackOpenedAt,
    active_wallpaper_id: profile.activeWallpaperId,
    unlocked_cosmetics: [],
    created_at: profile.joinedAt,
    updated_at: profile.joinedAt,
    onboarded_at: profile.onboardedAt,
  };
}

export function localRowToAppProfile(row: ProfileRow): Profile {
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

export function completeLocalOnboarding(username: string): ProfileRow {
  const next = updateLocalGuest((state) => ({
    ...state,
    profile: {
      ...state.profile,
      username,
      onboardedAt: state.profile.onboardedAt ?? new Date().toISOString(),
    },
  }));
  return localProfileToRow(next.profile);
}

function cardToAppCard(
  state: LocalGuestState,
  card: LocalGuestCard,
): CardWithArtwork | null {
  const artwork: Artwork | null = getLocalArtwork(card.artworkId);

  if (!artwork) {
    return null;
  }

  return mapUserCardRowToCard(
    {
      id: card.id,
      artwork_id: card.artworkId,
      owner_id: card.ownerId,
      original_capturer_id: card.originalCapturerId,
      capture_type: card.captureType,
      user_photo_url: card.userPhotoUrl,
      finish: card.finish,
      edition_number: card.editionNumber,
      is_verified_visit: card.isVerifiedVisit,
      captured_at: card.capturedAt,
      is_for_trade: card.isForTrade,
      gallery_slot: card.gallerySlot,
    },
    artwork,
    state.profile.username,
    state.profile.username,
  );
}

export function getLocalCards(
  state: LocalGuestState = readLocalGuest(),
): CardWithArtwork[] {
  return state.cards
    .map((card) => cardToAppCard(state, card))
    .filter((card): card is CardWithArtwork => card !== null)
    .sort((a, b) => Date.parse(b.capturedAt) - Date.parse(a.capturedAt));
}

export function getLocalCollections(): Collection[] {
  return localCatalogCollections;
}

function rollLocalFinish(randomValue = Math.random()): FinishType {
  let cumulative = 0;

  for (const finish of FINISH_ORDER) {
    cumulative += FINISH_WEIGHTS[finish];

    if (randomValue < cumulative) {
      return finish;
    }
  }

  return FINISH_ORDER[FINISH_ORDER.length - 1] ?? "standard";
}

export function updateLocalCard(
  cardId: string,
  patch: Partial<Pick<LocalGuestCard, "isForTrade" | "gallerySlot">>,
): boolean {
  let found = false;
  updateLocalGuest((state) => ({
    ...state,
    cards: state.cards.map((card) => {
      if (card.id !== cardId) {
        return card;
      }
      found = true;
      return { ...card, ...patch };
    }),
  }));
  return found;
}

export function toggleLocalWishlist(artworkId: string): boolean {
  let nowWishlisted = false;
  updateLocalGuest((state) => {
    const isWishlisted = state.wishlistArtworkIds.includes(artworkId);
    nowWishlisted = !isWishlisted;
    return {
      ...state,
      wishlistArtworkIds: isWishlisted
        ? state.wishlistArtworkIds.filter((id) => id !== artworkId)
        : [...state.wishlistArtworkIds, artworkId],
    };
  });
  return nowWishlisted;
}

export function openLocalPack(): {
  cards: CardWithArtwork[];
  next_available_at: string;
} {
  const nowMs = Date.now();
  const state = readLocalGuest();

  if (
    state.profile.lastPackOpenedAt &&
    Date.parse(state.profile.lastPackOpenedAt) + PACK_COOLDOWN_MS > nowMs
  ) {
    throw new Error("Your next Daily Archive pack is not ready yet.");
  }

  const pool = [...localCatalogArtworks];
  const picked: Artwork[] = [];

  while (picked.length < PACK_SIZE && pool.length > 0) {
    const index = Math.floor(Math.random() * pool.length);
    const [artwork] = pool.splice(index, 1);
    if (artwork) {
      picked.push(artwork);
    }
  }

  const capturedAt = new Date(nowMs).toISOString();
  const newCards: LocalGuestCard[] = picked.map((artwork) => {
    const existing = state.cards.filter(
      (card) =>
        card.artworkId === artwork.id && card.captureType === "archive_draw",
    ).length;

    return {
      id: crypto.randomUUID(),
      artworkId: artwork.id,
      ownerId: state.profile.id,
      originalCapturerId: state.profile.id,
      captureType: "archive_draw",
      userPhotoUrl: null,
      finish: rollLocalFinish(),
      editionNumber: existing + 1,
      isVerifiedVisit: false,
      capturedAt,
      isForTrade: false,
      gallerySlot: null,
    };
  });

  const nextState: LocalGuestState = {
    ...state,
    profile: { ...state.profile, lastPackOpenedAt: capturedAt },
    cards: [...newCards, ...state.cards],
  };
  writeLocalGuest(nextState);
  const nextAvailableAt = new Date(nowMs + PACK_COOLDOWN_MS).toISOString();

  return {
    cards: newCards
      .map((card) => cardToAppCard(nextState, card))
      .filter((card): card is CardWithArtwork => card !== null),
    next_available_at: nextAvailableAt,
  };
}

export function recycleLocalCard(cardId: string): {
  card_id: string;
  payout: number;
  museum_tickets: number;
} {
  const state = readLocalGuest();
  const card = state.cards.find((candidate) => candidate.id === cardId);

  if (!card) {
    throw new Error("Card not found.");
  }

  const copies = state.cards.filter(
    (candidate) => candidate.artworkId === card.artworkId,
  ).length;

  if (copies < 2) {
    throw new Error("Only duplicate copies can be recycled.");
  }

  const payout = RECYCLE_TICKET_PAYOUTS[card.finish];
  const nextTickets = state.profile.museumTickets + payout;
  writeLocalGuest({
    ...state,
    profile: { ...state.profile, museumTickets: nextTickets },
    cards: state.cards.filter((candidate) => candidate.id !== cardId),
  });

  return { card_id: cardId, payout, museum_tickets: nextTickets };
}

function pickWeightedLocalArtworks(
  catalog: Artwork[],
  wishlistIds: ReadonlySet<string>,
  count: number,
): Artwork[] {
  const pool = catalog.map((artwork) => ({
    artwork,
    weight: wishlistIds.has(artwork.id) ? SHOP_WISHLIST_WEIGHT : 1,
  }));
  const picked: Artwork[] = [];

  while (picked.length < count && pool.length > 0) {
    const totalWeight = pool.reduce((sum, entry) => sum + entry.weight, 0);
    let roll = Math.random() * totalWeight;
    let chosenIndex = pool.length - 1;

    for (let index = 0; index < pool.length; index += 1) {
      const entry = pool[index];

      if (!entry) {
        continue;
      }

      if (roll < entry.weight) {
        chosenIndex = index;
        break;
      }

      roll -= entry.weight;
    }

    const [chosen] = pool.splice(chosenIndex, 1);

    if (chosen) {
      picked.push(chosen.artwork);
    }
  }

  return picked;
}

export function buyLocalShopPack(collectionId: string): BuyShopPackResponse {
  const state = readLocalGuest();
  const collection = localCatalogCollections.find(
    (candidate) => candidate.id === collectionId,
  );

  if (!collection) {
    throw new Error("That pack is not available.");
  }

  const pool = collection.artworkIds
    .map((artworkId) => getLocalArtwork(artworkId))
    .filter((artwork): artwork is Artwork => artwork !== null);

  if (pool.length < PACK_SIZE) {
    throw new Error("This pack needs at least three works.");
  }

  if (state.profile.museumTickets < SHOP_PACK_COST) {
    throw new Error(
      "Not enough Museum Tickets. Recycle duplicate cards to earn more.",
    );
  }

  const picks = pickWeightedLocalArtworks(
    pool,
    new Set(state.wishlistArtworkIds),
    PACK_SIZE,
  );
  const capturedAt = new Date().toISOString();
  const newCards: LocalGuestCard[] = picks.map((artwork) => {
    const existing = state.cards.filter(
      (card) =>
        card.artworkId === artwork.id && card.captureType === "archive_draw",
    ).length;

    return {
      id: crypto.randomUUID(),
      artworkId: artwork.id,
      ownerId: state.profile.id,
      originalCapturerId: state.profile.id,
      captureType: "archive_draw",
      userPhotoUrl: null,
      finish: rollLocalFinish(),
      editionNumber: existing + 1,
      isVerifiedVisit: false,
      capturedAt,
      isForTrade: false,
      gallerySlot: null,
    };
  });
  const nextTickets = state.profile.museumTickets - SHOP_PACK_COST;
  const nextState: LocalGuestState = {
    ...state,
    profile: { ...state.profile, museumTickets: nextTickets },
    cards: [...newCards, ...state.cards],
  };
  writeLocalGuest(nextState);

  return {
    cards: newCards
      .map((card) => cardToAppCard(nextState, card))
      .filter((card): card is CardWithArtwork => card !== null),
    museum_tickets: nextTickets,
    pack: {
      id: collection.id,
      name: collection.name,
      cost: SHOP_PACK_COST,
    },
  };
}
