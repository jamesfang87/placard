"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { TradingCard } from "@/components/card/TradingCard";
import { useGame } from "@/components/providers/GameProvider";
import { useModalDismiss } from "@/hooks/useModalDismiss";
import {
  APP_NAME,
  APP_TAGLINE,
  FINISH_META,
  PACK_OPEN_ANIMATION_MS,
  PACK_SIZE,
} from "@/lib/constants";
import type { CardWithArtwork, PackSource } from "@/types/game";

type PackStage = "sealed" | "opening" | "revealed";

const OVERLAY_TEXT = "#F2F2F2";
const OVERLAY_MUTED = "#A3A3A3";
const OVERLAY_FAINT = "#787878";

function ArchivePack({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <div className="relative w-[208px]">
      <div className="pack-crimp h-3.5 w-full rounded-t-md" />
      <div className="relative h-[292px] w-full overflow-hidden rounded-[5px] border border-white/20 bg-[#171717] shadow-[0_30px_60px_-24px_rgba(0,0,0,0.8)]">
        <div className="absolute inset-4 rounded-[2px] border border-white/15" />
        <div className="absolute inset-0 flex flex-col items-center justify-between px-7 py-9">
          <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-white/45">
            {APP_NAME} · No. 001
          </p>
          <div className="flex flex-col items-center">
            <Sparkles size={22} strokeWidth={1.4} className="text-white/70" aria-hidden="true" />
            <p className="mt-5 font-serif text-[32px] leading-[0.94] tracking-[-0.01em] text-[#F2F2F2]">
              The Daily
              <br />
              Archive
            </p>
            <p className="mt-3 font-mono text-[8px] uppercase tracking-[0.26em] text-white/40">
              {PACK_SIZE} works · CC0
            </p>
          </div>
          <p className="font-serif text-sm italic text-white/45">
            {APP_TAGLINE}
          </p>
        </div>
        {!reducedMotion ? (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/10 to-transparent"
            animate={{ x: [-120, 280] }}
            transition={{
              duration: 4.2,
              repeat: Infinity,
              ease: "easeInOut",
              repeatDelay: 1.4,
            }}
          />
        ) : null}
      </div>
      <div className="pack-crimp h-3.5 w-full rounded-b-md" />
    </div>
  );
}

function SealedPack({ onOpen }: { onOpen: () => void }) {
  const shouldReduceMotion = useReducedMotion() ?? false;

  return (
    <motion.div
      key="sealed"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.22 }}
      className="flex w-full max-w-md flex-col items-center text-center"
    >
      <p className="eyebrow" style={{ color: OVERLAY_FAINT }}>
        The Daily Archive
      </p>
      <h2
        id="pack-modal-title"
        className="mt-3 font-serif text-4xl leading-[0.98] tracking-[-0.02em] sm:text-5xl"
        style={{ color: OVERLAY_TEXT }}
      >
        A sealed packet,
        <br />
        <em className="font-medium italic">just for you.</em>
      </h2>
      <p
        className="mt-3 max-w-sm text-sm leading-relaxed"
        style={{ color: OVERLAY_MUTED }}
      >
        {PACK_SIZE} public-domain works from the museum archive.
      </p>

      <motion.div
        className="mt-8"
        animate={shouldReduceMotion ? undefined : { y: [0, -6, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
      >
        <ArchivePack reducedMotion={shouldReduceMotion} />
      </motion.div>

      <button
        type="button"
        onClick={onOpen}
        className="mt-8 inline-flex h-11 items-center justify-center rounded-full bg-[#F2F2F2] px-6 text-sm font-medium text-[#111111] transition-colors hover:bg-white"
      >
        Break the seal
      </button>
    </motion.div>
  );
}

function OpeningPack() {
  const shouldReduceMotion = useReducedMotion() ?? false;

  return (
    <motion.div
      key="opening"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.2 }}
      className="flex flex-col items-center text-center"
    >
      <motion.div
        animate={
          shouldReduceMotion
            ? undefined
            : {
                rotate: [0, -4, 4, -3, 3, -1, 0],
                scale: [1, 1.02, 1.02, 1.05, 1.04, 1.08],
              }
        }
        transition={{
          duration: PACK_OPEN_ANIMATION_MS / 1000,
          ease: "easeInOut",
        }}
      >
        <ArchivePack reducedMotion />
      </motion.div>
      <motion.p
        className="mt-8 font-serif text-2xl italic"
        style={{ color: OVERLAY_TEXT }}
        animate={shouldReduceMotion ? undefined : { opacity: [0.45, 1, 0.45] }}
        transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
      >
        Breaking the seal…
      </motion.p>
    </motion.div>
  );
}

function RevealedPack({
  cards,
  source,
  onClose,
  onOpenCard,
}: {
  cards: CardWithArtwork[];
  source: PackSource;
  onClose: () => void;
  onOpenCard: (cardId: string) => void;
}) {
  const eyebrow =
    source.kind === "shop"
      ? `${source.name} · focused pack`
      : "Archive draw · preview";

  return (
    <motion.div
      key="revealed"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.25 }}
      className="flex w-full max-w-4xl flex-col items-center text-center"
    >
      <p className="eyebrow" style={{ color: OVERLAY_FAINT }}>
        {eyebrow}
      </p>
      <h2
        id="pack-modal-title"
        className="mt-3 font-serif text-4xl leading-none tracking-[-0.02em] sm:text-5xl"
        style={{ color: OVERLAY_TEXT }}
      >
        Three works, <em className="font-medium italic">unsealed.</em>
      </h2>
      <p className="mt-3 text-xs" style={{ color: OVERLAY_MUTED }}>
        Tap a card to inspect it in 3D.
      </p>
      <div className="mt-6 grid w-full grid-cols-1 gap-7 sm:grid-cols-3 sm:gap-5">
        {cards.map((card, index) => (
          <motion.div
            key={card.id}
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.4,
              ease: "easeOut",
              delay: 0.12 + index * 0.1,
            }}
            className="mx-auto w-full max-w-[224px]"
          >
            <TradingCard card={card} onActivate={() => onOpenCard(card.id)} />
            <p
              className="mt-3 font-mono text-[10px] uppercase tracking-[0.16em]"
              style={{ color: OVERLAY_MUTED }}
            >
              {FINISH_META[card.finish].label}
            </p>
          </motion.div>
        ))}
      </div>

      <div className="mt-8 flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-11 items-center justify-center rounded-full border border-white/25 px-6 text-sm font-medium text-[#F2F2F2] transition-colors hover:border-white/50 hover:bg-white/5"
        >
          Return to the lobby
        </button>
      </div>
    </motion.div>
  );
}

function PackModalSession({
  cards,
  source,
  onClose,
}: {
  cards: CardWithArtwork[];
  source: PackSource;
  onClose: () => void;
}) {
  const { openCard } = useGame();
  const [stage, setStage] = useState<PackStage>(
    source.kind === "shop" ? "revealed" : "sealed",
  );
  const openTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (openTimerRef.current !== null) {
        window.clearTimeout(openTimerRef.current);
      }
    };
  }, []);

  const handleDismiss = useCallback((): void => {
    if (stage === "opening") {
      return;
    }

    onClose();
  }, [onClose, stage]);

  useModalDismiss(true, handleDismiss);

  const handleBreakSeal = (): void => {
    if (stage !== "sealed") {
      return;
    }

    setStage("opening");
    openTimerRef.current = window.setTimeout(() => {
      setStage("revealed");
      openTimerRef.current = null;
    }, PACK_OPEN_ANIMATION_MS);
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pack-modal-title"
      className="fixed inset-0 z-[75] overflow-y-auto"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-black/85 backdrop-blur-sm"
      />
      <div className="relative flex min-h-full flex-col items-center justify-center px-4 py-12 sm:px-6">
        {stage !== "opening" ? (
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Close pack"
            className="absolute right-4 top-4 z-20 flex size-10 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white sm:right-6 sm:top-6"
          >
            <X size={18} strokeWidth={1.7} aria-hidden="true" />
          </button>
        ) : null}

        <AnimatePresence mode="wait">
          {stage === "sealed" ? <SealedPack onOpen={handleBreakSeal} /> : null}
          {stage === "opening" ? <OpeningPack /> : null}
          {stage === "revealed" ? (
            <RevealedPack
              cards={cards}
              source={source}
              onClose={handleDismiss}
              onOpenCard={openCard}
            />
          ) : null}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

export function PackOpeningModal() {
  const { isPackOpen, closePack, packCards, packSource } = useGame();

  if (typeof document === "undefined") {
    return null;
  }

  const sessionKey = `${packSource.kind}-${
    packCards.map((card) => card.id).join("|") || "empty"
  }`;

  return createPortal(
    <AnimatePresence>
      {isPackOpen ? (
        <PackModalSession
          key={sessionKey}
          cards={packCards}
          source={packSource}
          onClose={closePack}
        />
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
