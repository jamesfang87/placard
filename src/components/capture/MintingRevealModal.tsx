"use client";

import { motion } from "framer-motion";

import { TradingCard } from "@/components/card/TradingCard";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { getEditionLabel } from "@/lib/card";
import { FINISH_META } from "@/lib/constants";
import type { CardWithArtwork } from "@/types/game";

interface MintingRevealModalProps {
  card: CardWithArtwork | null;
  verifiedVisit: boolean;
  onClose: () => void;
}

export function MintingRevealModal({
  card,
  verifiedVisit,
  onClose,
}: MintingRevealModalProps) {
  if (!card) {
    return null;
  }

  return (
    <Modal
      open
      onClose={onClose}
      eyebrow="Field Capture minted"
      title={card.artwork.title}
      className="max-w-xl"
    >
      <div className="px-6 pb-6 sm:px-7 sm:pb-7">
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="mx-auto mt-3 w-full max-w-[300px]"
        >
          <TradingCard card={card} />
        </motion.div>

        <div className="mt-5 flex items-baseline justify-between gap-4 text-xs text-muted">
          <span>{FINISH_META[card.finish].label}</span>
          <span className="font-mono">{getEditionLabel(card)}</span>
        </div>

        {verifiedVisit ? (
          <p className="mt-2 text-xs text-accent-strong">Verified Visit</p>
        ) : null}

        <Button size="lg" className="mt-5 w-full" onClick={onClose}>
          Done
        </Button>
      </div>
    </Modal>
  );
}
