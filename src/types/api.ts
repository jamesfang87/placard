import type { CardWithArtwork, FinishType } from "@/types/game";

export interface VisionIdentification {
  is_safe: boolean;
  is_artwork: boolean;
  title: string;
  artist: string | null;
  culture: string | null;
  period: string | null;
  region: string | null;
  object_type: string | null;
  year_created: number | null;
  date_label: string | null;
  medium: string | null;
  movement: string | null;
  museum_name: string | null;
  fun_fact: string;
  confidence_score: number;
}

export interface ManualDiscoveryInput {
  title: string;
  artist: string;
  year: number | null;
  medium: string | null;
}

export type CaptureFallbackReason = "low_confidence" | "no_catalog_match";

export type CaptureIdentifyResponse =
  | {
      status: "minted";
      card: CardWithArtwork;
      identification: VisionIdentification | null;
      verified_visit: boolean;
    }
  | {
      status: "needs_manual_entry";
      reason: CaptureFallbackReason;
      identification: VisionIdentification;
    };

export interface OpenPackResponse {
  cards: CardWithArtwork[];
  next_available_at: string;
}

export interface BuyShopPackResponse {
  cards: CardWithArtwork[];
  museum_tickets: number;
  pack: {
    id: string;
    name: string;
    cost: number;
  };
}

export interface RecycleCardResponse {
  card_id: string;
  payout: number;
  museum_tickets: number;
}

export interface CreateTradeResponse {
  trade_id: string;
  status: "pending";
  cards_per_side: number;
}

export interface AcceptTradeResponse {
  trade_id: string;
  status: "accepted";
  cards_swapped: number;
}

export interface DeclineTradeResponse {
  trade_id: string;
  status: "declined" | "cancelled";
}

export interface ReportResponse {
  report_id: string;
}

export interface BlockResponse {
  blocked_user_id: string;
}

export interface LinkAccountResponse {
  username: string;
  linked: true;
}

export interface FriendRequestResponse {
  friendship_id: string;
  status: "pending" | "accepted";
  friend: {
    id: string;
    username: string;
    friendCode: string;
  };
}

export interface ApiErrorBody {
  error: string;
  code: string;
}

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ApiErrorBody; status: number };

export interface MintUserCardResult {
  id: string;
  artwork_id: string;
  owner_id: string;
  original_capturer_id: string;
  capture_type: "field_capture" | "archive_draw";
  user_photo_url: string | null;
  finish: FinishType;
  edition_number: number;
  is_verified_visit: boolean;
  captured_at: string;
  is_for_trade: boolean;
  gallery_slot: number | null;
}
