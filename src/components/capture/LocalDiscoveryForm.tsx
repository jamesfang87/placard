"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import type { CaptureFallbackReason } from "@/types/api";

export interface ManualDiscoveryFields {
  title: string;
  artist: string;
  year: number | null;
  medium: string | null;
}

interface LocalDiscoveryFormProps {
  initialTitle: string;
  initialArtist: string;
  reason: CaptureFallbackReason;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (fields: ManualDiscoveryFields) => Promise<void>;
}

const MIN_YEAR = -5000;
const MAX_YEAR = 2100;
const INPUT_STYLES =
  "h-10 w-full rounded-lg border border-line bg-transparent px-3 text-sm text-ink placeholder:text-muted/60";

const REASON_COPY: Record<CaptureFallbackReason, string> = {
  low_confidence: "The match was uncertain, so this capture needs a name.",
  no_catalog_match: "This work is not in the catalog yet. Record it yourself.",
};

export function LocalDiscoveryForm({
  initialTitle,
  initialArtist,
  reason,
  submitting,
  onClose,
  onSubmit,
}: LocalDiscoveryFormProps) {
  const [title, setTitle] = useState(initialTitle);
  const [artist, setArtist] = useState(initialArtist);
  const [year, setYear] = useState("");
  const [medium, setMedium] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();

    if (submitting) {
      return;
    }

    const trimmedTitle = title.trim();
    const trimmedArtist = artist.trim();

    if (!trimmedTitle || !trimmedArtist) {
      setErrorMessage("Add a title and an artist or culture.");
      return;
    }

    let parsedYear: number | null = null;

    if (year.trim() !== "") {
      const candidate = Number(year);

      if (!Number.isInteger(candidate) || candidate < MIN_YEAR || candidate > MAX_YEAR) {
        setErrorMessage(`Enter a year between ${MIN_YEAR} and ${MAX_YEAR}.`);
        return;
      }

      parsedYear = candidate;
    }

    setErrorMessage(null);

    try {
      await onSubmit({
        title: trimmedTitle,
        artist: trimmedArtist,
        year: parsedYear,
        medium: medium.trim() || null,
      });
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not save this Local Discovery.",
      );
    }
  };

  return (
    <Modal
      open
      onClose={() => {
        if (!submitting) {
          onClose();
        }
      }}
      eyebrow="Local Discovery"
      title="Name this work."
    >
      <div className="px-6 pb-6 sm:px-7 sm:pb-7">
        <p className="mt-1 text-sm leading-relaxed text-muted">
          {REASON_COPY[reason]}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="discovery-title" className="text-xs font-medium text-ink">
              Title
            </label>
            <input
              id="discovery-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={200}
              autoComplete="off"
              className={`mt-1.5 ${INPUT_STYLES}`}
            />
          </div>

          <div>
            <label htmlFor="discovery-artist" className="text-xs font-medium text-ink">
              Artist or culture
            </label>
            <input
              id="discovery-artist"
              value={artist}
              onChange={(event) => setArtist(event.target.value)}
              maxLength={200}
              autoComplete="off"
              className={`mt-1.5 ${INPUT_STYLES}`}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="discovery-year" className="text-xs font-medium text-ink">
                Year <span className="font-normal text-muted">(optional)</span>
              </label>
              <input
                id="discovery-year"
                value={year}
                onChange={(event) => setYear(event.target.value)}
                inputMode="numeric"
                placeholder="e.g. 1889"
                className={`mt-1.5 ${INPUT_STYLES}`}
              />
            </div>

            <div>
              <label htmlFor="discovery-medium" className="text-xs font-medium text-ink">
                Medium <span className="font-normal text-muted">(optional)</span>
              </label>
              <input
                id="discovery-medium"
                value={medium}
                onChange={(event) => setMedium(event.target.value)}
                maxLength={120}
                placeholder="e.g. Oil on canvas"
                className={`mt-1.5 ${INPUT_STYLES}`}
              />
            </div>
          </div>

          {errorMessage ? (
            <p role="alert" className="rounded-lg bg-trade-soft px-3 py-2.5 text-xs leading-relaxed text-trade">
              {errorMessage}
            </p>
          ) : null}

          <Button type="submit" size="lg" className="w-full" disabled={submitting}>
            {submitting ? "Minting…" : "Mint Local Discovery"}
          </Button>
        </form>
      </div>
    </Modal>
  );
}
