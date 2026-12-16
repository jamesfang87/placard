"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ShieldCheck } from "lucide-react";
import Image from "next/image";
import { useState, type KeyboardEvent, type PointerEvent } from "react";

import { CardBack } from "@/components/card/CardBack";
import { FinishOverlay } from "@/components/card/FinishOverlay";
import { FINISH_ICONS } from "@/components/card/finishIcons";
import { getCaptureTypeLabel, getCardImageUrl, getEditionLabel } from "@/lib/card";
import {
  getCardFaceInspectionStyle,
  isBackFaceVisible,
  type CardInspectionState,
} from "@/lib/card-inspect";
import {
  CARD_SWIPE_DISTANCE_PX,
  CARD_SWIPE_VELOCITY,
  FINISH_META,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { CardWithArtwork } from "@/types/game";

interface TradingCardProps {
  card: CardWithArtwork;
  flipped?: boolean;
  onFlipChange?: (flipped: boolean) => void;
  initialFlipped?: boolean;
  interactive?: boolean;
  onActivate?: () => void;
  inspection?: CardInspectionState;
  variant?: "full" | "lite";
  className?: string;
}

function CardFrontContent({
  card,
  isLite,
}: {
  card: CardWithArtwork;
  isLite: boolean;
}) {
  const { artwork } = card;
  const finishMeta = FINISH_META[card.finish];
  const RarityIcon = FINISH_ICONS[card.finish];

  return (
    <>
      <header className="tc-front__header">
        <span className="tc-kicker">{getCaptureTypeLabel(card.captureType)}</span>
        <span className="tc-rarity">
          <RarityIcon
            className="tc-rarity__icon"
            strokeWidth={1.8}
            aria-hidden="true"
          />
          {finishMeta.rarityLabel}
        </span>
      </header>

      <div className="tc-art">
        <Image
          src={getCardImageUrl(card)}
          alt={`${artwork.title} by ${artwork.artist}`}
          fill
          draggable={false}
          loading={isLite ? "lazy" : undefined}
          sizes={
            isLite
              ? "(max-width: 639px) 48vw, (max-width: 1023px) 30vw, 220px"
              : "(max-width: 640px) 50vw, 360px"
          }
          className="tc-art__image"
          style={{
            objectPosition: artwork.imagePosition ?? "50% 50%",
          }}
        />
        <span className="tc-art__glass" aria-hidden="true" />
        {card.isVerifiedVisit ? (
          <span className="tc-art__verified">
            <ShieldCheck
              className="tc-art__verified-icon"
              strokeWidth={2}
              aria-hidden="true"
            />
            Verified visit
          </span>
        ) : null}
      </div>

      <footer className="tc-front__caption">
        <h3 className="tc-title tc-title--front">{artwork.title}</h3>
        <p className="tc-artist">{artwork.artist}</p>
        <div className="tc-front__foot">
          <span className="tc-edition">{getEditionLabel(card)}</span>
          <span className="tc-museum">{artwork.museumShortName}</span>
        </div>
      </footer>
    </>
  );
}

function LiteTradingCard({
  card,
  interactive,
  onActivate,
  className,
}: {
  card: CardWithArtwork;
  interactive: boolean;
  onActivate?: () => void;
  className?: string;
}) {
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (!interactive || (event.key !== "Enter" && event.key !== " ")) {
      return;
    }

    event.preventDefault();
    onActivate?.();
  };

  return (
    <div
      className={cn("trading-card is-lite", className)}
      data-finish={card.finish}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={
        onActivate
          ? `Open full record for ${card.artwork.title} by ${card.artwork.artist}.`
          : `${card.artwork.title} by ${card.artwork.artist}.`
      }
      onClick={
        interactive
          ? () => {
              onActivate?.();
            }
          : undefined
      }
      onKeyDown={interactive ? handleKeyDown : undefined}
    >
      <div className="trading-card__inner">
        <div className="trading-card__face trading-card__face--front">
          <div className="trading-card__rim">
            <div className="trading-card__panel tc-front">
              <CardFrontContent card={card} isLite />
            </div>
          </div>
          <FinishOverlay finish={card.finish} />
        </div>
      </div>
    </div>
  );
}

function FullTradingCard({
  card,
  flipped,
  onFlipChange,
  initialFlipped = false,
  interactive = true,
  onActivate,
  inspection,
  className,
}: TradingCardProps) {
  const [internalFlipped, setInternalFlipped] = useState(initialFlipped);
  const shouldReduceMotion = useReducedMotion();
  const isControlled = flipped !== undefined;
  const isFlipped = isControlled ? flipped : internalFlipped;
  const isInspect = inspection !== undefined;
  const isFlipMode = interactive && !isInspect && !onActivate;
  const displayedBack = isInspect
    ? isBackFaceVisible(inspection.rotateY)
    : isFlipped;
  const { artwork } = card;

  const updateFlipped = (nextFlipped: boolean): void => {
    if (!isControlled) {
      setInternalFlipped(nextFlipped);
    }

    onFlipChange?.(nextFlipped);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (!interactive || isInspect || (event.key !== "Enter" && event.key !== " ")) {
      return;
    }

    event.preventDefault();

    if (onActivate) {
      onActivate();
      return;
    }

    updateFlipped(!isFlipped);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.pointerType === "touch") {
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    const xPercent = ((event.clientX - bounds.left) / bounds.width) * 100;
    const yPercent = ((event.clientY - bounds.top) / bounds.height) * 100;

    event.currentTarget.style.setProperty("--glare-x", `${xPercent}%`);
    event.currentTarget.style.setProperty("--glare-y", `${yPercent}%`);
  };

  const handlePointerLeave = (event: PointerEvent<HTMLDivElement>): void => {
    event.currentTarget.style.setProperty("--glare-x", "50%");
    event.currentTarget.style.setProperty("--glare-y", "20%");
  };

  const flipTransition = shouldReduceMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 130, damping: 19, mass: 0.95 };

  const ariaLabel = isInspect
    ? `${artwork.title} by ${artwork.artist}. ${
        displayedBack ? "Curator's placard" : "Front"
      } view.`
    : onActivate
      ? `Open full record for ${artwork.title} by ${artwork.artist}.`
      : interactive
        ? `${artwork.title} by ${artwork.artist}. ${
            isFlipped ? "Showing the curator's placard." : "Showing the front."
          } Activate to flip.`
        : undefined;

  const frontFace = (
    <div
      className="trading-card__face trading-card__face--front"
      aria-hidden={displayedBack}
      style={
        isInspect
          ? getCardFaceInspectionStyle(0, inspection.rotateX, inspection.rotateY)
          : undefined
      }
    >
      <div className="trading-card__rim">
        <div className="trading-card__panel tc-front">
          <CardFrontContent card={card} isLite={false} />
        </div>
      </div>
      <FinishOverlay finish={card.finish} />
    </div>
  );

  const backFace = (
    <div
      className="trading-card__face trading-card__face--back"
      aria-hidden={!displayedBack}
      style={
        isInspect
          ? getCardFaceInspectionStyle(180, inspection.rotateX, inspection.rotateY)
          : undefined
      }
    >
      <div className="trading-card__rim">
        <div className="trading-card__panel">
          <CardBack card={card} />
        </div>
      </div>
      <FinishOverlay finish={card.finish} />
    </div>
  );

  return (
    <div
      className={cn(
        "trading-card",
        isInspect && "is-inspecting",
        inspection?.dragging && "is-dragging",
        className,
      )}
      data-finish={card.finish}
      role={isInspect ? "img" : interactive ? "button" : undefined}
      tabIndex={interactive && !isInspect ? 0 : undefined}
      aria-label={ariaLabel}
      onKeyDown={interactive && !isInspect ? handleKeyDown : undefined}
      onPointerMove={interactive && !isInspect ? handlePointerMove : undefined}
      onPointerLeave={interactive && !isInspect ? handlePointerLeave : undefined}
    >
      {isInspect ? (
        <div
          className="trading-card__inner"
          style={{
            transform: `rotateX(${inspection.rotateX}deg) rotateY(${inspection.rotateY}deg)`,
            transformStyle: "preserve-3d",
          }}
        >
          {displayedBack ? backFace : frontFace}
        </div>
      ) : (
        <motion.div
          className="trading-card__inner"
          style={{ transformStyle: "preserve-3d" }}
          animate={{ rotateY: isFlipped ? 180 : 0 }}
          transition={flipTransition}
          drag={isFlipMode && !shouldReduceMotion ? "x" : false}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.16}
          dragMomentum={false}
          onTap={
            interactive
              ? () => {
                  if (onActivate) {
                    onActivate();
                    return;
                  }

                  updateFlipped(!isFlipped);
                }
              : undefined
          }
          onDragEnd={
            isFlipMode
              ? (_, info) => {
                  const passedDistance =
                    Math.abs(info.offset.x) >= CARD_SWIPE_DISTANCE_PX;
                  const passedVelocity =
                    Math.abs(info.velocity.x) >= CARD_SWIPE_VELOCITY;

                  if (passedDistance || passedVelocity) {
                    updateFlipped(!isFlipped);
                  }
                }
              : undefined
          }
        >
          {frontFace}
          {backFace}
        </motion.div>
      )}
    </div>
  );
}

export function TradingCard(props: TradingCardProps) {
  if (props.variant === "lite") {
    return (
      <LiteTradingCard
        card={props.card}
        interactive={props.interactive ?? true}
        onActivate={props.onActivate}
        className={props.className}
      />
    );
  }

  return <FullTradingCard {...props} />;
}
