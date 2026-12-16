export type FinishType = "standard" | "textured" | "gilded" | "holo";

export type CaptureType = "field_capture" | "archive_draw";

export type CollectionCategory = "museum" | "movement" | "culture" | "theme";

export type BinderTab = "all" | CollectionCategory;

export type CosmeticType = "frame" | "wallpaper";

export type ToastTone = "default" | "success" | "error";

export type TradeDirection = "incoming" | "outgoing";

export type ActivityKind = "capture" | "pack" | "trade";

export interface FinishMeta {
  label: string;
  rarityLabel: string;
  blurb: string;
  weight: number;
}

export interface Artwork {
  id: string;
  externalSourceId: string;
  title: string;
  artist: string;
  yearCreated: number;
  dateLabel: string;
  medium: string;
  movement: string;
  museumName: string;
  museumShortName: string;
  officialImageUrl: string;
  funFact: string;
  imagePosition?: string;
}

export interface UserCard {
  id: string;
  artworkId: string;
  ownerId: string;
  ownerHandle: string;
  originalCapturerId: string;
  originalCapturerHandle: string;
  captureType: CaptureType;
  userPhotoUrl: string | null;
  finish: FinishType;
  editionNumber: number;
  isVerifiedVisit: boolean;
  capturedAt: string;
  isForTrade: boolean;
  gallerySlot: number | null;
}

export type CardWithArtwork = UserCard & { artwork: Artwork };

export interface Cosmetic {
  id: string;
  name: string;
  type: CosmeticType;
  description: string;
  defaultUnlocked: boolean;
}

export interface Collection {
  id: string;
  name: string;
  category: CollectionCategory;
  description: string;
  artworkIds: string[];
  rewardCosmeticId: string;
}

export interface Profile {
  id: string;
  displayName: string;
  username: string;
  friendCode: string;
  museumTickets: number;
  activeWallpaperId: string | null;
  joinedAt: string;
}

export interface Friend {
  id: string;
  displayName: string;
  username: string;
  friendCode: string;
  activityLabel: string;
}

export interface TradeRequest {
  id: string;
  direction: TradeDirection;
  friendId: string;
  theirCardId: string;
  yourCardId: string;
  createdAtLabel: string;
}

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  actorName: string;
  actorHandle: string;
  summary: string;
  detail: string;
  timeLabel: string;
  cardId: string;
  artworkId: string;
}

export interface ThemedPackDefinition {
  id: string;
  name: string;
  eyebrow: string;
  tagline: string;
  ticketCost: number;
  coverArtworkId: string;
  artworkIds: string[];
}

export interface CollectionProgressSummary {
  ownedCount: number;
  totalCount: number;
  percent: number;
  isComplete: boolean;
}

export interface OwnedCardEntry {
  card: CardWithArtwork;
  count: number;
}

export interface ToastMessage {
  id: number;
  message: string;
  tone: ToastTone;
}

export interface WishlistMatch {
  card: CardWithArtwork;
  ownerName: string;
  ownerHandle: string;
}

export interface TradeView {
  trade: TradeRequest;
  friend: Friend;
  theirCard: CardWithArtwork;
  yourCard: CardWithArtwork;
}

export interface CountdownParts {
  hours: string;
  minutes: string;
  seconds: string;
  totalSeconds: number;
}
