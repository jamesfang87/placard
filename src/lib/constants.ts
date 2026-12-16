import type {
  FinishMeta,
  FinishType,
  ThemedPackDefinition,
} from "@/types/game";

export const APP_NAME = "Placard";
export const APP_TAGLINE = "The museum, collected.";
export const APP_DESCRIPTION =
  "A mobile-first trading card game for art museums. Photograph works in the room, open daily archive packs, and trade with friends.";

export const THEME_COLORS = {
  light: "#F6F5F2",
  dark: "#0E0F10",
} as const;

export const STORAGE_KEYS = {
  theme: "placard.theme",
  etiquette: "placard.etiquette-acknowledged",
} as const;

export const FINISH_WEIGHTS: Record<FinishType, number> = {
  standard: 0.7,
  textured: 0.2,
  gilded: 0.08,
  holo: 0.02,
};

export const FINISH_ORDER: FinishType[] = [
  "standard",
  "textured",
  "gilded",
  "holo",
];

export const FINISH_META: Record<FinishType, FinishMeta> = {
  standard: {
    label: "Standard",
    rarityLabel: "Common",
    blurb: "Matte gallery stock with a hairline keyline.",
    weight: FINISH_WEIGHTS.standard,
  },
  textured: {
    label: "Textured Canvas",
    rarityLabel: "Uncommon",
    blurb: "Woven linen grain around a recessed print well.",
    weight: FINISH_WEIGHTS.textured,
  },
  gilded: {
    label: "Gilded Gold",
    rarityLabel: "Rare",
    blurb: "A brushed gold-leaf rim around a deep green mat.",
    weight: FINISH_WEIGHTS.gilded,
  },
  holo: {
    label: "Holographic Foil",
    rarityLabel: "Legendary",
    blurb: "Iridescent foil that shifts as the card turns.",
    weight: FINISH_WEIGHTS.holo,
  },
};

export const PACK_SIZE = 3;
export const PACK_COOLDOWN_HOURS = 24;
export const MS_PER_SECOND = 1000;
export const MS_PER_MINUTE = 60 * MS_PER_SECOND;
export const MS_PER_HOUR = 60 * MS_PER_MINUTE;
export const PACK_COOLDOWN_MS = PACK_COOLDOWN_HOURS * MS_PER_HOUR;
export const PACK_OPEN_ANIMATION_MS = 1200;

export const MAX_DAILY_CAPTURES = 15;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const COMPRESSED_IMAGE_MAX_BYTES = 500 * 1024;
export const VERIFIED_RADIUS_METERS = 200;
export const CAPTURE_CONFIDENCE_THRESHOLD = 0.7;
export const ALLOWED_IMAGE_MIME_TYPES = ["image/jpeg", "image/webp"] as const;
export const CAPTURE_BUCKET = "capture-photos";
export const CAPTURE_MAX_DIMENSION = 1600;
export const CAPTURE_INITIAL_QUALITY = 0.86;
export const CAPTURE_MIN_QUALITY = 0.4;
export const CAPTURE_QUALITY_STEP = 0.08;
export const CAPTURE_SCALE_FACTOR = 0.85;
export const CAPTURE_MIN_DIMENSION = 320;
export const CAPTURE_MAX_PASSES = 5;
export const MIN_CROP_FRACTION = 0.08;
export const CATALOG_MATCH_THRESHOLD = 0.42;
export const GEMINI_MODEL = "gemini-2.5-flash";
export const GEMINI_API_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";
export const VISION_TIMEOUT_MS = 30_000;
export const VISION_DESCRIPTION_MAX_LENGTH = 300;
export const VISION_FUN_FACT_MAX_LENGTH = 1000;
export const VISION_CONFIDENCE_MIN = 0;
export const VISION_CONFIDENCE_MAX = 1;

export const MIN_TRADE_ITEMS = 1;
export const MAX_TRADE_ITEMS = 3;

export const REPORT_REASONS = [
  { value: "safety", label: "Unsafe or inappropriate content" },
  { value: "copyright", label: "Copyright or attribution concern" },
  { value: "harassment", label: "Harassment or abuse" },
  { value: "spam", label: "Spam or misleading card" },
  { value: "other", label: "Something else" },
] as const;

export const RECYCLE_TICKET_PAYOUTS: Record<FinishType, number> = {
  standard: 2,
  textured: 3,
  gilded: 6,
  holo: 12,
};

export const MIN_WALL_SLOTS = 3;
export const MAX_WALL_SLOTS = 6;
export const SLOT_LABEL_PADDING = 2;
export const EDITION_NUMBER_PADDING = 4;

export const CARD_SWIPE_DISTANCE_PX = 56;
export const CARD_SWIPE_VELOCITY = 500;
export const TOAST_DURATION_MS = 3600;

export const CONTACT_EMAIL =
  process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "takedown@placard.example";
export const REPO_URL =
  process.env.NEXT_PUBLIC_REPO_URL ?? "https://github.com/placard-game/placard";
export const ISSUES_URL = `${REPO_URL}/issues`;

export const THEMED_PACK_PRICES = {
  impressionistLight: 6,
  nightfall: 8,
  mythAndMortals: 10,
} as const;

export const THEMED_PACKS: ThemedPackDefinition[] = [
  {
    id: "impressionist-light",
    name: "Impressionist Light",
    eyebrow: "Themed pack",
    tagline: "River air, soft weather, and a Sunday on the water.",
    ticketCost: THEMED_PACK_PRICES.impressionistLight,
    coverArtworkId: "by-the-seashore",
    artworkIds: [
      "boating",
      "by-the-seashore",
      "two-young-girls-at-the-piano",
      "woman-seated-beside-a-vase-of-flowers",
    ],
  },
  {
    id: "nightfall",
    name: "Nightfall",
    eyebrow: "Themed pack",
    tagline: "Moonlit rooms, sleeping castles, and a poet's tomb.",
    ticketCost: THEMED_PACK_PRICES.nightfall,
    coverArtworkId: "moonlight-strandgade-30",
    artworkIds: [
      "moonlight-strandgade-30",
      "schloss-milkel-in-moonlight",
      "virgils-tomb-by-moonlight",
    ],
  },
  {
    id: "myth-and-mortals",
    name: "Myth & Mortals",
    eyebrow: "Themed pack",
    tagline: "Golden apples, quarrelling goddesses, and burning ships.",
    ticketCost: THEMED_PACK_PRICES.mythAndMortals,
    coverArtworkId: "the-judgment-of-paris",
    artworkIds: [
      "the-trojan-women",
      "the-judgment-of-paris",
      "the-toilette-of-venus",
    ],
  },
];
