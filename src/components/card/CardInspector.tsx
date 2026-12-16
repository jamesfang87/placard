"use client";

import { Rotate3D, RotateCcw } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from "react";

import { TradingCard } from "@/components/card/TradingCard";
import {
  clampCardAngle,
  getCardStageShadow,
  isBackFaceVisible,
  nearestCardFaceAngle,
} from "@/lib/card-inspect";
import { cn } from "@/lib/utils";
import type { CardWithArtwork } from "@/types/game";

interface CardInspectorProps {
  card: CardWithArtwork;
  cardRef: RefObject<HTMLDivElement | null>;
  onFaceChange?: (back: boolean) => void;
}

interface Rotation {
  x: number;
  y: number;
}

const INITIAL_ROTATE_X = 5;
const INITIAL_ROTATE_Y = -14;
const DRAG_MOVE_THRESHOLD_PX = 5;
const DRAG_YAW_PER_PX = 0.7;
const DRAG_PITCH_PER_PX = 0.42;
const KEYBOARD_YAW_STEP = 10;
const KEYBOARD_PITCH_STEP = 6;
const MAX_PITCH_DEGREES = 55;
const FACE_TURN_DURATION_MS = 460;

function roundAngle(value: number): number {
  return Math.round(value * 10) / 10;
}

function easeOutCubic(progress: number): number {
  return 1 - Math.pow(1 - progress, 3);
}

function flipTarget(current: Rotation): Rotation {
  return {
    x: 0,
    y: nearestCardFaceAngle(
      current.y,
      isBackFaceVisible(current.y) ? 0 : 180,
    ),
  };
}

export function CardInspector({
  card,
  cardRef,
  onFaceChange,
}: CardInspectorProps) {
  const initialRotation: Rotation = {
    x: INITIAL_ROTATE_X,
    y: INITIAL_ROTATE_Y,
  };
  const [rotation, setRotation] = useState<Rotation>(initialRotation);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const rotationRef = useRef<Rotation>(initialRotation);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    baseX: number;
    baseY: number;
    moved: boolean;
  } | null>(null);
  const pendingRotationRef = useRef<Rotation | null>(null);
  const rafRef = useRef<number | null>(null);
  const animationRef = useRef<number | null>(null);

  const isFlipped = isBackFaceVisible(rotation.y);
  const stageShadow = getCardStageShadow(rotation.x, rotation.y);
  const isMoving = isDragging || isAnimating;

  useEffect(() => {
    onFaceChange?.(isFlipped);
  }, [isFlipped, onFaceChange]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      if (animationRef.current !== null) {
        window.cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  const applyRotation = useCallback((next: Rotation): void => {
    rotationRef.current = next;
    setRotation(next);
  }, []);

  const commitPendingRotation = useCallback((): void => {
    rafRef.current = null;
    const pending = pendingRotationRef.current;
    pendingRotationRef.current = null;

    if (pending) {
      applyRotation(pending);
    }
  }, [applyRotation]);

  const cancelPendingRotation = useCallback((): Rotation | null => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const pending = pendingRotationRef.current;
    pendingRotationRef.current = null;
    return pending;
  }, []);

  const stopAnimation = useCallback((): void => {
    if (animationRef.current !== null) {
      window.cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
      setIsAnimating(false);
    }
  }, []);

  const animateRotationTo = useCallback(
    (target: Rotation): void => {
      cancelPendingRotation();
      if (animationRef.current !== null) {
        window.cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }

      const from = rotationRef.current;

      if (
        Math.abs(target.x - from.x) < 0.05 &&
        Math.abs(target.y - from.y) < 0.05
      ) {
        applyRotation(target);
        setIsAnimating(false);
        return;
      }

      setIsAnimating(true);
      const startTime = performance.now();

      const tick = (now: number): void => {
        const progress = Math.min(1, (now - startTime) / FACE_TURN_DURATION_MS);
        const eased = easeOutCubic(progress);

        applyRotation({
          x: roundAngle(from.x + (target.x - from.x) * eased),
          y: roundAngle(from.y + (target.y - from.y) * eased),
        });

        if (progress < 1) {
          animationRef.current = window.requestAnimationFrame(tick);
        } else {
          animationRef.current = null;
          setIsAnimating(false);
        }
      };

      animationRef.current = window.requestAnimationFrame(tick);
    },
    [applyRotation, cancelPendingRotation],
  );

  const resetToFace = (back: boolean): void => {
    const current = rotationRef.current;
    animateRotationTo({
      x: 0,
      y: nearestCardFaceAngle(current.y, back ? 180 : 0),
    });
  };

  const flipCard = (): void => {
    animateRotationTo(flipTarget(rotationRef.current));
  };

  const resetView = (): void => {
    const current = rotationRef.current;
    animateRotationTo({
      x: 0,
      y: nearestCardFaceAngle(current.y, 0),
    });
  };

  const handleStagePointerDown = (
    event: PointerEvent<HTMLDivElement>,
  ): void => {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }

    const pending = cancelPendingRotation();
    stopAnimation();
    const base = pending ?? rotationRef.current;

    if (pending) {
      applyRotation(pending);
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      baseX: base.x,
      baseY: base.y,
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

    if (!drag.moved && Math.hypot(dx, dy) > DRAG_MOVE_THRESHOLD_PX) {
      drag.moved = true;
    }

    if (!drag.moved) {
      return;
    }

    const next: Rotation = {
      x: roundAngle(
        clampCardAngle(
          drag.baseX - dy * DRAG_PITCH_PER_PX,
          -MAX_PITCH_DEGREES,
          MAX_PITCH_DEGREES,
        ),
      ),
      y: roundAngle(drag.baseY + dx * DRAG_YAW_PER_PX),
    };

    pendingRotationRef.current = next;

    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(commitPendingRotation);
    }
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
    const pending = cancelPendingRotation();

    if (pending) {
      applyRotation(pending);
    }

    setIsDragging(false);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (!cancelled && !drag.moved) {
      animateRotationTo(flipTarget(rotationRef.current));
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
      stopAnimation();
      cancelPendingRotation();
      applyRotation({
        ...rotationRef.current,
        y: rotationRef.current.y - KEYBOARD_YAW_STEP,
      });
      return;
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      stopAnimation();
      cancelPendingRotation();
      applyRotation({
        ...rotationRef.current,
        y: rotationRef.current.y + KEYBOARD_YAW_STEP,
      });
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      stopAnimation();
      cancelPendingRotation();
      applyRotation({
        ...rotationRef.current,
        x: clampCardAngle(
          rotationRef.current.x + KEYBOARD_PITCH_STEP,
          -MAX_PITCH_DEGREES,
          MAX_PITCH_DEGREES,
        ),
      });
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      stopAnimation();
      cancelPendingRotation();
      applyRotation({
        ...rotationRef.current,
        x: clampCardAngle(
          rotationRef.current.x - KEYBOARD_PITCH_STEP,
          -MAX_PITCH_DEGREES,
          MAX_PITCH_DEGREES,
        ),
      });
    }
  };

  return (
    <>
      <div
        role="group"
        aria-roledescription="3D card preview"
        aria-label={`${card.artwork.title}. Drag or use arrow keys to rotate, press Enter or Space to flip, and tap to flip.`}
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
              dragging: isMoving,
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
    </>
  );
}
