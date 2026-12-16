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

function roundAngle(value: number): number {
  return Math.round(value * 10) / 10;
}

function flipRotation(current: Rotation): Rotation {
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
  const [rotation, setRotation] = useState<Rotation>({
    x: INITIAL_ROTATE_X,
    y: INITIAL_ROTATE_Y,
  });
  const [isDragging, setIsDragging] = useState(false);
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

  const isFlipped = isBackFaceVisible(rotation.y);
  const stageShadow = getCardStageShadow(rotation.x, rotation.y);

  useEffect(() => {
    onFaceChange?.(isFlipped);
  }, [isFlipped, onFaceChange]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const commitPendingRotation = useCallback((): void => {
    rafRef.current = null;
    const pending = pendingRotationRef.current;
    pendingRotationRef.current = null;

    if (pending) {
      setRotation(pending);
    }
  }, []);

  const scheduleRotation = useCallback(
    (next: Rotation): void => {
      pendingRotationRef.current = next;

      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(commitPendingRotation);
      }
    },
    [commitPendingRotation],
  );

  const cancelPendingRotation = (): Rotation | null => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const pending = pendingRotationRef.current;
    pendingRotationRef.current = null;
    return pending;
  };

  const resetToFace = (back: boolean): void => {
    cancelPendingRotation();
    setRotation((current) => ({
      x: 0,
      y: nearestCardFaceAngle(current.y, back ? 180 : 0),
    }));
  };

  const flipCard = (): void => {
    cancelPendingRotation();
    setRotation(flipRotation);
  };

  const resetView = (): void => {
    cancelPendingRotation();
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

    const pending = cancelPendingRotation();
    const base = pending ?? rotation;

    if (pending) {
      setRotation(pending);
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

    scheduleRotation({
      x: roundAngle(
        clampCardAngle(
          drag.baseX - dy * DRAG_PITCH_PER_PX,
          -MAX_PITCH_DEGREES,
          MAX_PITCH_DEGREES,
        ),
      ),
      y: roundAngle(drag.baseY + dx * DRAG_YAW_PER_PX),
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
    const pending = cancelPendingRotation();

    if (pending) {
      setRotation(pending);
    }

    setIsDragging(false);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (!cancelled && !drag.moved) {
      setRotation(flipRotation);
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
    </>
  );
}
