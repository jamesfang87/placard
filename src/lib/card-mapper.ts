import type { Database } from "@/types/database";
import type { Artwork, CardWithArtwork } from "@/types/game";

type ArtworkRow = Database["public"]["Tables"]["artworks"]["Row"];
type UserCardRow = Database["public"]["Tables"]["user_cards"]["Row"];

const MUSEUM_SHORT_NAMES: Record<string, string> = {
  "The Metropolitan Museum of Art": "The Met",
  "Art Institute of Chicago": "The Art Institute",
};

export function getMuseumShortName(museumName: string): string {
  return MUSEUM_SHORT_NAMES[museumName] ?? museumName;
}

export function mapArtworkRowToArtwork(row: ArtworkRow): Artwork {
  return {
    id: row.id,
    externalSourceId: row.external_source_id,
    title: row.title,
    artist: row.artist ?? row.culture ?? "Unknown artist",
    yearCreated: row.year_created ?? 0,
    dateLabel: row.date_label,
    medium: row.medium,
    movement: row.movement ?? row.period ?? row.culture ?? "—",
    museumName: row.museum_name,
    museumShortName: getMuseumShortName(row.museum_name),
    officialImageUrl: row.official_image_url,
    funFact: row.fun_fact,
  };
}

export function mapUserCardRowToCard(
  row: UserCardRow,
  artwork: Artwork,
  ownerHandle: string,
  originalCapturerHandle: string,
): CardWithArtwork {
  return {
    id: row.id,
    artworkId: row.artwork_id,
    ownerId: row.owner_id,
    ownerHandle,
    originalCapturerId: row.original_capturer_id,
    originalCapturerHandle,
    captureType: row.capture_type,
    userPhotoUrl: row.user_photo_url,
    finish: row.finish,
    editionNumber: row.edition_number,
    isVerifiedVisit: row.is_verified_visit,
    capturedAt: row.captured_at,
    isForTrade: row.is_for_trade,
    gallerySlot: row.gallery_slot,
    artwork,
  };
}
