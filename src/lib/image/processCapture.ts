import {
  CAPTURE_INITIAL_QUALITY,
  CAPTURE_MAX_DIMENSION,
  CAPTURE_MAX_PASSES,
  CAPTURE_MIN_DIMENSION,
  CAPTURE_MIN_QUALITY,
  CAPTURE_QUALITY_STEP,
  CAPTURE_SCALE_FACTOR,
  COMPRESSED_IMAGE_MAX_BYTES,
  MIN_CROP_FRACTION,
} from "@/lib/constants";

export interface NormalizedCrop {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface ProcessCaptureOptions {
  crop?: NormalizedCrop;
  maxDimension?: number;
  maxBytes?: number;
  mimeType?: "image/jpeg" | "image/webp";
  initialQuality?: number;
}

export interface ProcessedCapture {
  blob: Blob;
  width: number;
  height: number;
  mimeType: "image/jpeg" | "image/webp";
  bytes: number;
}

const FULL_CROP: NormalizedCrop = { left: 0, top: 0, right: 1, bottom: 1 };
const MIN_QUALITY_EPSILON = 0.0001;

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}

function normalizeCrop(crop: NormalizedCrop | undefined): NormalizedCrop {
  const candidate = crop ?? FULL_CROP;
  const left = clamp(candidate.left, 0, 1 - MIN_CROP_FRACTION);
  const top = clamp(candidate.top, 0, 1 - MIN_CROP_FRACTION);
  const right = clamp(candidate.right, left + MIN_CROP_FRACTION, 1);
  const bottom = clamp(candidate.bottom, top + MIN_CROP_FRACTION, 1);

  return { left, top, right, bottom };
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Crop, resize, and re-encode a photo entirely in the browser.
 *
 * Drawing through a Canvas and exporting with toBlob() produces new pixel data
 * without EXIF/XMP/IPTC metadata, which strips GPS and camera details before
 * the file is sent to the server. createImageBitmap(..., { imageOrientation:
 * "from-image" }) applies any EXIF rotation before that metadata is discarded.
 */
export async function processCapture(
  file: Blob,
  options: ProcessCaptureOptions = {},
): Promise<ProcessedCapture> {
  if (typeof document === "undefined") {
    throw new Error("processCapture can only run in a browser.");
  }

  const crop = normalizeCrop(options.crop);
  const mimeType = options.mimeType ?? "image/jpeg";
  const maxBytes = options.maxBytes ?? COMPRESSED_IMAGE_MAX_BYTES;
  const maxDimension = options.maxDimension ?? CAPTURE_MAX_DIMENSION;
  const initialQuality = clamp(
    options.initialQuality ?? CAPTURE_INITIAL_QUALITY,
    CAPTURE_MIN_QUALITY,
    1,
  );

  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });

  try {
    const sourceX = Math.round(crop.left * bitmap.width);
    const sourceY = Math.round(crop.top * bitmap.height);
    const sourceWidth = Math.max(
      1,
      Math.round((crop.right - crop.left) * bitmap.width),
    );
    const sourceHeight = Math.max(
      1,
      Math.round((crop.bottom - crop.top) * bitmap.height),
    );

    const initialScale = Math.min(
      1,
      maxDimension / Math.max(sourceWidth, sourceHeight),
    );
    let targetWidth = Math.max(1, Math.round(sourceWidth * initialScale));
    let targetHeight = Math.max(1, Math.round(sourceHeight * initialScale));

    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Canvas is unavailable in this browser.");
    }

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";

    for (let pass = 0; pass < CAPTURE_MAX_PASSES; pass += 1) {
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      context.clearRect(0, 0, targetWidth, targetHeight);
      context.drawImage(
        bitmap,
        sourceX,
        sourceY,
        sourceWidth,
        sourceHeight,
        0,
        0,
        targetWidth,
        targetHeight,
      );

      for (
        let quality = initialQuality;
        quality >= CAPTURE_MIN_QUALITY - MIN_QUALITY_EPSILON;
        quality -= CAPTURE_QUALITY_STEP
      ) {
        const blob = await canvasToBlob(canvas, mimeType, quality);

        if (blob && blob.size <= maxBytes) {
          return {
            blob,
            width: targetWidth,
            height: targetHeight,
            mimeType,
            bytes: blob.size,
          };
        }
      }

      if (Math.max(targetWidth, targetHeight) * CAPTURE_SCALE_FACTOR < CAPTURE_MIN_DIMENSION) {
        break;
      }

      targetWidth = Math.max(
        1,
        Math.round(targetWidth * CAPTURE_SCALE_FACTOR),
      );
      targetHeight = Math.max(
        1,
        Math.round(targetHeight * CAPTURE_SCALE_FACTOR),
      );
    }

    throw new Error("Unable to compress this photo. Try a smaller crop.");
  } finally {
    bitmap.close();
  }
}

export function createFullCrop(): NormalizedCrop {
  return { ...FULL_CROP };
}

export function isFullCrop(crop: NormalizedCrop, tolerance = MIN_CROP_FRACTION / 2): boolean {
  return (
    crop.left <= tolerance &&
    crop.top <= tolerance &&
    crop.right >= 1 - tolerance &&
    crop.bottom >= 1 - tolerance
  );
}
