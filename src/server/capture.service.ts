import "server-only";

import { randomUUID } from "node:crypto";

import {
  CAPTURE_BUCKET,
  CAPTURE_CONFIDENCE_THRESHOLD,
  CATALOG_MATCH_THRESHOLD,
} from "@/lib/constants";
import { isWithinVerificationRadius, type Coordinates } from "@/lib/geo";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  loadArtworkRow,
  loadProfileIdentity,
  mintCardRecord,
  type AdminClient,
  type ArtworkRow,
  type ProfileIdentity,
} from "@/server/card-records";
import { ApiError } from "@/server/errors";
import { rollFinish } from "@/server/finish";
import { enforceCaptureRateLimit } from "@/server/rate-limit";
import { identifyArtworkWithVision } from "@/server/vision";
import type {
  CaptureFallbackReason,
  CaptureIdentifyResponse,
  VisionIdentification,
} from "@/types/api";

const LOCAL_DISCOVERY_MUSEUM = "Local Discovery";
const LOCAL_DISCOVERY_TYPE = "Local Discovery";
const FALLBACK_MEDIUM = "Medium not recorded";
const FALLBACK_DATE = "Date unknown";
const MAX_CATALOG_MATCHES = 3;

export interface CaptureImagePayload {
  bytes: Uint8Array;
  mimeType: "image/jpeg" | "image/webp";
}

export interface CaptureManualDetails {
  title: string;
  artist: string;
  year: number | null;
  medium: string | null;
}

export type CaptureServiceInput =
  | {
      mode: "identify";
      userId: string;
      image: CaptureImagePayload;
      coordinates: Coordinates | null;
    }
  | {
      mode: "local_discovery";
      userId: string;
      image: CaptureImagePayload;
      coordinates: Coordinates | null;
      manual: CaptureManualDetails;
    };

function extensionForMimeType(mimeType: CaptureImagePayload["mimeType"]): string {
  return mimeType === "image/webp" ? "webp" : "jpg";
}

async function uploadCapturePhoto(
  admin: AdminClient,
  userId: string,
  image: CaptureImagePayload,
): Promise<{ publicUrl: string; objectPath: string }> {
  const objectPath = `${userId}/${randomUUID()}.${extensionForMimeType(image.mimeType)}`;
  const { error } = await admin.storage
    .from(CAPTURE_BUCKET)
    .upload(objectPath, Buffer.from(image.bytes), {
      contentType: image.mimeType,
      upsert: false,
    });

  if (error) {
    console.error("Capture photo upload failed:", error.message);
    throw new ApiError(
      502,
      "PHOTO_UPLOAD_FAILED",
      "Could not store the capture photo. Please try again.",
    );
  }

  const { data } = admin.storage.from(CAPTURE_BUCKET).getPublicUrl(objectPath);

  if (!data.publicUrl) {
    await removeOrphanedPhoto(admin, objectPath);
    throw new ApiError(
      502,
      "PHOTO_UPLOAD_FAILED",
      "Could not store the capture photo. Please try again.",
    );
  }

  return { publicUrl: data.publicUrl, objectPath };
}

async function removeOrphanedPhoto(
  admin: AdminClient,
  objectPath: string,
): Promise<void> {
  const { error } = await admin.storage.from(CAPTURE_BUCKET).remove([objectPath]);

  if (error) {
    console.error("Could not remove orphaned capture photo:", error.message);
  }
}

function needsManualEntry(
  reason: CaptureFallbackReason,
  identification: VisionIdentification,
): CaptureIdentifyResponse {
  return { status: "needs_manual_entry", reason, identification };
}

async function mintMatchedArtwork(
  admin: AdminClient,
  profile: ProfileIdentity,
  artwork: ArtworkRow,
  image: CaptureImagePayload,
  coordinates: Coordinates | null,
  identification: VisionIdentification,
): Promise<CaptureIdentifyResponse> {
  // Coordinates are compared in memory and never persisted or logged.
  const isVerifiedVisit =
    coordinates !== null &&
    artwork.museum_lat !== null &&
    artwork.museum_lng !== null &&
    isWithinVerificationRadius(coordinates, {
      lat: artwork.museum_lat,
      lng: artwork.museum_lng,
    });

  const uploaded = await uploadCapturePhoto(admin, profile.id, image);

  try {
    const card = await mintCardRecord(admin, {
      artwork,
      owner: profile,
      originalCapturer: profile,
      captureType: "field_capture",
      userPhotoUrl: uploaded.publicUrl,
      finish: rollFinish(),
      isVerifiedVisit,
      incrementCaptures: true,
    });

    return {
      status: "minted",
      card,
      identification,
      verified_visit: isVerifiedVisit,
    };
  } catch (error) {
    await removeOrphanedPhoto(admin, uploaded.objectPath);
    throw error;
  }
}

async function mintLocalDiscovery(
  admin: AdminClient,
  profile: ProfileIdentity,
  image: CaptureImagePayload,
  manual: CaptureManualDetails,
): Promise<CaptureIdentifyResponse> {
  const uploaded = await uploadCapturePhoto(admin, profile.id, image);
  const title = manual.title.trim();
  const artist = manual.artist.trim();
  const dateLabel = manual.year !== null ? String(manual.year) : FALLBACK_DATE;

  const { data: artwork, error: artworkError } = await admin
    .from("artworks")
    .insert({
      external_source_id: `local:${randomUUID()}`,
      title,
      artist,
      object_type: LOCAL_DISCOVERY_TYPE,
      year_created: manual.year,
      date_label: dateLabel,
      medium: manual.medium ?? FALLBACK_MEDIUM,
      museum_name: LOCAL_DISCOVERY_MUSEUM,
      official_image_url: uploaded.publicUrl,
      fun_fact: `${title} was recorded as a Local Discovery by @${profile.username}. No museum record was confirmed, so the collector supplied the title and artist.`,
      license_code: "LOCAL",
    })
    .select("*")
    .single();

  if (artworkError || !artwork) {
    await removeOrphanedPhoto(admin, uploaded.objectPath);
    console.error(
      "Local Discovery artwork insert failed:",
      artworkError?.message ?? "no row returned",
    );
    throw new ApiError(
      500,
      "LOCAL_ARTWORK_FAILED",
      "Could not save this Local Discovery.",
    );
  }

  try {
    const card = await mintCardRecord(admin, {
      artwork,
      owner: profile,
      originalCapturer: profile,
      captureType: "field_capture",
      userPhotoUrl: uploaded.publicUrl,
      finish: rollFinish(),
      isVerifiedVisit: false,
      incrementCaptures: true,
    });

    return {
      status: "minted",
      card,
      identification: null,
      verified_visit: false,
    };
  } catch (error) {
    await removeOrphanedPhoto(admin, uploaded.objectPath);
    const { error: cleanupError } = await admin
      .from("artworks")
      .delete()
      .eq("id", artwork.id);

    if (cleanupError) {
      console.error(
        "Could not remove orphaned Local Discovery artwork:",
        cleanupError.message,
      );
    }

    throw error;
  }
}

async function identifyAndMintCapture(
  admin: AdminClient,
  profile: ProfileIdentity,
  image: CaptureImagePayload,
  coordinates: Coordinates | null,
): Promise<CaptureIdentifyResponse> {
  const identification = await identifyArtworkWithVision(image);

  if (!identification.is_safe) {
    throw new ApiError(
      422,
      "UNSAFE_IMAGE",
      "This image cannot be minted because it did not pass the safety check.",
    );
  }

  if (!identification.is_artwork) {
    throw new ApiError(
      422,
      "NOT_ARTWORK",
      "We could not find an artwork in this photo. Frame a single work and try again.",
    );
  }

  if (identification.confidence_score < CAPTURE_CONFIDENCE_THRESHOLD) {
    return needsManualEntry("low_confidence", identification);
  }

  const { data: matches, error: matchError } = await admin.rpc(
    "match_artworks",
    {
      p_title: identification.title,
      p_artist: identification.artist ?? identification.culture ?? "",
      p_limit: MAX_CATALOG_MATCHES,
    },
  );

  if (matchError) {
    console.error("Artwork matching failed:", matchError.message);
    throw new ApiError(
      500,
      "ARTWORK_MATCH_FAILED",
      "Could not check the artwork catalog.",
    );
  }

  const bestMatch = matches?.[0];

  if (!bestMatch || bestMatch.combined_score < CATALOG_MATCH_THRESHOLD) {
    return needsManualEntry("no_catalog_match", identification);
  }

  const artwork = await loadArtworkRow(admin, bestMatch.artwork_id);

  return mintMatchedArtwork(
    admin,
    profile,
    artwork,
    image,
    coordinates,
    identification,
  );
}

/**
 * Single server entry point for POST /api/capture/identify.
 * Coordinates are accepted only for in-memory verification and are discarded.
 */
export async function processCaptureRequest(
  input: CaptureServiceInput,
): Promise<CaptureIdentifyResponse> {
  const admin = createAdminClient();
  await enforceCaptureRateLimit(input.userId);
  const profile = await loadProfileIdentity(admin, input.userId);

  if (input.mode === "local_discovery") {
    return mintLocalDiscovery(admin, profile, input.image, input.manual);
  }

  return identifyAndMintCapture(
    admin,
    profile,
    input.image,
    input.coordinates,
  );
}
