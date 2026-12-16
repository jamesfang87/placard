"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { TradingCard } from "@/components/card/TradingCard";
import { useGame } from "@/components/providers/GameProvider";
import { ShopBoosterPack } from "@/components/shop/ShopBoosterPack";
import { useModalDismiss } from "@/hooks/useModalDismiss";
import {
  APP_NAME,
  APP_TAGLINE,
  FINISH_META,
  PACK_OPEN_ANIMATION_MS,
  PACK_SIZE,
} from "@/lib/constants";
import type { Artwork, CardWithArtwork, Collection, PackSource } from "@/types/game";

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

      <div className="relative mt-8 flex items-center justify-center">
        {!shouldReduceMotion ? (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute size-[340px] rounded-full"
            style={{
              background:
                "radial-gradient(circle, rgba(255,241,196,0.26) 0%, rgba(255,214,130,0.1) 38%, rgba(255,214,130,0) 68%)",
            }}
            animate={{ opacity: [0.5, 0.95, 0.5], scale: [0.92, 1.06, 0.92] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
          />
        ) : null}
        <motion.div
          className="relative"
          animate={shouldReduceMotion ? undefined : { y: [0, -6, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        >
          <ArchivePack reducedMotion={shouldReduceMotion} />
        </motion.div>
      </div>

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

interface OpeningPackProps {
  source: PackSource;
  shopPack: Collection | null;
  shopArtworks: Artwork[];
}

function OpeningPack({ source, shopPack, shopArtworks }: OpeningPackProps) {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const isShop = source.kind === "shop" && shopPack !== null;
  const duration = PACK_OPEN_ANIMATION_MS / 1000;

  return (
    <motion.div
      key="opening"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.16 }}
      className="flex flex-col items-center text-center"
    >
      <div className="relative flex min-h-[360px] items-center justify-center">
        {!shouldReduceMotion ? (
          <>
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute size-[390px] rounded-full"
              style={{
                background:
                  "radial-gradient(circle, rgba(255,244,204,0.7) 0%, rgba(255,220,138,0.26) 34%, rgba(255,220,138,0) 68%)",
              }}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{
                opacity: [0, 0.95, 0.8, 0.2],
                scale: [0.5, 1.02, 1.32, 1.62],
              }}
              transition={{
                duration,
                times: [0, 0.28, 0.7, 1],
                ease: "easeOut",
              }}
            />
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute size-[320px] rounded-full"
              style={{
                background:
                  "conic-gradient(from 0deg, transparent 0deg, rgba(255,244,214,0.28) 12deg, transparent 24deg, transparent 48deg, rgba(255,244,214,0.22) 60deg, transparent 72deg, transparent 96deg, rgba(255,244,214,0.24) 108deg, transparent 120deg, transparent 144deg, rgba(255,244,214,0.2) 156deg, transparent 168deg, transparent 192deg, rgba(255,244,214,0.24) 204deg, transparent 216deg, transparent 240deg, rgba(255,244,214,0.2) 252deg, transparent 264deg, transparent 288deg, rgba(255,244,214,0.24) 300deg, transparent 312deg, transparent 336deg, rgba(255,244,214,0.2) 348deg, transparent 360deg)",
              }}
              initial={{ opacity: 0, scale: 0.65, rotate: 0 }}
              animate={{ opacity: [0, 0.85, 0], scale: [0.65, 1.15, 1.45], rotate: 35 }}
              transition={{ duration, times: [0, 0.56, 1], ease: "easeOut" }}
            />
          </>
        ) : null}

        <motion.div
          className="relative z-10"
          initial={{ y: 0, scale: 0.92, rotateY: -10 }}
          animate={
            shouldReduceMotion
              ? { scale: 1, rotateY: 0 }
              : {
                  y: [0, -6, -3, -16, -34],
                  scale: [0.92, 1.02, 1, 1.09, 1.16],
                  rotate: [0, -2.5, 2.5, -1.5, 0],
                  rotateY: [-10, -3, 7, -2, 0],
                  opacity: [1, 1, 1, 0.95, 0],
                }
          }
          transition={{
            duration,
            times: [0, 0.22, 0.46, 0.76, 1],
            ease: "easeInOut",
          }}
        >
          {isShop ? (
            <div className="w-[276px]">
              <ShopBoosterPack pack={shopPack} artworks={shopArtworks} />
            </div>
          ) : (
            <ArchivePack reducedMotion={shouldReduceMotion} />
          )}
        </motion.div>

        {!shouldReduceMotion ? (
          <>
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute size-[190px] rounded-full border border-white/45"
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{
                opacity: [0, 0.65, 0],
                scale: [0.4, 1.75, 2.35],
              }}
              transition={{ duration, times: [0, 0.52, 1], ease: "easeOut" }}
            />
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute z-20 size-[340px] rounded-full bg-white"
              initial={{ opacity: 0, scale: 0.3 }}
              animate={{
                opacity: [0, 0, 0.82, 0],
                scale: [0.3, 0.5, 1.0, 1.5],
              }}
              transition={{ duration, times: [0, 0.72, 0.86, 1], ease: "easeOut" }}
            />
          </>
        ) : null}
      </div>

      <motion.p
        className="mt-2 font-serif text-2xl italic"
        style={{ color: OVERLAY_TEXT }}
        animate={shouldReduceMotion ? undefined : { opacity: [0.45, 1, 0.45] }}
        transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
      >
        Opening {isShop ? shopPack.name : "the Daily Archive"}…
      </motion.p>
    </motion.div>
  );
}

function RevealedPack({
  cards,
  newCardIds,
  source,
  onClose,
  onOpenCard,
}: {
  cards: CardWithArtwork[];
  newCardIds: string[];
  source: PackSource;
  onClose: () => void;
  onOpenCard: (cardId: string) => void;
}) {
  const newCardIdSet = new Set(newCardIds);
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
      transition={{ duration: 0.22 }}
      className="flex w-full max-w-4xl flex-col items-center text-center"
    >
      <motion.p
        className="eyebrow"
        style={{ color: OVERLAY_FAINT }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
      >
        {eyebrow}
      </motion.p>
      <motion.h2
        id="pack-modal-title"
        className="mt-3 font-serif text-4xl leading-none tracking-[-0.02em] sm:text-5xl"
        style={{ color: OVERLAY_TEXT }}
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
      >
        Three works, <em className="font-medium italic">unsealed.</em>
      </motion.h2>
      <motion.p
        className="mt-3 text-xs"
        style={{ color: OVERLAY_MUTED }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3, delay: 0.12 }}
      >
        Tap a card to inspect it in 3D.
      </motion.p>
      <div className="mt-6 grid w-full grid-cols-1 gap-7 sm:grid-cols-3 sm:gap-5">
        {cards.map((card, index) => (
          <motion.div
            key={card.id}
            initial={{
              opacity: 0,
              y: 46,
              scale: 0.84,
              rotateY: -16,
            }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              rotateY: 0,
            }}
            transition={{
              type: "spring",
              stiffness: 190,
              damping: 20,
              mass: 0.8,
              delay: 0.08 + index * 0.13,
            }}
            style={{ transformPerspective: 900 }}
            className="mx-auto w-full max-w-[224px]"
          >
            <div className="relative">
              <TradingCard card={card} onActivate={() => onOpenCard(card.id)} />
              {newCardIdSet.has(card.id) ? (
                <span
                  aria-label="New card"
                  className="new-badge pointer-events-none absolute bottom-2 right-2 z-30 inline-flex items-center justify-center rounded-[3px] px-2.5 py-1.5"
                >
                  <Sparkles
                    aria-hidden="true"
                    className="new-badge__spark new-badge__spark--one"
                    size={11}
                    strokeWidth={1.8}
                  />
                  <span className="new-badge__text">new</span>
                  <Sparkles
                    aria-hidden="true"
                    className="new-badge__spark new-badge__spark--two"
                    size={8}
                    strokeWidth={2}
                  />
                </span>
              ) : null}
            </div>
            <motion.p
              className="mt-3 font-mono text-[10px] uppercase tracking-[0.16em]"
              style={{ color: OVERLAY_MUTED }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3, delay: 0.34 + index * 0.13 }}
            >
              {FINISH_META[card.finish].label}
            </motion.p>
          </motion.div>
        ))}
      </div>

      <motion.div
        className="mt-8 flex flex-col items-center gap-3"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.38 }}
      >
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-11 items-center justify-center rounded-full border border-white/25 px-6 text-sm font-medium text-[#F2F2F2] transition-colors hover:border-white/50 hover:bg-white/5"
        >
          Return to the lobby
        </button>
      </motion.div>
    </motion.div>
  );
}

function PackModalSession({
  cards,
  newCardIds,
  source,
  onClose,
}: {
  cards: CardWithArtwork[];
  newCardIds: string[];
  source: PackSource;
  onClose: () => void;
}) {
  const { openCard, collections, artworks } = useGame();
  const shouldReduceMotion = useReducedMotion() ?? false;
  const [stage, setStage] = useState<PackStage>(
    source.kind === "shop" ? "opening" : "sealed",
  );
  const openTimerRef = useRef<number | null>(null);

  const shopPack =
    source.kind === "shop"
      ? (collections.find((collection) => collection.name === source.name) ??
        null)
      : null;
  const artworkById = new Map(
    artworks.map((artwork) => [artwork.id, artwork]),
  );
  const shopArtworks = shopPack
    ? shopPack.artworkIds
        .map((artworkId) => artworkById.get(artworkId))
        .filter((artwork): artwork is Artwork => artwork !== undefined)
    : [];

  useEffect(() => {
    return () => {
      if (openTimerRef.current !== null) {
        window.clearTimeout(openTimerRef.current);
      }
    };
  }, []);

  const scheduleReveal = useCallback((delayMs: number): void => {
    if (openTimerRef.current !== null) {
      return;
    }

    openTimerRef.current = window.setTimeout(() => {
      setStage("revealed");
      openTimerRef.current = null;
    }, delayMs);
  }, []);

  useEffect(() => {
    if (stage === "opening") {
      scheduleReveal(shouldReduceMotion ? 100 : PACK_OPEN_ANIMATION_MS);
    }
  }, [scheduleReveal, shouldReduceMotion, stage]);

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
          {stage === "opening" ? (
            <OpeningPack
              source={source}
              shopPack={shopPack}
              shopArtworks={shopArtworks}
            />
          ) : null}
          {stage === "revealed" ? (
            <RevealedPack
              cards={cards}
              newCardIds={newCardIds}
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
  const { isPackOpen, closePack, packCards, packNewCardIds, packSource } =
    useGame();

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
          newCardIds={packNewCardIds}
          source={packSource}
          onClose={closePack}
        />
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
