import { NextResponse } from "next/server";
import { z } from "zod";

import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
} from "@/lib/constants";
import { requireUser } from "@/server/auth";
import {
  processCaptureRequest,
  type CaptureImagePayload,
} from "@/server/capture.service";
import { ApiError, toErrorResponse } from "@/server/errors";

const MAX_TITLE_LENGTH = 200;
const MAX_ARTIST_LENGTH = 200;
const MAX_MEDIUM_LENGTH = 120;
const MIN_YEAR = -5000;
const MAX_YEAR = 2100;
const ACCEPTED_IMAGE_TYPES: readonly string[] = ALLOWED_IMAGE_MIME_TYPES;

function optionalCoordinate(minimum: number, maximum: number) {
  return z.preprocess(
    (value) => {
      if (value === null || value === undefined) {
        return undefined;
      }

      if (typeof value === "string" && value.trim() === "") {
        return undefined;
      }

      return value;
    },
    z.coerce.number().finite().min(minimum).max(maximum).optional(),
  );
}

function optionalYear() {
  return z.preprocess(
    (value) => {
      if (value === null || value === undefined) {
        return undefined;
      }

      if (typeof value === "string" && value.trim() === "") {
        return undefined;
      }

      return value;
    },
    z.coerce.number().int().min(MIN_YEAR).max(MAX_YEAR).optional(),
  );
}

const CaptureFieldsSchema = z.object({
  mode: z.enum(["identify", "local_discovery"]).default("identify"),
  lat: optionalCoordinate(-90, 90),
  lng: optionalCoordinate(-180, 180),
  manualTitle: z.string().trim().max(MAX_TITLE_LENGTH).optional(),
  manualArtist: z.string().trim().max(MAX_ARTIST_LENGTH).optional(),
  manualYear: optionalYear(),
  manualMedium: z.string().trim().max(MAX_MEDIUM_LENGTH).optional(),
});

function getOptionalString(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  return typeof value === "string" ? value : undefined;
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();

    let formData: FormData;

    try {
      formData = await request.formData();
    } catch {
      throw new ApiError(
        400,
        "INVALID_FORM_DATA",
        "Send the photo as multipart form data.",
      );
    }

    const fields = CaptureFieldsSchema.safeParse({
      mode: getOptionalString(formData, "mode") ?? undefined,
      lat: getOptionalString(formData, "lat"),
      lng: getOptionalString(formData, "lng"),
      manualTitle: getOptionalString(formData, "manualTitle"),
      manualArtist: getOptionalString(formData, "manualArtist"),
      manualYear: getOptionalString(formData, "manualYear"),
      manualMedium: getOptionalString(formData, "manualMedium"),
    });

    if (!fields.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        fields.error.issues[0]?.message ?? "Invalid capture details.",
      );
    }

    const imageEntry = formData.get("image");

    if (!(imageEntry instanceof File)) {
      throw new ApiError(400, "IMAGE_REQUIRED", "Attach a JPEG or WebP photo.");
    }

    if (!ACCEPTED_IMAGE_TYPES.includes(imageEntry.type)) {
      throw new ApiError(
        415,
        "UNSUPPORTED_IMAGE_TYPE",
        "Attach a JPEG or WebP photo.",
      );
    }

    if (imageEntry.size <= 0) {
      throw new ApiError(400, "EMPTY_IMAGE", "The photo is empty.");
    }

    if (imageEntry.size > MAX_UPLOAD_BYTES) {
      throw new ApiError(
        413,
        "IMAGE_TOO_LARGE",
        "Photo must be 5 MB or smaller.",
      );
    }

    const image: CaptureImagePayload = {
      bytes: new Uint8Array(await imageEntry.arrayBuffer()),
      mimeType: imageEntry.type === "image/webp" ? "image/webp" : "image/jpeg",
    };

    // Coordinates exist only in memory for this request and are never logged.
    const coordinates =
      fields.data.lat !== undefined && fields.data.lng !== undefined
        ? { lat: fields.data.lat, lng: fields.data.lng }
        : null;

    if (fields.data.mode === "local_discovery") {
      const title = fields.data.manualTitle?.trim() ?? "";
      const artist = fields.data.manualArtist?.trim() ?? "";

      if (!title || !artist) {
        throw new ApiError(
          400,
          "MANUAL_ENTRY_REQUIRED",
          "Add a title and an artist or culture.",
        );
      }

      const result = await processCaptureRequest({
        mode: "local_discovery",
        userId: user.id,
        image,
        coordinates,
        manual: {
          title,
          artist,
          year: fields.data.manualYear ?? null,
          medium: fields.data.manualMedium?.trim() || null,
        },
      });

      return NextResponse.json(result, { status: 200 });
    }

    const result = await processCaptureRequest({
      mode: "identify",
      userId: user.id,
      image,
      coordinates,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    const { status, body } = toErrorResponse(error);
    return NextResponse.json(body, { status });
  }
}
