import "server-only";

import { randomInt } from "node:crypto";

import { z } from "zod";

import {
  mapArtworkRowToArtwork,
  mapUserCardRowToCard,
} from "@/lib/card-mapper";
import {
  PACK_COOLDOWN_HOURS,
  PACK_COOLDOWN_MS,
  PACK_SIZE,
  SHOP_PACK_COST,
  SHOP_WISHLIST_WEIGHT,
} from "@/lib/constants";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  loadProfileIdentity,
  mintCardRecord,
  MintedCardSchema,
  type AdminClient,
  type ArtworkRow,
} from "@/server/card-records";
import { ApiError } from "@/server/errors";
import { rollFinish } from "@/server/finish";
import type {
  BuyShopPackResponse,
  OpenPackResponse,
  RecycleCardResponse,
} from "@/types/api";

const PackClaimSchema = z.object({
  allowed: z.boolean(),
  last_pack_opened_at: z.string().nullable().optional(),
  next_available_at: z.string().optional(),
});

const RecycleResultSchema = z.object({
  card_id: z.string().uuid(),
  payout: z.number().int().nonnegative(),
  museum_tickets: z.number().int().nonnegative(),
});

const ShopCollectionSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  description: z.string(),
});

const PurchaseFocusPackSchema = z.object({
  museum_tickets: z.number().int().nonnegative(),
  cards: z.array(MintedCardSchema).length(PACK_SIZE),
});

function toIsoTimestamp(value: string | undefined, fallbackMs: number): string {
  if (value) {
    const parsed = new Date(value);

    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }

  return new Date(Date.now() + fallbackMs).toISOString();
}

function pickRandomArtworks(
  catalog: ArtworkRow[],
  count: number,
): ArtworkRow[] {
  const pool = [...catalog];

  for (let index = 0; index < count; index += 1) {
    const swapIndex = randomInt(index, pool.length);
    const picked = pool[swapIndex];
    const current = pool[index];

    if (picked && current) {
      pool[index] = picked;
      pool[swapIndex] = current;
    }
  }

  return pool.slice(0, count);
}

let cc0CatalogPromise: Promise<ArtworkRow[]> | null = null;

async function loadCc0Catalog(admin: AdminClient): Promise<ArtworkRow[]> {
  if (!cc0CatalogPromise) {
    cc0CatalogPromise = (async () => {
      const { data, error } = await admin
        .from("artworks")
        .select("*")
        .eq("license_code", "CC0");

      if (error) {
        console.error("CC0 catalog lookup failed:", error.message);
        throw new ApiError(
          500,
          "CATALOG_UNAVAILABLE",
          "Could not load the archive catalog.",
        );
      }

      return data ?? [];
    })().catch((error: unknown) => {
      cc0CatalogPromise = null;
      throw error;
    });
  }

  return cc0CatalogPromise;
}

export async function openDailyPack(userId: string): Promise<OpenPackResponse> {
  const admin = createAdminClient();

  const [claimResult, profile, catalog] = await Promise.all([
    admin.rpc("claim_daily_pack", {
      p_user_id: userId,
      p_cooldown_hours: PACK_COOLDOWN_HOURS,
    }),
    loadProfileIdentity(admin, userId),
    loadCc0Catalog(admin),
  ]);
  const { data: claimData, error: claimError } = claimResult;

  if (claimError) {
    if (claimError.message.includes("PROFILE_NOT_FOUND")) {
      throw new ApiError(404, "PROFILE_NOT_FOUND", "Profile not found.");
    }

    console.error("Pack cooldown claim failed:", claimError.message);
    throw new ApiError(
      500,
      "PACK_CLAIM_FAILED",
      "Could not open the Daily Archive.",
    );
  }

  const claim = PackClaimSchema.safeParse(claimData);

  if (!claim.success) {
    console.error("Pack cooldown claim returned an unexpected shape.");
    throw new ApiError(
      500,
      "PACK_CLAIM_FAILED",
      "Could not open the Daily Archive.",
    );
  }

  if (!claim.data.allowed) {
    throw new ApiError(
      429,
      "PACK_COOLDOWN_ACTIVE",
      "Your next Daily Archive pack is not ready yet.",
    );
  }

  if (catalog.length < PACK_SIZE) {
    throw new ApiError(
      503,
      "PACK_UNAVAILABLE",
      "The archive does not have enough public-domain works yet.",
    );
  }

  const picks = pickRandomArtworks(catalog, PACK_SIZE);
  const cards = await Promise.all(
    picks.map((artwork) =>
      mintCardRecord(admin, {
        artwork,
        owner: profile,
        originalCapturer: profile,
        captureType: "archive_draw",
        userPhotoUrl: null,
        finish: rollFinish(),
        isVerifiedVisit: false,
        incrementCaptures: false,
      }),
    ),
  );

  return {
    cards,
    next_available_at: toIsoTimestamp(
      claim.data.next_available_at,
      PACK_COOLDOWN_MS,
    ),
  };
}

export async function recycleDuplicateCard(
  userId: string,
  cardId: string,
): Promise<RecycleCardResponse> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("recycle_user_card", {
    p_user_id: userId,
    p_card_id: cardId,
  });

  if (error) {
    if (error.message.includes("CARD_NOT_FOUND")) {
      throw new ApiError(404, "CARD_NOT_FOUND", "Card not found.");
    }
    if (error.message.includes("CARD_NOT_OWNED")) {
      throw new ApiError(403, "CARD_NOT_OWNED", "You do not own this card.");
    }
    if (error.message.includes("NOT_DUPLICATE")) {
      throw new ApiError(
        409,
        "NOT_DUPLICATE",
        "Only duplicate copies can be recycled.",
      );
    }
    if (error.message.includes("PROFILE_NOT_FOUND")) {
      throw new ApiError(404, "PROFILE_NOT_FOUND", "Profile not found.");
    }

    console.error("Card recycling failed:", error.message);
    throw new ApiError(500, "RECYCLE_FAILED", "Could not recycle this card.");
  }

  const parsed = RecycleResultSchema.safeParse(data);

  if (!parsed.success) {
    console.error("Card recycling returned an unexpected shape.");
    throw new ApiError(500, "RECYCLE_FAILED", "Could not recycle this card.");
  }

  return parsed.data;
}

function pickWeightedArtworks(
  catalog: ArtworkRow[],
  wishlistIds: ReadonlySet<string>,
  count: number,
): ArtworkRow[] {
  const pool = catalog.map((artwork) => ({
    artwork,
    weight: wishlistIds.has(artwork.id) ? SHOP_WISHLIST_WEIGHT : 1,
  }));
  const picked: ArtworkRow[] = [];

  while (picked.length < count && pool.length > 0) {
    const totalWeight = pool.reduce((sum, entry) => sum + entry.weight, 0);
    let roll = randomInt(0, Math.max(1, totalWeight));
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

export async function buyShopPack(
  userId: string,
  collectionId: string,
): Promise<BuyShopPackResponse> {
  const admin = createAdminClient();
  const [collectionResult, linksResult, wishlistResult] = await Promise.all([
    admin
      .from("collections")
      .select("id, name, description")
      .eq("id", collectionId)
      .maybeSingle(),
    admin
      .from("collection_artworks")
      .select("artwork_id")
      .eq("collection_id", collectionId),
    admin.from("wishlists").select("artwork_id").eq("user_id", userId),
  ]);

  if (collectionResult.error) {
    console.error(
      "Shop collection lookup failed:",
      collectionResult.error.message,
    );
    throw new ApiError(
      500,
      "PACK_LOOKUP_FAILED",
      "Could not load that pack.",
    );
  }

  if (!collectionResult.data) {
    throw new ApiError(404, "PACK_NOT_FOUND", "That pack is not available.");
  }

  const collection = ShopCollectionSchema.safeParse(collectionResult.data);

  if (!collection.success) {
    console.error("Shop collection returned an unexpected shape.");
    throw new ApiError(
      500,
      "PACK_LOOKUP_FAILED",
      "Could not load that pack.",
    );
  }

  if (linksResult.error) {
    console.error(
      "Shop collection artwork lookup failed:",
      linksResult.error.message,
    );
    throw new ApiError(
      500,
      "PACK_LOOKUP_FAILED",
      "Could not load that pack.",
    );
  }

  if (wishlistResult.error) {
    console.error("Shop wishlist lookup failed:", wishlistResult.error.message);
    throw new ApiError(
      500,
      "PACK_LOOKUP_FAILED",
      "Could not load that pack.",
    );
  }

  const linkedIds = (linksResult.data ?? []).map((link) => link.artwork_id);

  if (linkedIds.length < PACK_SIZE) {
    throw new ApiError(
      409,
      "PACK_UNAVAILABLE",
      "This pack needs at least three public-domain works.",
    );
  }

  const [artworksResult, profile] = await Promise.all([
    admin
      .from("artworks")
      .select("*")
      .in("id", linkedIds)
      .eq("license_code", "CC0"),
    loadProfileIdentity(admin, userId),
  ]);

  if (artworksResult.error) {
    console.error(
      "Shop pack artwork lookup failed:",
      artworksResult.error.message,
    );
    throw new ApiError(
      500,
      "PACK_LOOKUP_FAILED",
      "Could not load that pack.",
    );
  }

  const catalog = artworksResult.data ?? [];

  if (catalog.length < PACK_SIZE) {
    throw new ApiError(
      409,
      "PACK_UNAVAILABLE",
      "This pack needs at least three public-domain works.",
    );
  }

  const wishlistIds = new Set(
    (wishlistResult.data ?? []).map((row) => row.artwork_id),
  );
  const picks = pickWeightedArtworks(catalog, wishlistIds, PACK_SIZE);

  if (picks.length < PACK_SIZE) {
    throw new ApiError(
      409,
      "PACK_UNAVAILABLE",
      "This pack needs at least three public-domain works.",
    );
  }

  const finishes = picks.map(() => rollFinish());
  const { data, error } = await admin.rpc("purchase_focus_pack", {
    p_user_id: userId,
    p_collection_id: collectionId,
    p_artwork_ids: picks.map((artwork) => artwork.id),
    p_finishes: finishes,
    p_cost: SHOP_PACK_COST,
  });

  if (error) {
    if (error.message.includes("INSUFFICIENT_TICKETS")) {
      throw new ApiError(
        409,
        "INSUFFICIENT_TICKETS",
        "Not enough Museum Tickets. Recycle duplicate cards to earn more.",
      );
    }
    if (error.message.includes("PROFILE_NOT_FOUND")) {
      throw new ApiError(404, "PROFILE_NOT_FOUND", "Profile not found.");
    }
    if (error.message.includes("COLLECTION_NOT_FOUND")) {
      throw new ApiError(404, "PACK_NOT_FOUND", "That pack is not available.");
    }

    console.error("Shop pack purchase failed:", error.message);
    throw new ApiError(
      500,
      "PACK_PURCHASE_FAILED",
      "Could not buy that pack. Try again.",
    );
  }

  const parsed = PurchaseFocusPackSchema.safeParse(data);

  if (!parsed.success) {
    console.error("Shop pack purchase returned an unexpected shape.");
    throw new ApiError(
      500,
      "PACK_PURCHASE_FAILED",
      "Could not buy that pack. Try again.",
    );
  }

  const artworkById = new Map(
    picks.map((artwork) => [artwork.id, artwork]),
  );
  const cards = [];

  for (const row of parsed.data.cards) {
    const artwork = artworkById.get(row.artwork_id);

    if (!artwork) {
      console.error("Shop pack returned a card outside the selected pool.");
      throw new ApiError(
        500,
        "PACK_PURCHASE_FAILED",
        "Could not buy that pack. Try again.",
      );
    }

    cards.push(
      mapUserCardRowToCard(
        row,
        mapArtworkRowToArtwork(artwork),
        profile.username,
        profile.username,
      ),
    );
  }

  return {
    cards,
    museum_tickets: parsed.data.museum_tickets,
    pack: {
      id: collection.data.id,
      name: collection.data.name,
      cost: SHOP_PACK_COST,
    },
  };
}
