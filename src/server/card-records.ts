import "server-only";

import { z } from "zod";

import { mapArtworkRowToArtwork, mapUserCardRowToCard } from "@/lib/card-mapper";
import type { createAdminClient } from "@/lib/supabase/admin";
import { ApiError } from "@/server/errors";
import type { Database } from "@/types/database";
import type { CardWithArtwork, FinishType } from "@/types/game";

export type AdminClient = ReturnType<typeof createAdminClient>;
export type ArtworkRow = Database["public"]["Tables"]["artworks"]["Row"];
export type UserCardRow = Database["public"]["Tables"]["user_cards"]["Row"];
export type ProfileIdentity = Pick<
  Database["public"]["Tables"]["profiles"]["Row"],
  "id" | "username"
>;

export const MintedCardSchema = z.object({
  id: z.string().uuid(),
  artwork_id: z.string().uuid(),
  owner_id: z.string().uuid(),
  original_capturer_id: z.string().uuid(),
  capture_type: z.enum(["field_capture", "archive_draw"]),
  user_photo_url: z.string().nullable(),
  finish: z.enum(["standard", "textured", "gilded", "holo", "celestial"]),
  edition_number: z.number().int().positive(),
  is_verified_visit: z.boolean(),
  captured_at: z.string(),
  is_for_trade: z.boolean(),
  gallery_slot: z.number().int().nullable(),
});

export async function loadProfileIdentity(
  admin: AdminClient,
  userId: string,
): Promise<ProfileIdentity> {
  const { data, error } = await admin
    .from("profiles")
    .select("id, username")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    console.error("Profile lookup failed:", error.message);
    throw new ApiError(500, "PROFILE_LOOKUP_FAILED", "Could not load profile.");
  }

  if (!data) {
    throw new ApiError(404, "PROFILE_NOT_FOUND", "Profile not found.");
  }

  return data;
}

export async function loadArtworkRow(
  admin: AdminClient,
  artworkId: string,
): Promise<ArtworkRow> {
  const { data, error } = await admin
    .from("artworks")
    .select("*")
    .eq("id", artworkId)
    .maybeSingle();

  if (error) {
    console.error("Artwork lookup failed:", error.message);
    throw new ApiError(500, "ARTWORK_LOOKUP_FAILED", "Could not load artwork.");
  }

  if (!data) {
    throw new ApiError(404, "ARTWORK_NOT_FOUND", "Artwork not found.");
  }

  return data;
}

interface MintCardParams {
  artwork: ArtworkRow;
  owner: ProfileIdentity;
  originalCapturer: ProfileIdentity;
  captureType: "field_capture" | "archive_draw";
  userPhotoUrl: string | null;
  finish: FinishType;
  isVerifiedVisit: boolean;
  incrementCaptures: boolean;
}

export async function mintCardRecord(
  admin: AdminClient,
  params: MintCardParams,
): Promise<CardWithArtwork> {
  const { data, error } = await admin.rpc("mint_user_card", {
    p_artwork_id: params.artwork.id,
    p_owner_id: params.owner.id,
    p_original_capturer_id: params.originalCapturer.id,
    p_capture_type: params.captureType,
    p_user_photo_url: params.userPhotoUrl,
    p_finish: params.finish,
    p_is_verified_visit: params.isVerifiedVisit,
    p_increment_captures: params.incrementCaptures,
  });

  if (error) {
    console.error("Card mint RPC failed:", error.message);
    throw new ApiError(500, "MINT_FAILED", "Could not mint the card.");
  }

  const parsed = MintedCardSchema.safeParse(data);

  if (!parsed.success) {
    console.error("Card mint RPC returned an unexpected shape.");
    throw new ApiError(500, "MINT_FAILED", "Could not mint the card.");
  }

  const row: UserCardRow = parsed.data;
  const artwork = mapArtworkRowToArtwork(params.artwork);

  return mapUserCardRowToCard(
    row,
    artwork,
    params.owner.username,
    params.originalCapturer.username,
  );
}
