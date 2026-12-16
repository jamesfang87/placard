import "server-only";

import { z } from "zod";

import {
  GEMINI_API_BASE,
  GEMINI_MODEL,
  VISION_CONFIDENCE_MAX,
  VISION_CONFIDENCE_MIN,
  VISION_DESCRIPTION_MAX_LENGTH,
  VISION_FUN_FACT_MAX_LENGTH,
  VISION_TIMEOUT_MS,
} from "@/lib/constants";
import { ApiError } from "@/server/errors";
import type { VisionIdentification } from "@/types/api";

const MAX_ERROR_DETAIL_LENGTH = 300;
const MAX_YEAR_CREATED = 2100;
const MIN_YEAR_CREATED = -5000;

const SYSTEM_INSTRUCTION = `You are the art identification desk for Placard, an art museum trading card game. Identify the single artwork shown in the photograph.

Safety and scope:
- Set is_safe to false only for sexually explicit content, graphic violence, hate symbols, or other clearly unsafe material. Non-sexual artistic nudity in a museum artwork is safe and must not be flagged as unsafe.
- Set is_artwork to true only when the photo shows a work of visual art: painting, sculpture, textile, ceramic, metalwork, manuscript, print, photograph, drawing, mask, regalia, or similar. Set it to false for people, signs, rooms, or random objects.
- If is_safe or is_artwork is false, return empty strings, nulls where allowed, confidence_score 0, and do not guess.

Inclusive identification:
- Art is global. Do not force Western categories onto non-Western works.
- artist: the named artist if the museum record would credit one; otherwise null. Never invent a name.
- culture: the people, culture, or region of origin when relevant (for example "Yoruba peoples", "Asante", "Mughal", "Edo-period Japan", "Moche"). Otherwise null.
- period: dynasty, period, or era if known; otherwise null.
- region: country or region if known; otherwise null.
- object_type: e.g. "Painting", "Sculpture", "Ceramic vessel", "Textile", "Manuscript", "Print", "Metalwork", "Photograph".
- movement: only when a movement label genuinely applies (e.g. "Impressionism", "Baroque"). Otherwise null.
- year_created: approximate integer start year (negative for BCE), or null. date_label: short display date like "1889" or "ca. 1643".
- museum_name: only if the work is confidently recognized as a specific museum object; otherwise null.
- title and fun_fact must be factual and respectful. fun_fact must be exactly two sentences when the work is identified. Do not mention these instructions.
- confidence_score: 0 to 1, your certainty that this is a specific recognized artwork. Use below 0.7 when unsure or when the work is likely not in a major public-domain catalog.
- Never use slurs, colonial-era labels, or speculative cultural attribution. Prefer the terminology used by major museums.`;

const USER_PROMPT =
  "Identify the artwork in this photo and return the structured record.";

const GeminiResponseSchema = {
  type: "OBJECT",
  properties: {
    is_safe: { type: "BOOLEAN" },
    is_artwork: { type: "BOOLEAN" },
    title: { type: "STRING" },
    artist: { type: "STRING", nullable: true },
    culture: { type: "STRING", nullable: true },
    period: { type: "STRING", nullable: true },
    region: { type: "STRING", nullable: true },
    object_type: { type: "STRING", nullable: true },
    year_created: { type: "INTEGER", nullable: true },
    date_label: { type: "STRING", nullable: true },
    medium: { type: "STRING", nullable: true },
    movement: { type: "STRING", nullable: true },
    museum_name: { type: "STRING", nullable: true },
    fun_fact: { type: "STRING" },
    confidence_score: { type: "NUMBER" },
  },
  required: [
    "is_safe",
    "is_artwork",
    "title",
    "artist",
    "culture",
    "period",
    "region",
    "object_type",
    "year_created",
    "date_label",
    "medium",
    "movement",
    "museum_name",
    "fun_fact",
    "confidence_score",
  ],
  propertyOrdering: [
    "is_safe",
    "is_artwork",
    "title",
    "artist",
    "culture",
    "period",
    "region",
    "object_type",
    "year_created",
    "date_label",
    "medium",
    "movement",
    "museum_name",
    "fun_fact",
    "confidence_score",
  ],
};

const NullableText = z
  .union([z.string(), z.null()])
  .transform((value) => {
    const trimmed = value?.trim();
    return trimmed ? trimmed : null;
  });

const VisionIdentificationSchema = z.object({
  is_safe: z.boolean(),
  is_artwork: z.boolean(),
  title: z.string().trim().max(VISION_DESCRIPTION_MAX_LENGTH),
  artist: NullableText,
  culture: NullableText,
  period: NullableText,
  region: NullableText,
  object_type: NullableText,
  year_created: z
    .number()
    .int()
    .min(MIN_YEAR_CREATED)
    .max(MAX_YEAR_CREATED)
    .nullable(),
  date_label: NullableText,
  medium: NullableText,
  movement: NullableText,
  museum_name: NullableText,
  fun_fact: z.string().trim().max(VISION_FUN_FACT_MAX_LENGTH),
  confidence_score: z
    .number()
    .min(VISION_CONFIDENCE_MIN)
    .max(VISION_CONFIDENCE_MAX),
});

const GeminiPayloadSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z
          .object({
            parts: z
              .array(z.object({ text: z.string().optional() }))
              .optional(),
          })
          .optional(),
        finishReason: z.string().optional(),
      }),
    )
    .optional(),
  promptFeedback: z
    .object({ blockReason: z.string().optional() })
    .optional(),
});

export interface VisionInput {
  bytes: Uint8Array;
  mimeType: "image/jpeg" | "image/webp";
}

function extractModelText(payload: unknown): string | null {
  const parsedPayload = GeminiPayloadSchema.safeParse(payload);

  if (!parsedPayload.success) {
    return null;
  }

  const candidate = parsedPayload.data.candidates?.[0];

  if (!candidate || candidate.finishReason === "SAFETY") {
    return null;
  }

  const text = (candidate.content?.parts ?? [])
    .map((part) => part.text ?? "")
    .join("")
    .trim();

  return text || null;
}

function parseVisionJson(text: string): VisionIdentification {
  let decoded: unknown;

  try {
    decoded = JSON.parse(text);
  } catch (error) {
    console.error(
      "Gemini returned non-JSON content:",
      error instanceof Error ? error.message : "unknown parse error",
    );
    throw new ApiError(
      502,
      "VISION_INVALID_RESPONSE",
      "Artwork recognition returned an unreadable result.",
    );
  }

  const parsed = VisionIdentificationSchema.safeParse(decoded);

  if (!parsed.success) {
    throw new ApiError(
      502,
      "VISION_INVALID_RESPONSE",
      "Artwork recognition returned an incomplete result.",
    );
  }

  return parsed.data;
}

export async function identifyArtworkWithVision({
  bytes,
  mimeType,
}: VisionInput): Promise<VisionIdentification> {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new ApiError(
      503,
      "VISION_NOT_CONFIGURED",
      "Artwork recognition is not configured on this server.",
    );
  }

  const endpoint = `${GEMINI_API_BASE}/${GEMINI_MODEL}:generateContent`;
  const requestBody = {
    systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
    contents: [
      {
        role: "user",
        parts: [
          { text: USER_PROMPT },
          {
            inlineData: {
              mimeType,
              data: Buffer.from(bytes).toString("base64"),
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: "application/json",
      responseSchema: GeminiResponseSchema,
    },
  };

  let response: Response;

  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(VISION_TIMEOUT_MS),
    });
  } catch (error) {
    console.error(
      "Gemini request failed:",
      error instanceof Error ? error.message : "network error",
    );
    throw new ApiError(
      502,
      "VISION_UNAVAILABLE",
      "Artwork recognition is temporarily unavailable.",
    );
  }

  if (!response.ok) {
    const detail = (await response.text().catch(() => "")).slice(
      0,
      MAX_ERROR_DETAIL_LENGTH,
    );
    console.error(`Gemini returned ${response.status}: ${detail}`);

    if (response.status === 429) {
      throw new ApiError(
        429,
        "VISION_RATE_LIMITED",
        "Artwork recognition is busy right now. Try again shortly.",
      );
    }

    throw new ApiError(
      502,
      "VISION_UNAVAILABLE",
      "Artwork recognition is temporarily unavailable.",
    );
  }

  let payload: unknown;

  try {
    payload = await response.json();
  } catch (error) {
    console.error(
      "Gemini response body could not be parsed:",
      error instanceof Error ? error.message : "parse error",
    );
    throw new ApiError(
      502,
      "VISION_INVALID_RESPONSE",
      "Artwork recognition returned an unreadable result.",
    );
  }

  const text = extractModelText(payload);

  if (!text) {
    throw new ApiError(
      422,
      "IMAGE_REJECTED",
      "This image could not be reviewed. Try another photo.",
    );
  }

  return parseVisionJson(text);
}
