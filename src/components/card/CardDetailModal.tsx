"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeftRight,
  Ban,
  Flag,
  Rotate3D,
  RotateCcw,
  Share2,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

import { TradingCard } from "@/components/card/TradingCard";
import { FINISH_ICONS } from "@/components/card/finishIcons";
import { useGame } from "@/components/providers/GameProvider";
import { ReportModal } from "@/components/social/ReportModal";
import { useModalDismiss } from "@/hooks/useModalDismiss";
import { postJson } from "@/lib/api-client";
import { getCaptureTypeLabel, getEditionLabel } from "@/lib/card";
import {
  clampCardAngle,
  getCardStageShadow,
  isBackFaceVisible,
  nearestCardFaceAngle,
} from "@/lib/card-inspect";
import { FINISH_META, RECYCLE_TICKET_PAYOUTS } from "@/lib/constants";
import { exportCardAsPng } from "@/lib/share/exportCardPng";
import { cn, formatSlotNumber } from "@/lib/utils";
import type { BlockResponse } from "@/types/api";
import type { CardWithArtwork } from "@/types/game";

const INITIAL_ROTATE_X = 5;
const INITIAL_ROTATE_Y = -14;
const DRAG_MOVE_THRESHOLD_PX = 5;
const DRAG_YAW_PER_PX = 0.7;
const DRAG_PITCH_PER_PX = 0.42;
const KEYBOARD_YAW_STEP = 10;
const KEYBOARD_PITCH_STEP = 6;
const MAX_PITCH_DEGREES = 55;

function StateSwitch({ active }: { active: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative h-5 w-9 shrink-0 rounded-full border transition-colors duration-200",
        active ? "border-accent bg-accent" : "border-line-strong bg-transparent",
      )}
    >
      <span
        className={cn(
          "absolute left-0 top-1/2 size-3.5 -translate-y-1/2 rounded-full transition-transform duration-200",
          active
            ? "translate-x-[17px] bg-[#111214]"
            : "translate-x-[3px] bg-muted",
        )}
      />
    </span>
  );
}

interface CardActionRowProps {
  label: string;
  description: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  trailing?: ReactNode;
}

function CardActionRow({
  label,
  description,
  onClick,
  active,
  disabled = false,
  trailing,
}: CardActionRowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={cn(
        "flex w-full items-center justify-between gap-4 py-3.5 text-left transition-opacity",
        disabled ? "cursor-not-allowed opacity-40" : "hover:opacity-65",
      )}
    >
      <span className="min-w-0">
        <span className="block text-[13px] font-medium text-ink">{label}</span>
        <span className="mt-0.5 block text-xs leading-snug text-muted">
          {description}
        </span>
      </span>
      {trailing}
    </button>
  );
}

function CardDetailContent({ card }: { card: CardWithArtwork }) {
  const {
    userId,
    cards,
    wishlistArtworkIds,
    closeCard,
    toggleForTrade,
    toggleWishlist,
    togglePinToWall,
    recycleCard,
    showToast,
  } = useGame();
  const [rotation, setRotation] = useState({
    x: INITIAL_ROTATE_X,
    y: INITIAL_ROTATE_Y,
  });
  const [isDragging, setIsDragging] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isBlocking, setIsBlocking] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    baseX: number;
    baseY: number;
    moved: boolean;
  } | null>(null);

  const { artwork } = card;
  const isOwned = card.ownerId === userId;
  const isWishlisted = wishlistArtworkIds.includes(artwork.id);
  const duplicateCount = cards.filter(
    (candidate) => candidate.artworkId === artwork.id,
  ).length;
  const canRecycle = isOwned && duplicateCount > 1;
  const FinishIcon = FINISH_ICONS[card.finish];
  const finishMeta = FINISH_META[card.finish];
  const isFlipped = isBackFaceVisible(rotation.y);
  const stageShadow = getCardStageShadow(rotation.x, rotation.y);

  const resetToFace = (back: boolean): void => {
    setRotation((current) => ({
      x: 0,
      y: nearestCardFaceAngle(current.y, back ? 180 : 0),
    }));
  };

  const flipCard = (): void => {
    setRotation((current) => ({
      x: 0,
      y: nearestCardFaceAngle(
        current.y,
        isBackFaceVisible(current.y) ? 0 : 180,
      ),
    }));
  };

  const resetView = (): void => {
    setRotation((current) => ({
      x: 0,
      y: nearestCardFaceAngle(current.y, 0),
    }));
  };

  const handleStagePointerDown = (
    event: PointerEvent<HTMLDivElement>,
  ): void => {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      baseX: rotation.x,
      baseY: rotation.y,
      moved: false,
    };
    setIsDragging(true);
  };

  const handleStagePointerMove = (
    event: PointerEvent<HTMLDivElement>,
  ): void => {
    const drag = dragRef.current;

    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;

    if (
      !drag.moved &&
      Math.hypot(dx, dy) > DRAG_MOVE_THRESHOLD_PX
    ) {
      drag.moved = true;
    }

    if (!drag.moved) {
      return;
    }

    setRotation({
      x: clampCardAngle(
        drag.baseX - dy * DRAG_PITCH_PER_PX,
        -MAX_PITCH_DEGREES,
        MAX_PITCH_DEGREES,
      ),
      y: drag.baseY + dx * DRAG_YAW_PER_PX,
    });
  };

  const finishStageDrag = (
    event: PointerEvent<HTMLDivElement>,
    cancelled: boolean,
  ): void => {
    const drag = dragRef.current;

    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }

    dragRef.current = null;
    setIsDragging(false);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (!cancelled && !drag.moved) {
      flipCard();
    }
  };

  const handleStageKeyDown = (
    event: KeyboardEvent<HTMLDivElement>,
  ): void => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      flipCard();
      return;
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setRotation((current) => ({
        ...current,
        y: current.y - KEYBOARD_YAW_STEP,
      }));
      return;
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      setRotation((current) => ({
        ...current,
        y: current.y + KEYBOARD_YAW_STEP,
      }));
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setRotation((current) => ({
        ...current,
        x: clampCardAngle(
          current.x + KEYBOARD_PITCH_STEP,
          -MAX_PITCH_DEGREES,
          MAX_PITCH_DEGREES,
        ),
      }));
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setRotation((current) => ({
        ...current,
        x: clampCardAngle(
          current.x - KEYBOARD_PITCH_STEP,
          -MAX_PITCH_DEGREES,
          MAX_PITCH_DEGREES,
        ),
      }));
    }
  };

  const handleExportPng = async (): Promise<void> => {
    if (!cardRef.current || isExporting) {
      return;
    }

    setIsExporting(true);

    try {
      await exportCardAsPng(
        cardRef.current,
        isFlipped ? "back" : "front",
        artwork.title,
      );
      showToast("Card saved as PNG.", "success");
    } catch (error) {
      console.error(
        "PNG export failed:",
        error instanceof Error ? error.message : "unknown error",
      );
      showToast("Could not export the card. Please try again.", "error");
    } finally {
      setIsExporting(false);
    }
  };

  const handleBlockCollector = async (): Promise<void> => {
    if (isBlocking || isOwned) {
      return;
    }

    setIsBlocking(true);

    try {
      await postJson<BlockResponse>("/api/blocks", {
        targetUserId: card.ownerId,
      });
      showToast(`Blocked @${card.ownerHandle}.`, "success");
    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : "Could not block this collector.",
        "error",
      );
    } finally {
      setIsBlocking(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="card-detail-title"
      className="relative w-full max-w-5xl rounded-[20px] border border-line bg-bg shadow-[0_30px_90px_-28px_rgba(0,0,0,0.55)]"
    >
      <div className="flex items-center justify-between gap-4 px-5 pt-5 sm:px-8 sm:pt-7 lg:px-10">
        <p className="eyebrow">Card record</p>
        <button
          type="button"
          onClick={closeCard}
          aria-label="Close card record"
          className="-mr-1 flex size-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-sunken hover:text-ink"
        >
          <X size={18} strokeWidth={1.7} aria-hidden="true" />
        </button>
      </div>

      <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-[minmax(0,350px)_minmax(0,1fr)] lg:gap-12 lg:p-10 lg:pt-5">
        <div className="mx-auto w-full max-w-[340px] lg:max-w-none">
          <div
            role="group"
            aria-roledescription="3D card preview"
            aria-label={`${artwork.title}. Drag or use arrow keys to rotate, press Enter or Space to flip, and tap to flip.`}
            tabIndex={0}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={(event) => finishStageDrag(event, false)}
            onPointerCancel={(event) => finishStageDrag(event, true)}
            onKeyDown={handleStageKeyDown}
            className={cn(
              "card-inspector relative mx-auto w-full touch-none select-none rounded-[18px] outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-bg",
              isDragging ? "cursor-grabbing" : "cursor-grab",
            )}
          >
            <span
              aria-hidden="true"
              className="card-inspector__shadow"
              style={{
                opacity: stageShadow.opacity,
                transform: `translate3d(${stageShadow.x.toFixed(2)}px, 0, 0) scaleX(${stageShadow.scale.toFixed(3)})`,
              }}
            />
            <div ref={cardRef} className="relative z-10">
              <TradingCard
                card={card}
                interactive={false}
                inspection={{
                  rotateX: rotation.x,
                  rotateY: rotation.y,
                  dragging: isDragging,
                }}
              />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-center gap-6">
            <button
              type="button"
              onClick={() => resetToFace(false)}
              aria-pressed={!isFlipped}
              className={cn(
                "pb-1 text-xs font-medium transition-colors",
                !isFlipped
                  ? "text-ink underline decoration-ink underline-offset-4"
                  : "text-muted hover:text-ink",
              )}
            >
              Front
            </button>
            <button
              type="button"
              onClick={() => resetToFace(true)}
              aria-pressed={isFlipped}
              className={cn(
                "pb-1 text-xs font-medium transition-colors",
                isFlipped
                  ? "text-ink underline decoration-ink underline-offset-4"
                  : "text-muted hover:text-ink",
              )}
            >
              Curator&apos;s Placard
            </button>
          </div>

          <div className="mt-2 flex items-center justify-center gap-3 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Rotate3D size={12} strokeWidth={1.7} aria-hidden="true" />
              Drag to rotate · tap to flip
            </span>
            <button
              type="button"
              onClick={resetView}
              aria-label="Reset card view"
              title="Reset view"
              className="inline-flex size-6 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-sunken hover:text-ink"
            >
              <RotateCcw size={11} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="min-w-0">
          <p className="eyebrow">
            {getCaptureTypeLabel(card.captureType)} ·{" "}
            {isOwned ? "In your binder" : `From @${card.ownerHandle}`}
          </p>
          <h2
            id="card-detail-title"
            className="mt-3 font-serif text-[2.25rem] leading-[1] tracking-[-0.02em] text-ink sm:text-[2.6rem]"
          >
            {artwork.title}
          </h2>
          <p className="mt-2.5 text-sm text-muted">
            {artwork.artist} <span className="mx-0.5">·</span>{" "}
            {artwork.dateLabel}
          </p>
          <p className="mt-1.5 break-words text-xs leading-relaxed text-muted">
            {artwork.medium} <span className="mx-0.5">·</span>{" "}
            {artwork.movement}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5 text-ink">
              <FinishIcon size={12} strokeWidth={1.8} aria-hidden="true" />
              {finishMeta.label}
            </span>
            <span className="font-mono text-[11px]">
              {getEditionLabel(card)}
            </span>
            {card.isVerifiedVisit ? (
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={12} strokeWidth={1.8} aria-hidden="true" />
                Verified Visit
              </span>
            ) : null}
            {card.isForTrade ? (
              <span className="text-trade">Up for trade</span>
            ) : null}
          </div>

          {!isOwned && card.isForTrade ? (
            <button
              type="button"
              onClick={() =>
                showToast("Open the Trade Builder from the Social tab to propose a trade.")
              }
              className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink text-sm font-medium text-bg transition-opacity hover:opacity-85"
            >
              <ArrowLeftRight size={15} strokeWidth={1.8} aria-hidden="true" />
              Propose a trade
            </button>
          ) : null}

          <div className="mt-5 divide-y divide-line border-y border-line">
            {isOwned ? (
              <>
                <CardActionRow
                  label="Pin to Gallery Wall"
                  description={
                    card.gallerySlot !== null
                      ? `Slot ${formatSlotNumber(card.gallerySlot + 1)}`
                      : "Not pinned"
                  }
                  active={card.gallerySlot !== null}
                  onClick={() => togglePinToWall(card.id)}
                  trailing={
                    <StateSwitch active={card.gallerySlot !== null} />
                  }
                />
                <CardActionRow
                  label="Mark Up for Trade"
                  description={
                    card.isForTrade ? "Listed for friends" : "Not listed"
                  }
                  active={card.isForTrade}
                  onClick={() => toggleForTrade(card.id)}
                  trailing={<StateSwitch active={card.isForTrade} />}
                />
              </>
            ) : null}

            <CardActionRow
              label="Add to Wishlist"
              description={
                isWishlisted ? "On your wishlist" : "Not on your wishlist"
              }
              active={isWishlisted}
              onClick={() => toggleWishlist(artwork.id)}
              trailing={<StateSwitch active={isWishlisted} />}
            />

            {isOwned ? (
              <CardActionRow
                label="Recycle Duplicate"
                description={canRecycle ? "Duplicate copy" : "No duplicate"}
                disabled={!canRecycle}
                onClick={() => recycleCard(card.id)}
                trailing={
                  <span className="shrink-0 font-mono text-[11px] text-muted">
                    +{RECYCLE_TICKET_PAYOUTS[card.finish]}
                  </span>
                }
              />
            ) : null}
          </div>

          <div className="mt-4 flex items-center gap-5">
            <button
              type="button"
              onClick={() => {
                void handleExportPng();
              }}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-ink disabled:opacity-40"
            >
              <Share2 size={13} strokeWidth={1.7} aria-hidden="true" />
              {isExporting ? "Exporting…" : "Share as PNG"}
            </button>
            <button
              type="button"
              onClick={() => setIsReportOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-trade"
            >
              <Flag size={13} strokeWidth={1.7} aria-hidden="true" />
              Report card
            </button>
            {!isOwned ? (
              <button
                type="button"
                onClick={() => {
                  void handleBlockCollector();
                }}
                disabled={isBlocking}
                className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-trade disabled:opacity-40"
              >
                <Ban size={13} strokeWidth={1.7} aria-hidden="true" />
                {isBlocking ? "Blocking…" : "Block"}
              </button>
            ) : null}
          </div>

          <ReportModal
            open={isReportOpen}
            onClose={() => setIsReportOpen(false)}
            targetCardId={card.id}
            targetUserId={isOwned ? null : card.ownerId}
            targetLabel={artwork.title}
          />
        </div>
      </div>
    </div>
  );
}

export function CardDetailModal() {
  const { activeCard, closeCard } = useGame();

  useModalDismiss(activeCard !== null, closeCard);

  if (typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <AnimatePresence>
      {activeCard ? (
        <motion.div
          key="card-detail"
          className="fixed inset-0 z-[80] overflow-y-auto"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={closeCard}
            className="fixed inset-0 h-full w-full cursor-default bg-black/65 backdrop-blur-sm"
          />
          <div className="relative flex min-h-full items-start justify-center px-3 py-5 sm:items-center sm:p-6">
            <motion.div
              className="relative z-10 w-full max-w-5xl"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.2 }}
            >
              <CardDetailContent key={activeCard.id} card={activeCard} />
            </motion.div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
