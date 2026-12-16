"use client";

import { useState, type FormEvent } from "react";

import { useGame } from "@/components/providers/GameProvider";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { postJson } from "@/lib/api-client";
import { REPORT_REASONS } from "@/lib/constants";
import type { ReportResponse } from "@/types/api";

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  targetCardId: string | null;
  targetUserId: string | null;
  targetLabel: string;
}

const INPUT_STYLES =
  "mt-1.5 w-full rounded-lg border border-line bg-transparent px-3 text-sm text-ink placeholder:text-muted/60";

export function ReportModal({
  open,
  onClose,
  targetCardId,
  targetUserId,
  targetLabel,
}: ReportModalProps) {
  const { showToast } = useGame();
  const [reasonValue, setReasonValue] = useState<string>(
    REPORT_REASONS[0].value,
  );
  const [details, setDetails] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleClose = (): void => {
    if (isSubmitting) {
      return;
    }

    setErrorMessage(null);
    onClose();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    const selected =
      REPORT_REASONS.find((reason) => reason.value === reasonValue) ??
      REPORT_REASONS[0];
    const trimmedDetails = details.trim().slice(0, 900);
    const reason = trimmedDetails
      ? `${selected.label}: ${trimmedDetails}`
      : selected.label;

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await postJson<ReportResponse>("/api/reports", {
        targetCardId,
        targetUserId,
        reason,
      });
      showToast("Report submitted for review.", "success");
      setDetails("");
      setReasonValue(REPORT_REASONS[0].value);
      onClose();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not submit the report.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      eyebrow="Moderation"
      title="Report card"
      className="max-w-md"
    >
      <form onSubmit={handleSubmit} className="px-6 pb-6 sm:px-7 sm:pb-7">
        <p className="mt-1 truncate text-sm text-muted">{targetLabel}</p>

        <div className="mt-5">
          <label htmlFor="report-reason" className="text-xs font-medium text-ink">
            Reason
          </label>
          <select
            id="report-reason"
            value={reasonValue}
            onChange={(event) => setReasonValue(event.target.value)}
            className={`h-10 ${INPUT_STYLES}`}
          >
            {REPORT_REASONS.map((reason) => (
              <option key={reason.value} value={reason.value}>
                {reason.label}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4">
          <label htmlFor="report-details" className="text-xs font-medium text-ink">
            Details <span className="font-normal text-muted">(optional)</span>
          </label>
          <textarea
            id="report-details"
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            rows={3}
            maxLength={900}
            placeholder="Anything that helps a moderator."
            className={`${INPUT_STYLES} resize-none py-2.5`}
          />
        </div>

        {errorMessage ? (
          <p
            role="alert"
            className="mt-3 rounded-lg bg-trade-soft px-3 py-2.5 text-xs leading-relaxed text-trade"
          >
            {errorMessage}
          </p>
        ) : null}

        <Button type="submit" size="lg" className="mt-5 w-full" disabled={isSubmitting}>
          {isSubmitting ? "Submitting…" : "Submit report"}
        </Button>
      </form>
    </Modal>
  );
}
