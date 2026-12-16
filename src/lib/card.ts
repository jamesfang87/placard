import type { CaptureType, CardWithArtwork } from "@/types/game";
import { formatEditionNumber } from "@/lib/utils";

const CAPTURE_TYPE_LABELS: Record<CaptureType, string> = {
  field_capture: "Field Capture",
  archive_draw: "Archive Draw",
};

export function getCardImageUrl(card: CardWithArtwork): string {
  if (card.captureType === "field_capture" && card.userPhotoUrl) {
    return card.userPhotoUrl;
  }

  return card.artwork.officialImageUrl;
}

export function getCaptureTypeLabel(captureType: CaptureType): string {
  return CAPTURE_TYPE_LABELS[captureType];
}

export function getEditionLabel(card: CardWithArtwork): string {
  const prefix = card.captureType === "field_capture" ? "Capture" : "Archive";
  return `${prefix} ${formatEditionNumber(card.editionNumber)}`;
}
