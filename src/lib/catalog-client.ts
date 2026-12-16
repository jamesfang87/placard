import { mapArtworkRowToArtwork } from "@/lib/card-mapper";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";
import type { Artwork, Collection } from "@/types/game";

type ArtworkRow = Database["public"]["Tables"]["artworks"]["Row"];

export interface CatalogSnapshot {
  artworkRows: ArtworkRow[];
  artworkRowById: Map<string, ArtworkRow>;
  artworks: Artwork[];
  collections: Collection[];
}

const CATALOG_CACHE_TTL_MS = 30_000;
let catalogSnapshotPromise: Promise<CatalogSnapshot> | null = null;
let catalogSnapshotLoadedAt = 0;

export function invalidateCatalogSnapshot(): void {
  catalogSnapshotPromise = null;
  catalogSnapshotLoadedAt = 0;
}

export async function loadCatalogSnapshot(
  supabase: ReturnType<typeof createClient>,
): Promise<CatalogSnapshot> {
  const isFresh =
    catalogSnapshotPromise !== null &&
    Date.now() - catalogSnapshotLoadedAt < CATALOG_CACHE_TTL_MS;

  if (!isFresh) {
    catalogSnapshotLoadedAt = Date.now();
    catalogSnapshotPromise = (async () => {
      const [artworkResult, collectionsResult, linksResult] = await Promise.all([
        supabase.from("artworks").select("*").order("title", { ascending: true }),
        supabase.from("collections").select("*").order("name", { ascending: true }),
        supabase.from("collection_artworks").select("*"),
      ]);

      for (const result of [artworkResult, collectionsResult, linksResult]) {
        if (result.error) {
          throw new Error(result.error.message);
        }
      }

      const artworkRows = artworkResult.data ?? [];
      const artworkRowById = new Map(artworkRows.map((row) => [row.id, row]));
      const linksByCollection = new Map<string, string[]>();

      for (const link of linksResult.data ?? []) {
        const list = linksByCollection.get(link.collection_id) ?? [];
        list.push(link.artwork_id);
        linksByCollection.set(link.collection_id, list);
      }

      const collections: Collection[] = (collectionsResult.data ?? [])
        .map((collection) => ({
          id: collection.id,
          name: collection.name,
          category: collection.category,
          description: collection.description,
          artworkIds: (linksByCollection.get(collection.id) ?? []).filter((id) =>
            artworkRowById.has(id),
          ),
          rewardCosmeticId: collection.reward_cosmetic_id ?? "",
        }))
        .filter((collection) => collection.artworkIds.length > 0);

      return {
        artworkRows,
        artworkRowById,
        artworks: artworkRows.map(mapArtworkRowToArtwork),
        collections,
      };
    })().catch((error: unknown) => {
      catalogSnapshotPromise = null;
      catalogSnapshotLoadedAt = 0;
      throw error;
    });
  }

  if (!catalogSnapshotPromise) {
    throw new Error("Archive catalog could not be loaded.");
  }

  return catalogSnapshotPromise;
}

export function preloadCatalogSnapshot(): void {
  if (typeof window === "undefined") {
    return;
  }

  void loadCatalogSnapshot(createClient()).catch((error: unknown) => {
    console.warn("Could not preload the archive catalog.", error);
  });
}
