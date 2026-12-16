"use client";

import {
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";

import { MIN_CROP_FRACTION } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { NormalizedCrop } from "@/lib/image/processCapture";

type CropCorner = "top-left" | "top-right" | "bottom-left" | "bottom-right";

interface CropCanvasProps {
  src: string;
  crop: NormalizedCrop;
  onCropChange: (crop: NormalizedCrop) => void;
}

interface DragState {
  corner: CropCorner;
  startX: number;
  startY: number;
  startCrop: NormalizedCrop;
  frame: DOMRect;
}

interface HandleDefinition {
  corner: CropCorner;
  label: string;
}

const HANDLES: HandleDefinition[] = [
  { corner: "top-left", label: "Crop top-left corner" },
  { corner: "top-right", label: "Crop top-right corner" },
  { corner: "bottom-left", label: "Crop bottom-left corner" },
  { corner: "bottom-right", label: "Crop bottom-right corner" },
];

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}

function handleStyle(corner: CropCorner, crop: NormalizedCrop): CSSProperties {
  const isLeft = corner === "top-left" || corner === "bottom-left";
  const isTop = corner === "top-left" || corner === "top-right";

  return {
    left: `${(isLeft ? crop.left : crop.right) * 100}%`,
    top: `${(isTop ? crop.top : crop.bottom) * 100}%`,
  };
}

export function CropCanvas({ src, crop, onCropChange }: CropCanvasProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const [draggingCorner, setDraggingCorner] = useState<CropCorner | null>(null);

  const handlePointerDown = (
    corner: CropCorner,
    event: PointerEvent<HTMLButtonElement>,
  ): void => {
    const frame = frameRef.current;

    if (!frame) {
      return;
    }

    event.preventDefault();
    dragRef.current = {
      corner,
      startX: event.clientX,
      startY: event.clientY,
      startCrop: crop,
      frame: frame.getBoundingClientRect(),
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDraggingCorner(corner);
  };

  const handlePointerMove = (
    event: PointerEvent<HTMLButtonElement>,
  ): void => {
    const drag = dragRef.current;

    if (!drag) {
      return;
    }

    const deltaX = (event.clientX - drag.startX) / drag.frame.width;
    const deltaY = (event.clientY - drag.startY) / drag.frame.height;
    const start = drag.startCrop;
    const isLeft = drag.corner === "top-left" || drag.corner === "bottom-left";
    const isTop = drag.corner === "top-left" || drag.corner === "top-right";

    onCropChange({
      left: isLeft
        ? clamp(start.left + deltaX, 0, start.right - MIN_CROP_FRACTION)
        : start.left,
      right: isLeft
        ? start.right
        : clamp(start.right + deltaX, start.left + MIN_CROP_FRACTION, 1),
      top: isTop
        ? clamp(start.top + deltaY, 0, start.bottom - MIN_CROP_FRACTION)
        : start.top,
      bottom: isTop
        ? start.bottom
        : clamp(start.bottom + deltaY, start.top + MIN_CROP_FRACTION, 1),
    });
  };

  const stopDragging = (event: PointerEvent<HTMLButtonElement>): void => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    dragRef.current = null;
    setDraggingCorner(null);
  };

  return (
    <div className="flex min-h-[260px] items-center justify-center bg-[#111214] p-3 sm:min-h-[320px]">
      <div ref={frameRef} className="relative inline-block max-w-full select-none">
        {/* eslint-disable-next-line @next/next/no-img-element -- blob preview must keep its intrinsic aspect ratio for crop math */}
        <img
          src={src}
          alt="Selected artwork preview"
          draggable={false}
          className="block max-h-[380px] max-w-full object-contain sm:max-h-[440px]"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div
            className="absolute border border-white/90"
            style={{
              left: `${crop.left * 100}%`,
              top: `${crop.top * 100}%`,
              width: `${(crop.right - crop.left) * 100}%`,
              height: `${(crop.bottom - crop.top) * 100}%`,
              boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.55)",
            }}
          />
        </div>

        {HANDLES.map(({ corner, label }) => (
          <button
            key={corner}
            type="button"
            aria-label={label}
            onPointerDown={(event) => handlePointerDown(corner, event)}
            onPointerMove={handlePointerMove}
            onPointerUp={stopDragging}
            onPointerCancel={stopDragging}
            className={cn(
              "absolute z-10 size-5 -translate-x-1/2 -translate-y-1/2 touch-none rounded-full border-2 border-white bg-black/40",
              draggingCorner === corner ? "cursor-grabbing" : "cursor-grab",
            )}
            style={handleStyle(corner, crop)}
          />
        ))}
      </div>
    </div>
  );
}
