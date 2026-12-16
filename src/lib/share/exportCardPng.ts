import { toPng } from "html-to-image";

export type CardFace = "front" | "back";

const EXPORT_PIXEL_RATIO = 2;
const EXPORT_BACKGROUND = "#f6f5f2";
const SLUG_MAX_LENGTH = 60;
const EXPORT_CLASSES: Record<CardFace, string> = {
  front: "is-exporting-front",
  back: "is-exporting-back",
};

function slugifyTitle(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX_LENGTH);

  return slug || "card";
}

export async function exportCardAsPng(
  cardRoot: HTMLElement,
  face: CardFace,
  artworkTitle: string,
): Promise<void> {
  const cardElement = cardRoot.querySelector<HTMLElement>(".trading-card");

  if (!cardElement) {
    throw new Error("Card faces are not available for export.");
  }

  if ("fonts" in document) {
    await document.fonts.ready;
  }

  // Class rules use !important so they beat Framer Motion's inline rotateY
  // while html-to-image clones the live card (container-query sizing intact).
  const exportClass = EXPORT_CLASSES[face];
  cardElement.classList.add(exportClass);

  try {
    const dataUrl = await toPng(cardElement, {
      pixelRatio: EXPORT_PIXEL_RATIO,
      cacheBust: true,
      backgroundColor: EXPORT_BACKGROUND,
    });
    const link = document.createElement("a");
    link.download = `placard-${slugifyTitle(artworkTitle)}-${face}.png`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    cardElement.classList.remove(exportClass);
  }
}
