import { createClient } from "@supabase/supabase-js";
import { config as loadEnv } from "dotenv";
import { z } from "zod";

import type { Database } from "../src/types/database";

loadEnv({ path: ".env.local", quiet: true });
loadEnv({ quiet: true });

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

const MET_SEARCH_URL =
  "https://collectionapi.metmuseum.org/public/collection/v1.1/search";
const MET_OBJECTS_URL =
  "https://collectionapi.metmuseum.org/public/collection/v1/objects";
const MET_MUSEUM_NAME = "The Metropolitan Museum of Art";
const MET_FIFTH_AVENUE_LAT = 40.779437;
const MET_FIFTH_AVENUE_LNG = -73.963244;

const MIN_SEED_WORKS = 30;
const MAX_SEED_WORKS = 120;
const REQUEST_DELAY_MS = 300;
const MAX_RETRIES = 3;
const RETRY_BASE_DELAY_MS = 1200;
const MIN_YEAR_CREATED = -5000;
const MAX_YEAR_CREATED = 2100;
const CANDIDATE_MULTIPLIER = 6;
const MAX_SEARCH_RESULTS = 100;
const REQUEST_HEADERS = {
  Accept: "application/json",
  "User-Agent": "PlacardMuseumSeed/0.1 (open-source museum card game)",
};

type CollectionCategory =
  Database["public"]["Tables"]["collections"]["Row"]["category"];
type ArtworkInsert = Database["public"]["Tables"]["artworks"]["Insert"];

interface SeedCollectionPlan {
  slug: string;
  name: string;
  category: CollectionCategory;
  description: string;
  rewardCosmeticId: string | null;
}

interface DepartmentPlan {
  departmentId: number;
  departmentLabel: string;
  quota: number;
  collectionSlug: string;
  query?: string;
}

interface CuratedWorkPlan {
  objectId: number;
  collectionSlug: string;
}

interface SeedArtwork {
  row: ArtworkInsert;
  collectionSlug: string;
}

const SEED_COLLECTIONS: SeedCollectionPlan[] = [
  {
    slug: "asian-art",
    name: "Asian Art",
    category: "culture",
    description:
      "Works from East, South, and Southeast Asia and the Himalayan world.",
    rewardCosmeticId: "wallpaper-ink-mist",
  },
  {
    slug: "africa-oceania-americas",
    name: "Arts of Africa, Oceania & the Americas",
    category: "culture",
    description:
      "Sculpture, regalia, and objects from across Africa, Oceania, and Indigenous Americas.",
    rewardCosmeticId: "wallpaper-indigo-ochre",
  },
  {
    slug: "islamic-world",
    name: "Islamic World",
    category: "culture",
    description:
      "Manuscripts, ceramics, metalwork, and textiles from the Islamic world.",
    rewardCosmeticId: "frame-geometric-light",
  },
  {
    slug: "ancient-mediterranean",
    name: "Ancient Mediterranean & Near East",
    category: "culture",
    description: "Egypt, Greece, Rome, and the ancient Near East.",
    rewardCosmeticId: "frame-marble-gold",
  },
  {
    slug: "european-american",
    name: "European & American Art",
    category: "culture",
    description:
      "Paintings, prints, photographs, and decorative arts from Europe and the Americas.",
    rewardCosmeticId: "wallpaper-salon-wall",
  },
];

const DEPARTMENT_PLANS: DepartmentPlan[] = [
  {
    departmentId: 6,
    departmentLabel: "Asian Art",
    quota: 12,
    collectionSlug: "asian-art",
  },
  {
    departmentId: 5,
    departmentLabel: "Arts of Africa",
    quota: 6,
    collectionSlug: "africa-oceania-americas",
    query: "Africa",
  },
  {
    departmentId: 5,
    departmentLabel: "Arts of Oceania",
    quota: 5,
    collectionSlug: "africa-oceania-americas",
    query: "Oceania",
  },
  {
    departmentId: 5,
    departmentLabel: "Arts of the Americas",
    quota: 6,
    collectionSlug: "africa-oceania-americas",
  },
  {
    departmentId: 14,
    departmentLabel: "Islamic Art",
    quota: 8,
    collectionSlug: "islamic-world",
  },
  {
    departmentId: 10,
    departmentLabel: "Egyptian Art",
    quota: 5,
    collectionSlug: "ancient-mediterranean",
  },
  {
    departmentId: 13,
    departmentLabel: "Greek and Roman Art",
    quota: 5,
    collectionSlug: "ancient-mediterranean",
  },
  {
    departmentId: 3,
    departmentLabel: "Ancient Near Eastern Art",
    quota: 4,
    collectionSlug: "ancient-mediterranean",
  },
  {
    departmentId: 11,
    departmentLabel: "European Paintings",
    quota: 9,
    collectionSlug: "european-american",
  },
  {
    departmentId: 1,
    departmentLabel: "The American Wing",
    quota: 6,
    collectionSlug: "european-american",
  },
  {
    departmentId: 19,
    departmentLabel: "Photographs",
    quota: 4,
    collectionSlug: "european-american",
  },
  {
    departmentId: 17,
    departmentLabel: "Medieval Art",
    quota: 4,
    collectionSlug: "european-american",
  },
  {
    departmentId: 9,
    departmentLabel: "Drawings and Prints",
    quota: 5,
    collectionSlug: "european-american",
  },
];

// Curated famous highlights, each verified as public domain with an image by
// the same Met Open Access checks as the department batches below.
const CURATED_FAMOUS_WORKS: CuratedWorkPlan[] = [
  { objectId: 436535, collectionSlug: "european-american" }, // Van Gogh — Wheat Field with Cypresses
  { objectId: 436528, collectionSlug: "european-american" }, // Van Gogh — Irises
  { objectId: 436532, collectionSlug: "european-american" }, // Van Gogh — Self-Portrait with a Straw Hat
  { objectId: 435868, collectionSlug: "european-american" }, // Cézanne — The Card Players
  { objectId: 435871, collectionSlug: "european-american" }, // Cézanne — Gardanne
  { objectId: 437430, collectionSlug: "european-american" }, // Renoir — By the Seashore
  { objectId: 438012, collectionSlug: "european-american" }, // Renoir — Bouquet of Chrysanthemums
  { objectId: 438817, collectionSlug: "european-american" }, // Degas — The Dance Class
  { objectId: 437654, collectionSlug: "european-american" }, // Seurat — Circus Sideshow
  { objectId: 437397, collectionSlug: "european-american" }, // Rembrandt — Self-Portrait
  { objectId: 437394, collectionSlug: "european-american" }, // Rembrandt — Aristotle with a Bust of Homer
  { objectId: 437881, collectionSlug: "european-american" }, // Vermeer — Young Woman with a Water Pitcher
  { objectId: 437869, collectionSlug: "european-american" }, // Velázquez — Juan de Pareja
  { objectId: 436105, collectionSlug: "european-american" }, // David — The Death of Socrates
  { objectId: 11122, collectionSlug: "european-american" }, // Winslow Homer — The Gulf Stream
  { objectId: 12127, collectionSlug: "european-american" }, // Sargent — Madame X
  { objectId: 11417, collectionSlug: "european-american" }, // Leutze — Washington Crossing the Delaware
  { objectId: 45434, collectionSlug: "asian-art" }, // Hokusai — Under the Wave off Kanagawa
  { objectId: 436536, collectionSlug: "european-american" }, // Van Gogh — Women Picking Olives
  { objectId: 436530, collectionSlug: "european-american" }, // Van Gogh — Oleanders
  { objectId: 436527, collectionSlug: "european-american" }, // Van Gogh — The Flowering Orchard
  { objectId: 436529, collectionSlug: "european-american" }, // Van Gogh — L'Arlésienne
  { objectId: 436533, collectionSlug: "european-american" }, // Van Gogh — Shoes
  { objectId: 436534, collectionSlug: "european-american" }, // Van Gogh — Roses
  { objectId: 436947, collectionSlug: "european-american" }, // Manet — Boating
  { objectId: 436944, collectionSlug: "european-american" }, // Manet — The Spanish Singer
  { objectId: 436951, collectionSlug: "european-american" }, // Manet — Fishing
  { objectId: 436155, collectionSlug: "european-american" }, // Degas — The Rehearsal of the Ballet Onstage
  { objectId: 437880, collectionSlug: "european-american" }, // Vermeer — Young Woman with a Lute
  { objectId: 437879, collectionSlug: "european-american" }, // Vermeer — Study of a Young Woman
  { objectId: 437395, collectionSlug: "european-american" }, // Rembrandt — The Standard Bearer
  { objectId: 438816, collectionSlug: "european-american" }, // Théodore Rousseau — The Forest in Winter at Sunset
  { objectId: 436820, collectionSlug: "european-american" }, // Gustav Klimt — Serena Pulitzer Lederer
  { objectId: 436819, collectionSlug: "european-american" }, // Gustav Klimt — Mäda Primavesi
  { objectId: 334895, collectionSlug: "european-american" }, // Gustav Klimt — Half-figure of a Young Woman
  { objectId: 334896, collectionSlug: "european-american" }, // Gustav Klimt — Reclining Nude with Outstretched Left Arm
];

// ---------------------------------------------------------------------------
// External API validation (Met Museum Open Access)
// ---------------------------------------------------------------------------

const SearchResponseSchema = z.object({
  total: z.number().int().nonnegative(),
  objectIDs: z.array(z.number().int()).nullable().optional(),
});

const MetObjectSchema = z.object({
  objectID: z.number().int(),
  isPublicDomain: z.boolean().nullable().optional(),
  primaryImage: z.string().nullable().optional(),
  primaryImageSmall: z.string().nullable().optional(),
  title: z.string().nullable().optional(),
  artistDisplayName: z.string().nullable().optional(),
  culture: z.string().nullable().optional(),
  period: z.string().nullable().optional(),
  dynasty: z.string().nullable().optional(),
  reign: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
  region: z.string().nullable().optional(),
  subregion: z.string().nullable().optional(),
  objectDate: z.string().nullable().optional(),
  objectBeginDate: z.number().int().nullable().optional(),
  medium: z.string().nullable().optional(),
  classification: z.string().nullable().optional(),
  objectName: z.string().nullable().optional(),
  department: z.string().nullable().optional(),
  rightsAndReproduction: z.string().nullable().optional(),
  objectURL: z.string().nullable().optional(),
});

type MetObject = z.infer<typeof MetObjectSchema>;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function fetchMetJson(url: string): Promise<unknown> {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    let response: Response;

    try {
      response = await fetch(url, { headers: REQUEST_HEADERS });
    } catch (error) {
      if (attempt === MAX_RETRIES) {
        throw error;
      }
      await sleep(RETRY_BASE_DELAY_MS * attempt);
      continue;
    }

    if (response.ok) {
      return response.json();
    }

    const isRetryable =
      response.status === 403 ||
      response.status === 429 ||
      response.status >= 500;

    if (!isRetryable || attempt === MAX_RETRIES) {
      throw new Error(`Met API returned ${response.status} for ${url}`);
    }

    await sleep(RETRY_BASE_DELAY_MS * attempt * 3);
  }

  throw new Error(`Met API request failed for ${url}`);
}

async function searchObjectIds(
  departmentId: number,
  query: string | undefined,
  limit: number,
): Promise<number[]> {
  const params = new URLSearchParams({
    departmentId: String(departmentId),
    isHighlight: "true",
    hasImages: "true",
    limit: String(limit),
  });

  if (query) {
    params.set("q", query);
  }

  const raw = await fetchMetJson(`${MET_SEARCH_URL}?${params.toString()}`);
  const parsed = SearchResponseSchema.safeParse(raw);

  if (!parsed.success) {
    throw new Error(
      `Unexpected Met search response for department ${departmentId}.`,
    );
  }

  return parsed.data.objectIDs ?? [];
}

async function fetchMetObject(objectId: number): Promise<MetObject | null> {
  const raw = await fetchMetJson(`${MET_OBJECTS_URL}/${objectId}`);
  await sleep(REQUEST_DELAY_MS);
  const parsed = MetObjectSchema.safeParse(raw);

  return parsed.success ? parsed.data : null;
}

function cleanText(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function normalizeArtistName(value: string | null | undefined): string | null {
  const artist = cleanText(value);

  if (!artist) {
    return null;
  }

  // The Met uses placeholder labels for unnamed makers; keep the record's
  // culture instead so cards do not present "Unidentified artist" as a name.
  if (/^(unidentified|unknown|anonymous)( artist)?$/i.test(artist)) {
    return null;
  }

  return artist;
}

function joinNonEmpty(
  values: Array<string | null | undefined>,
  separator: string,
): string | null {
  const parts: string[] = [];

  for (const value of values) {
    const cleaned = cleanText(value);
    if (cleaned) {
      parts.push(cleaned);
    }
  }

  return parts.length > 0 ? parts.join(separator) : null;
}

function sanitizeYear(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    return null;
  }

  if (value < MIN_YEAR_CREATED || value > MAX_YEAR_CREATED) {
    return null;
  }

  return value;
}

function normalizeRecordText(value: string | null | undefined): string {
  return (value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function buildSeedRecordKey(row: ArtworkInsert): string {
  return `${normalizeRecordText(row.title)}|${normalizeRecordText(
    row.artist ?? row.culture ?? "",
  )}`;
}

function buildFunFact(
  object: MetObject,
  title: string,
  artist: string | null,
  culture: string | null,
): string {
  const maker = artist ?? culture ?? "an unknown maker";
  const dateLabel = cleanText(object.objectDate) ?? "an unrecorded date";
  const department = cleanText(object.department) ?? "The Met";
  const objectType =
    cleanText(object.objectName) ??
    cleanText(object.classification) ??
    "work";
  const displayTitle = title.replace(/[.\s]+$/, "");

  return `${displayTitle} is dated ${dateLabel} and is associated with ${maker}. It is classified as ${objectType.toLowerCase()} in The Met's ${department} collection.`;
}

function mapObjectToSeedArtwork(
  object: MetObject,
  collectionSlug: string,
): SeedArtwork | null {
  if (object.isPublicDomain !== true) {
    return null;
  }

  if (cleanText(object.rightsAndReproduction)) {
    return null;
  }

  const title = cleanText(object.title);
  const imageUrl =
    cleanText(object.primaryImageSmall) ?? cleanText(object.primaryImage);
  const dateLabel =
    cleanText(object.objectDate) ??
    (object.objectBeginDate !== undefined && object.objectBeginDate !== null
      ? String(object.objectBeginDate)
      : null);

  if (!title || !imageUrl || !dateLabel) {
    return null;
  }

  const artist = normalizeArtistName(object.artistDisplayName);
  const culture = cleanText(object.culture);

  return {
    collectionSlug,
    row: {
      external_source_id: `met:${object.objectID}`,
      title,
      artist,
      culture,
      period: joinNonEmpty(
        [object.period, object.dynasty, object.reign],
        "; ",
      ),
      region: joinNonEmpty(
        [object.country, object.region, object.subregion],
        ", ",
      ),
      object_type:
        cleanText(object.classification) ?? cleanText(object.objectName),
      year_created: sanitizeYear(object.objectBeginDate),
      date_label: dateLabel,
      medium: cleanText(object.medium) ?? "Medium not recorded",
      movement: null,
      museum_name: MET_MUSEUM_NAME,
      museum_lat: MET_FIFTH_AVENUE_LAT,
      museum_lng: MET_FIFTH_AVENUE_LNG,
      official_image_url: imageUrl,
      fun_fact: buildFunFact(object, title, artist, culture),
      license_code: "CC0",
    },
  };
}

async function collectDepartment(
  plan: DepartmentPlan,
  seenSourceIds: Set<string>,
  seenRecordKeys: Set<string>,
): Promise<SeedArtwork[]> {
  const candidateLimit = Math.min(
    MAX_SEARCH_RESULTS,
    plan.quota * CANDIDATE_MULTIPLIER,
  );
  const objectIds = await searchObjectIds(
    plan.departmentId,
    plan.query,
    candidateLimit,
  );
  const collected: SeedArtwork[] = [];

  for (const objectId of objectIds) {
    if (collected.length >= plan.quota) {
      break;
    }

    let object: MetObject | null;

    try {
      object = await fetchMetObject(objectId);
    } catch (error) {
      console.warn(
        `Skipping Met object ${objectId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      await sleep(RETRY_BASE_DELAY_MS);
      continue;
    }

    if (!object) {
      continue;
    }

    const artwork = mapObjectToSeedArtwork(object, plan.collectionSlug);

    if (!artwork) {
      continue;
    }

    const recordKey = buildSeedRecordKey(artwork.row);

    if (
      seenSourceIds.has(artwork.row.external_source_id) ||
      seenRecordKeys.has(recordKey)
    ) {
      continue;
    }

    seenSourceIds.add(artwork.row.external_source_id);
    seenRecordKeys.add(recordKey);
    collected.push(artwork);
  }

  return collected;
}

async function collectCuratedWorks(
  seenSourceIds: Set<string>,
  seenRecordKeys: Set<string>,
): Promise<SeedArtwork[]> {
  const collected: SeedArtwork[] = [];

  for (const plan of CURATED_FAMOUS_WORKS) {
    let object: MetObject | null;

    try {
      object = await fetchMetObject(plan.objectId);
    } catch (error) {
      console.warn(
        `Skipping curated Met object ${plan.objectId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      await sleep(RETRY_BASE_DELAY_MS);
      continue;
    }

    if (!object) {
      continue;
    }

    const artwork = mapObjectToSeedArtwork(object, plan.collectionSlug);

    if (!artwork) {
      continue;
    }

    const recordKey = buildSeedRecordKey(artwork.row);

    if (
      seenSourceIds.has(artwork.row.external_source_id) ||
      seenRecordKeys.has(recordKey)
    ) {
      continue;
    }

    seenSourceIds.add(artwork.row.external_source_id);
    seenRecordKeys.add(recordKey);
    collected.push(artwork);
  }

  return collected;
}

async function collectSeedArtworks(): Promise<SeedArtwork[]> {
  const artworks: SeedArtwork[] = [];
  const seenSourceIds = new Set<string>();
  const seenRecordKeys = new Set<string>();
  const curated = await collectCuratedWorks(seenSourceIds, seenRecordKeys);

  artworks.push(...curated);
  console.log(`Curated famous works: ${curated.length}/${CURATED_FAMOUS_WORKS.length} CC0 works`);

  for (const plan of DEPARTMENT_PLANS) {
    const collected = await collectDepartment(
      plan,
      seenSourceIds,
      seenRecordKeys,
    );
    artworks.push(...collected);
    console.log(
      `${plan.departmentLabel}: ${collected.length}/${plan.quota} CC0 works`,
    );
  }

  return artworks;
}

async function writeToSupabase(artworks: SeedArtwork[]): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, or run with --dry-run.",
    );
  }

  const supabase = createClient<Database>(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { error: artworkError } = await supabase
    .from("artworks")
    .upsert(
      artworks.map((artwork) => artwork.row),
      { onConflict: "external_source_id" },
    );

  if (artworkError) {
    throw new Error(`Artwork upsert failed: ${artworkError.message}`);
  }

  for (const collectionPlan of SEED_COLLECTIONS) {
    const { data: collection, error: collectionError } = await supabase
      .from("collections")
      .upsert(
        {
          name: collectionPlan.name,
          category: collectionPlan.category,
          description: collectionPlan.description,
          reward_cosmetic_id: collectionPlan.rewardCosmeticId,
        },
        { onConflict: "name,category" },
      )
      .select("id")
      .single();

    if (collectionError || !collection) {
      throw new Error(
        `Collection upsert failed for ${collectionPlan.name}: ${collectionError?.message ?? "no row returned"}`,
      );
    }

    const sourceIds = artworks
      .filter((artwork) => artwork.collectionSlug === collectionPlan.slug)
      .map((artwork) => artwork.row.external_source_id);

    if (sourceIds.length === 0) {
      continue;
    }

    const { data: seededArtworks, error: seededError } = await supabase
      .from("artworks")
      .select("id, external_source_id")
      .in("external_source_id", sourceIds);

    if (seededError) {
      throw new Error(
        `Could not load seeded artworks: ${seededError.message}`,
      );
    }

    const links = (seededArtworks ?? []).map((artwork) => ({
      collection_id: collection.id,
      artwork_id: artwork.id,
    }));

    if (links.length === 0) {
      continue;
    }

    // Preserve previously linked works so a temporary Met API skip on a later
    // seed run cannot orphan an existing catalog entry.
    const { error: linkError } = await supabase
      .from("collection_artworks")
      .upsert(links, {
        onConflict: "collection_id,artwork_id",
        ignoreDuplicates: true,
      });

    if (linkError) {
      throw new Error(
        `Collection links failed for ${collectionPlan.name}: ${linkError.message}`,
      );
    }
  }
}

async function main(): Promise<void> {
  const isDryRun = process.argv.includes("--dry-run");
  const artworks = await collectSeedArtworks();

  if (
    artworks.length < MIN_SEED_WORKS ||
    artworks.length > MAX_SEED_WORKS
  ) {
    throw new Error(
      `Expected ${MIN_SEED_WORKS}-${MAX_SEED_WORKS} works, collected ${artworks.length}.`,
    );
  }

  if (isDryRun) {
    for (const artwork of artworks) {
      const { row } = artwork;
      console.log(
        `- ${row.external_source_id} | ${row.title} | ${row.artist ?? row.culture ?? "Unknown"} | ${row.object_type ?? "Unclassified"} | ${row.official_image_url}`,
      );
    }
    console.log(`Dry run complete: ${artworks.length} CC0 works verified.`);
    return;
  }

  await writeToSupabase(artworks);
  console.log(
    `Seeded ${artworks.length} CC0 artworks and ${SEED_COLLECTIONS.length} collections.`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
