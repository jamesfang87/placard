import type { Artwork, Collection } from "@/types/game";

const MET = "The Metropolitan Museum of Art";
const MET_SHORT = "The Met";
const IMAGE_BASE = "https://images.metmuseum.org/CRDImages/ep/web-large";

// Local guest-mode catalog: real CC0 Met Open Access works used only when no
// Supabase project is configured. The database seed supplies production data.
export const localCatalogArtworks: Artwork[] = [
  {
    id: "wheat-field-with-cypresses",
    externalSourceId: "met:436535",
    title: "Wheat Field with Cypresses",
    artist: "Vincent van Gogh",
    yearCreated: 1889,
    dateLabel: "1889",
    medium: "Oil on canvas",
    movement: "Post-Impressionism",
    museumName: MET,
    museumShortName: MET_SHORT,
    officialImageUrl: `${IMAGE_BASE}/DP-42549-001.jpg`,
    funFact:
      "Van Gogh painted this swirling summer landscape in Saint-Rémy in 1889, during his stay at the asylum there. He made three versions of the composition and counted it among his finest landscapes.",
  },
  {
    id: "irises",
    externalSourceId: "met:436528",
    title: "Irises",
    artist: "Vincent van Gogh",
    yearCreated: 1890,
    dateLabel: "1890",
    medium: "Oil on canvas",
    movement: "Post-Impressionism",
    museumName: MET,
    museumShortName: MET_SHORT,
    officialImageUrl: `${IMAGE_BASE}/DP346474.jpg`,
    funFact:
      "Van Gogh painted these irises in the garden of the asylum at Saint-Rémy in May 1890, weeks before his move to Auvers-sur-Oise. The blooms fill the canvas edge to edge, with a single white iris standing apart from the violet flowers.",
  },
  {
    id: "self-portrait-straw-hat",
    externalSourceId: "met:436532",
    title: "Self-Portrait with a Straw Hat",
    artist: "Vincent van Gogh",
    yearCreated: 1887,
    dateLabel: "1887",
    medium: "Oil on canvas",
    movement: "Post-Impressionism",
    museumName: MET,
    museumShortName: MET_SHORT,
    officialImageUrl: `${IMAGE_BASE}/DT1502_cropped2.jpg`,
    funFact:
      "Van Gogh painted this self-portrait in Paris, where he made more than twenty portraits of himself in just two years. The canvas is painted on the reverse of his earlier picture The Potato Peeler.",
  },
  {
    id: "the-card-players",
    externalSourceId: "met:435868",
    title: "The Card Players",
    artist: "Paul Cézanne",
    yearCreated: 1890,
    dateLabel: "1890–92",
    medium: "Oil on canvas",
    movement: "Post-Impressionism",
    museumName: MET,
    museumShortName: MET_SHORT,
    officialImageUrl: `${IMAGE_BASE}/DP231550.jpg`,
    funFact:
      "Cézanne made five paintings of peasants playing cards, and this is the largest and most elaborate of the group. He built the figures from simple, weighted forms that later artists saw as a turning point toward modern painting.",
  },
  {
    id: "the-harvesters",
    externalSourceId: "met:435809",
    title: "The Harvesters",
    artist: "Pieter Bruegel the Elder",
    yearCreated: 1565,
    dateLabel: "1565",
    medium: "Oil on oak",
    movement: "Northern Renaissance",
    museumName: MET,
    museumShortName: MET_SHORT,
    officialImageUrl: `${IMAGE_BASE}/DP119115.jpg`,
    funFact:
      "This panoramic scene belongs to a series Bruegel designed around the labours of the months, with August represented here. It was the first painting by Bruegel to enter an American public collection, acquired by The Met in 1919.",
  },
  {
    id: "the-trojan-women",
    externalSourceId: "met:435908",
    title: "The Trojan Women Setting Fire to Their Fleet",
    artist: "Claude Lorrain",
    yearCreated: 1643,
    dateLabel: "ca. 1643",
    medium: "Oil on canvas",
    movement: "Baroque",
    museumName: MET,
    museumShortName: MET_SHORT,
    officialImageUrl: `${IMAGE_BASE}/DP226145.jpg`,
    funFact:
      "Claude sets Virgil's episode of the Trojan women burning their ships inside a sunlit classical harbour. The picture is a prime example of his poetic landscapes, pairing ancient story with carefully observed light.",
  },
  {
    id: "the-judgment-of-paris",
    externalSourceId: "met:436037",
    title: "The Judgment of Paris",
    artist: "Lucas Cranach the Elder",
    yearCreated: 1528,
    dateLabel: "ca. 1528",
    medium: "Oil on beech",
    movement: "Northern Renaissance",
    museumName: MET,
    museumShortName: MET_SHORT,
    officialImageUrl: `${IMAGE_BASE}/DP280358.jpg`,
    funFact:
      "Cranach and his workshop painted the Judgment of Paris many times, dressing the goddesses in contemporary armour and jewels. The golden apple at the centre belongs to Venus, whose bribe was the most beautiful woman in the world.",
  },
  {
    id: "the-musicians",
    externalSourceId: "met:435844",
    title: "The Musicians",
    artist: "Caravaggio",
    yearCreated: 1597,
    dateLabel: "1597",
    medium: "Oil on canvas",
    movement: "Baroque",
    museumName: MET,
    museumShortName: MET_SHORT,
    officialImageUrl: `${IMAGE_BASE}/DP-687-001.jpg`,
    funFact:
      "This is Caravaggio's earliest known multi-figure painting, made in Rome when he was in his mid-twenties. The musicians tune their instruments and turn toward the viewer, as if inviting us into their rehearsal.",
  },
  {
    id: "boating",
    externalSourceId: "met:436947",
    title: "Boating",
    artist: "Édouard Manet",
    yearCreated: 1874,
    dateLabel: "1874",
    medium: "Oil on canvas",
    movement: "Impressionism",
    museumName: MET,
    museumShortName: MET_SHORT,
    officialImageUrl: `${IMAGE_BASE}/DP-25466-001.jpg`,
    funFact:
      "Manet painted this bright summer scene at Argenteuil, where his friend Claude Monet lived and painted on the Seine. The cropped mast and casual poses owe a debt to Japanese prints, which Manet collected.",
  },
  {
    id: "by-the-seashore",
    externalSourceId: "met:437430",
    title: "By the Seashore",
    artist: "Auguste Renoir",
    yearCreated: 1883,
    dateLabel: "1883",
    medium: "Oil on canvas",
    movement: "Impressionism",
    museumName: MET,
    museumShortName: MET_SHORT,
    officialImageUrl: `${IMAGE_BASE}/DP-14936-039.jpg`,
    funFact:
      "Renoir painted this portrait during a stay on the Normandy coast in 1883. He was beginning to smooth out the feathery brushwork of his earlier style, giving the figure her porcelain clarity.",
  },
  {
    id: "woman-with-a-parrot",
    externalSourceId: "met:436002",
    title: "Woman with a Parrot",
    artist: "Gustave Courbet",
    yearCreated: 1866,
    dateLabel: "1866",
    medium: "Oil on canvas",
    movement: "Realism",
    museumName: MET,
    museumShortName: MET_SHORT,
    officialImageUrl: `${IMAGE_BASE}/DP-17680-001.jpg`,
    funFact:
      "Courbet exhibited this portrait at the Salon of 1866, where critics praised the relaxed pose and the vivid parrot and flowers. The picture gently challenged accepted ideas of how a respectable woman should be portrayed.",
  },
  {
    id: "schloss-milkel-in-moonlight",
    externalSourceId: "met:788905",
    title: "Schloss Milkel in Moonlight",
    artist: "Carl Gustav Carus",
    yearCreated: 1833,
    dateLabel: "ca. 1833–35",
    medium: "Oil on canvas",
    movement: "Romanticism",
    museumName: MET,
    museumShortName: MET_SHORT,
    officialImageUrl: `${IMAGE_BASE}/DP-16387-001.jpg`,
    funFact:
      "Carus was a physician, naturalist, and painter in Dresden, and a close friend of Caspar David Friedrich. This moonlit view of a Saxon castle makes the building feel like a silent presence in the landscape.",
  },
];

const localArtworkIndex = new Map(
  localCatalogArtworks.map((artwork) => [artwork.id, artwork]),
);

export function getLocalArtwork(artworkId: string): Artwork | null {
  return localArtworkIndex.get(artworkId) ?? null;
}

export const localCatalogCollections: Collection[] = [
  {
    id: "local-met-paintings",
    name: "The Met · Paintings",
    category: "museum",
    description: "Twelve highlights from the Metropolitan Museum's paintings galleries.",
    artworkIds: localCatalogArtworks.map((artwork) => artwork.id),
    rewardCosmeticId: "frame-gilded",
  },
  {
    id: "local-post-impressionism",
    name: "Post-Impressionism",
    category: "movement",
    description: "Colour set free in four canvases by Van Gogh and Cézanne.",
    artworkIds: [
      "wheat-field-with-cypresses",
      "irises",
      "self-portrait-straw-hat",
      "the-card-players",
    ],
    rewardCosmeticId: "wallpaper-cafe-terrace",
  },
  {
    id: "local-barque-north",
    name: "Baroque & Northern Renaissance",
    category: "culture",
    description: "Drama and detail across four works from Northern and Southern Europe.",
    artworkIds: [
      "the-harvesters",
      "the-trojan-women",
      "the-judgment-of-paris",
      "the-musicians",
    ],
    rewardCosmeticId: "frame-geometric-light",
  },
  {
    id: "local-night-scenes",
    name: "Night Scenes",
    category: "theme",
    description: "Moonlight, shadow, and silence after hours.",
    artworkIds: ["schloss-milkel-in-moonlight", "boating", "by-the-seashore"],
    rewardCosmeticId: "wallpaper-midnight-gallery",
  },
];
