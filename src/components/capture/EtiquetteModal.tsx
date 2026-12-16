"use client";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

interface EtiquetteModalProps {
  open: boolean;
  onDismiss: () => void;
  onAcknowledge: () => void;
}

const ETIQUETTE_RULES = [
  {
    title: "No flash, ever",
    description:
      "Flash can damage light-sensitive works and breaks the atmosphere for everyone around you.",
  },
  {
    title: "Follow the room's rules",
    description:
      "If a sign or guard asks for phones away, pocket yours. Stay behind barriers and ropes.",
  },
  {
    title: "Frame only the artwork",
    description:
      "Leave visitors, gallery labels, and walls out of the shot. Crop before you capture.",
  },
];

export function EtiquetteModal({
  open,
  onDismiss,
  onAcknowledge,
}: EtiquetteModalProps) {
  return (
    <Modal
      open={open}
      onClose={onDismiss}
      eyebrow="Before you capture"
      title="A quiet word in the gallery."
    >
      <div className="px-6 pb-6 sm:px-7 sm:pb-7">
        <p className="mt-1 text-sm leading-relaxed text-muted">
          Placard is played in real museums, so we keep one promise: look with
          care, leave no trace.
        </p>

        <ul className="mt-5 divide-y divide-line border-y border-line">
          {ETIQUETTE_RULES.map((rule) => (
            <li key={rule.title} className="py-3.5">
              <p className="text-[13px] font-medium text-ink">{rule.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {rule.description}
              </p>
            </li>
          ))}
        </ul>

        <p className="mt-4 text-[11px] leading-relaxed text-muted">
          We show this reminder once. You can reopen it any time from the
          Capture page.
        </p>

        <Button size="lg" className="mt-5 w-full" onClick={onAcknowledge}>
          I&apos;ll be mindful
        </Button>
        <button
          type="button"
          onClick={onDismiss}
          className="mt-2 w-full rounded-full py-2 text-xs font-medium text-muted transition-colors hover:text-ink"
        >
          Not right now
        </button>
      </div>
    </Modal>
  );
}
