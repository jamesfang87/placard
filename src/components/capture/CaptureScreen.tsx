"use client";

import { Camera, ImagePlus, ShieldCheck, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";

import { CropCanvas } from "@/components/capture/CropCanvas";
import { EtiquetteModal } from "@/components/capture/EtiquetteModal";
import {
  LocalDiscoveryForm,
  type ManualDiscoveryFields,
} from "@/components/capture/LocalDiscoveryForm";
import { MintingRevealModal } from "@/components/capture/MintingRevealModal";
import { useGame } from "@/components/providers/GameProvider";
import { Button, buttonStyles } from "@/components/ui/Button";
import { PageIntro } from "@/components/ui/PageIntro";
import { useAuth } from "@/components/providers/AuthProvider";
import { useHydrated } from "@/hooks/useHydrated";
import { ApiClientError, postFormData } from "@/lib/api-client";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  STORAGE_KEYS,
  VERIFIED_RADIUS_METERS,
} from "@/lib/constants";
import type { Coordinates } from "@/lib/geo";
import {
  createFullCrop,
  isFullCrop,
  processCapture,
  type NormalizedCrop,
} from "@/lib/image/processCapture";
import { formatBytes } from "@/lib/utils";
import type {
  CaptureFallbackReason,
  CaptureIdentifyResponse,
  VisionIdentification,
} from "@/types/api";
import type { CardWithArtwork } from "@/types/game";

type ProcessingState = "idle" | "identifying" | "minting";

interface ManualEntryContext {
  blob: Blob;
  identification: VisionIdentification;
  reason: CaptureFallbackReason;
  coordinates: Coordinates | null;
}

const ALLOWED_MIME_TYPES = new Set<string>(ALLOWED_IMAGE_MIME_TYPES);
const MAX_MEDIUM_LENGTH = 120;

function etiquetteStorageKey(userId: string): string {
  return `${STORAGE_KEYS.etiquette}.${userId}`;
}

function readEtiquetteAcknowledgement(userId: string): boolean {
  try {
    return window.localStorage.getItem(etiquetteStorageKey(userId)) === "true";
  } catch (error) {
    console.warn(
      "Placard could not read the etiquette reminder state.",
      error,
    );
    return false;
  }
}

function persistEtiquetteAcknowledgement(userId: string): void {
  try {
    window.localStorage.setItem(etiquetteStorageKey(userId), "true");
  } catch (error) {
    console.warn(
      "Placard could not save the etiquette reminder state.",
      error,
    );
  }
}

function buildCaptureFormData(
  blob: Blob,
  mode: "identify" | "local_discovery",
  coordinates: Coordinates | null,
  manual?: ManualDiscoveryFields,
): FormData {
  const formData = new FormData();
  const extension = blob.type === "image/webp" ? "webp" : "jpg";
  formData.append("image", new File([blob], `capture.${extension}`, { type: blob.type }));
  formData.append("mode", mode);

  if (coordinates) {
    formData.append("lat", String(coordinates.lat));
    formData.append("lng", String(coordinates.lng));
  }

  if (manual) {
    formData.append("manualTitle", manual.title);
    formData.append("manualArtist", manual.artist);

    if (manual.year !== null) {
      formData.append("manualYear", String(manual.year));
    }

    if (manual.medium) {
      formData.append("manualMedium", manual.medium.slice(0, MAX_MEDIUM_LENGTH));
    }
  }

  return formData;
}

export function CaptureScreen() {
  const { showToast, userId } = useGame();
  const { isLocal } = useAuth();
  const hydrated = useHydrated();
  const previewUrlRef = useRef<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [fileMeta, setFileMeta] = useState<{
    name: string;
    size: number;
  } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [crop, setCrop] = useState<NormalizedCrop>(() => createFullCrop());
  const [useLocation, setUseLocation] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [dismissedThisVisit, setDismissedThisVisit] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [processingState, setProcessingState] = useState<ProcessingState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [manualContext, setManualContext] = useState<ManualEntryContext | null>(
    null,
  );
  const [mintedCard, setMintedCard] = useState<CardWithArtwork | null>(null);
  const [verifiedVisit, setVerifiedVisit] = useState(false);

  const hasStoredAcknowledgement = hydrated
    ? readEtiquetteAcknowledgement(userId)
    : false;
  const autoOpen =
    hydrated &&
    !acknowledged &&
    !dismissedThisVisit &&
    !hasStoredAcknowledgement;
  const etiquetteOpen = manualOpen || autoOpen;
  const isProcessing = processingState !== "idle";

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const clearPhoto = (): void => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }

    setPreviewUrl(null);
    setSourceFile(null);
    setFileMeta(null);
    setFileError(null);
    setErrorMessage(null);
    setCrop(createFullCrop());
    setUseLocation(false);
    setManualContext(null);
    setMintedCard(null);
    setVerifiedVisit(false);
    setProcessingState("idle");
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";

    if (!file) {
      return;
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      setFileError("Choose a JPEG or WebP photo.");
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setFileError(
        `That photo is ${formatBytes(file.size)}. Choose a file under ${formatBytes(MAX_UPLOAD_BYTES)}.`,
      );
      return;
    }

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }

    const nextUrl = URL.createObjectURL(file);
    previewUrlRef.current = nextUrl;
    setPreviewUrl(nextUrl);
    setSourceFile(file);
    setFileMeta({ name: file.name, size: file.size });
    setFileError(null);
    setErrorMessage(null);
    setCrop(createFullCrop());
    setManualContext(null);
    setMintedCard(null);
    setVerifiedVisit(false);
  };

  const handleAcknowledge = (): void => {
    persistEtiquetteAcknowledgement(userId);
    setAcknowledged(true);
    setDismissedThisVisit(true);
    setManualOpen(false);
  };

  const handleDismissEtiquette = (): void => {
    setDismissedThisVisit(true);
    setManualOpen(false);
  };

  const resolveOptionalCoordinates = async (): Promise<Coordinates | null> => {
    if (!useLocation) {
      return null;
    }

    if (!("geolocation" in navigator)) {
      showToast("Location is not available in this browser.");
      return null;
    }

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
        },
        (error) => {
          console.warn("Geolocation unavailable:", error.message);
          showToast("Location unavailable. Continuing without verification.");
          resolve(null);
        },
        { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 },
      );
    });
  };

  const handleIdentify = async (): Promise<void> => {
    if (!sourceFile || isProcessing) {
      return;
    }

    if (isLocal) {
      setErrorMessage(
        "Artwork identification needs a connected Supabase project and Gemini key.",
      );
      return;
    }

    setErrorMessage(null);
    setProcessingState("identifying");

    try {
      const processed = await processCapture(sourceFile, {
        crop,
        mimeType: "image/jpeg",
      });
      const coordinates = await resolveOptionalCoordinates();
      const formData = buildCaptureFormData(
        processed.blob,
        "identify",
        coordinates,
      );
      const result = await postFormData<CaptureIdentifyResponse>(
        "/api/capture/identify",
        formData,
      );

      if (result.status === "needs_manual_entry") {
        setManualContext({
          blob: processed.blob,
          identification: result.identification,
          reason: result.reason,
          coordinates,
        });
        return;
      }

      setMintedCard(result.card);
      setVerifiedVisit(result.verified_visit);
    } catch (error) {
      console.error(
        "Capture identification failed:",
        error instanceof Error ? error.message : "unknown error",
      );

      if (error instanceof ApiClientError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Could not identify this photo. Try again.",
        );
      }
    } finally {
      setProcessingState("idle");
    }
  };

  const handleManualSubmit = async (
    fields: ManualDiscoveryFields,
  ): Promise<void> => {
    if (!manualContext) {
      return;
    }

    setProcessingState("minting");

    try {
      const formData = buildCaptureFormData(
        manualContext.blob,
        "local_discovery",
        manualContext.coordinates,
        fields,
      );
      const result = await postFormData<CaptureIdentifyResponse>(
        "/api/capture/identify",
        formData,
      );

      if (result.status !== "minted") {
        throw new Error("Local Discovery could not be minted.");
      }

      setMintedCard(result.card);
      setVerifiedVisit(result.verified_visit);
      setManualContext(null);
    } catch (error) {
      console.error(
        "Local Discovery mint failed:",
        error instanceof Error ? error.message : "unknown error",
      );
      throw error instanceof Error
        ? error
        : new Error("Could not save this Local Discovery.");
    } finally {
      setProcessingState("idle");
    }
  };

  const handleCloseReveal = (): void => {
    clearPhoto();
  };

  const identifyLabel =
    processingState === "identifying"
      ? "Identifying…"
      : processingState === "minting"
        ? "Minting…"
        : "Identify artwork";

  return (
    <div className="space-y-7 sm:space-y-8">
      <PageIntro
        eyebrow="Field Capture"
        title="Photograph a work."
        aside={
          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="inline-flex h-9 items-center text-xs font-medium text-muted underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink"
          >
            Gallery etiquette
          </button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
        <section className="lg:col-span-7">
          <div className="overflow-hidden rounded-2xl border border-line bg-surface">
            {previewUrl ? (
              <CropCanvas src={previewUrl} crop={crop} onCropChange={setCrop} />
            ) : (
              <div className="relative aspect-[4/3] overflow-hidden bg-[#111214]">
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 px-6 text-center">
                  <Camera
                    size={20}
                    strokeWidth={1.5}
                    className="text-white/35"
                    aria-hidden="true"
                  />
                  <p className="text-sm text-white/55">No photo selected</p>
                </div>
              </div>
            )}

            <div className="p-5 sm:p-6">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <label
                  htmlFor="capture-camera"
                  className={buttonStyles({
                    variant: "primary",
                    size: "md",
                    className: "cursor-pointer",
                  })}
                >
                  <Camera size={15} strokeWidth={1.8} aria-hidden="true" />
                  Take a photo
                </label>
                <input
                  id="capture-camera"
                  type="file"
                  accept={ALLOWED_IMAGE_MIME_TYPES.join(",")}
                  capture="environment"
                  className="sr-only"
                  disabled={isProcessing}
                  onChange={handleFileChange}
                />

                <label
                  htmlFor="capture-library"
                  className={buttonStyles({
                    variant: "outline",
                    size: "md",
                    className: "cursor-pointer",
                  })}
                >
                  <ImagePlus size={15} strokeWidth={1.8} aria-hidden="true" />
                  Choose from library
                </label>
                <input
                  id="capture-library"
                  type="file"
                  accept={ALLOWED_IMAGE_MIME_TYPES.join(",")}
                  className="sr-only"
                  disabled={isProcessing}
                  onChange={handleFileChange}
                />
              </div>

              {fileError ? (
                <p role="alert" className="mt-3 text-xs font-medium text-trade">
                  {fileError}
                </p>
              ) : null}

              {previewUrl ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-muted">
                    <input
                      type="checkbox"
                      checked={useLocation}
                      onChange={(event) => setUseLocation(event.target.checked)}
                      disabled={isProcessing}
                      className="size-3.5 accent-[var(--accent)]"
                    />
                    Attach location for Verified Visit
                  </label>

                  {!isFullCrop(crop) ? (
                    <button
                      type="button"
                      onClick={() => setCrop(createFullCrop())}
                      disabled={isProcessing}
                      className="text-xs font-medium text-muted underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink"
                    >
                      Reset crop
                    </button>
                  ) : null}
                </div>
              ) : null}

              {fileMeta ? (
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
                  <p className="min-w-0 truncate text-xs text-muted">
                    <span className="font-medium text-ink">
                      {fileMeta.name}
                    </span>{" "}
                    · {formatBytes(fileMeta.size)}
                  </p>
                  <button
                    type="button"
                    onClick={clearPhoto}
                    disabled={isProcessing}
                    className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-ink disabled:opacity-40"
                  >
                    <Trash2 size={13} strokeWidth={1.8} aria-hidden="true" />
                    Remove
                  </button>
                </div>
              ) : null}

              <p className="mt-3.5 text-[11px] leading-relaxed text-muted">
                JPEG or WebP · up to {formatBytes(MAX_UPLOAD_BYTES)} ·
                compressed and EXIF-stripped on this device.
              </p>

              {errorMessage ? (
                <p
                  role="alert"
                  className="mt-3 rounded-lg bg-trade-soft px-3 py-2.5 text-xs leading-relaxed text-trade"
                >
                  {errorMessage}
                </p>
              ) : null}

              <Button
                size="lg"
                className="mt-4 w-full"
                disabled={!previewUrl || isProcessing}
                onClick={() => {
                  void handleIdentify();
                }}
              >
                {identifyLabel}
              </Button>
            </div>
          </div>
        </section>

        <aside className="lg:col-span-5">
          <section
            aria-labelledby="capture-warnings-title"
            className="rounded-2xl border border-line bg-surface p-5 sm:p-6"
          >
            <h2 id="capture-warnings-title" className="eyebrow">
              Before you capture
            </h2>

            <ul className="mt-4 space-y-3 text-xs leading-relaxed text-muted">
              <li>
                <span className="font-medium text-ink">No flash.</span> Flash
                can damage light-sensitive works and distracts other visitors.
              </li>
              <li>
                <span className="font-medium text-ink">
                  Follow gallery rules.
                </span>{" "}
                If photography is restricted, put the phone away and stay
                behind barriers.
              </li>
              <li>
                <span className="font-medium text-ink">
                  Frame only the artwork.
                </span>{" "}
                Leave visitors, labels, and walls out of the shot.
              </li>
            </ul>

            <div className="mt-5 border-t border-line pt-4">
              <p className="flex items-center gap-2 text-xs font-medium text-ink">
                <ShieldCheck
                  size={13}
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
                Privacy
              </p>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                Photos are re-encoded on this device to strip EXIF metadata
                before upload. Location is compared with museum coordinates in
                memory (within {VERIFIED_RADIUS_METERS} m) and never stored.
              </p>
            </div>
          </section>
        </aside>
      </div>

      <EtiquetteModal
        open={etiquetteOpen}
        onAcknowledge={handleAcknowledge}
        onDismiss={handleDismissEtiquette}
      />

      {manualContext ? (
        <LocalDiscoveryForm
          initialTitle={manualContext.identification.title}
          initialArtist={
            manualContext.identification.artist ??
            manualContext.identification.culture ??
            ""
          }
          reason={manualContext.reason}
          submitting={processingState === "minting"}
          onClose={() => {
            if (!isProcessing) {
              setManualContext(null);
            }
          }}
          onSubmit={handleManualSubmit}
        />
      ) : null}

      <MintingRevealModal
        card={mintedCard}
        verifiedVisit={verifiedVisit}
        onClose={handleCloseReveal}
      />
    </div>
  );
}
