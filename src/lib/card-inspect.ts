import type { CSSProperties } from "react";

export interface CardInspectionState {
  rotateX: number;
  rotateY: number;
  dragging: boolean;
}

type CardLightingStyle = CSSProperties & {
  "--face-glare-x": string;
  "--face-glare-y": string;
  "--face-shine-shift": string;
  "--face-foil-angle": string;
  "--face-foil-x": string;
  "--face-foil-y": string;
  "--face-sparkle-x": string;
  "--face-sparkle-y": string;
  "--face-specular": string;
  "--face-shade-x": string;
  "--face-shade-y": string;
};

export function clampCardAngle(
  value: number,
  min: number,
  max: number,
): number {
  return Math.min(max, Math.max(min, value));
}

export function normalizeCardAngle(angle: number): number {
  const wrapped = ((((angle + 180) % 360) + 360) % 360) - 180;
  return wrapped === -180 ? 180 : wrapped;
}

export function isBackFaceVisible(rotateY: number): boolean {
  return Math.abs(normalizeCardAngle(rotateY)) > 90;
}

export function nearestCardFaceAngle(
  currentY: number,
  targetFace: 0 | 180,
): number {
  const turns = Math.round((currentY - targetFace) / 360);
  return turns * 360 + targetFace;
}

export function getCardFaceInspectionStyle(
  yawOffset: 0 | 180,
  rotateX: number,
  rotateY: number,
): CardLightingStyle {
  const yaw = clampCardAngle(
    normalizeCardAngle(rotateY + yawOffset),
    -90,
    90,
  );
  const pitch = clampCardAngle(rotateX, -55, 55);
  const yawNorm = yaw / 90;
  const pitchNorm = pitch / 55;
  const specular = clampCardAngle(
    0.24 + 0.76 * Math.hypot(yawNorm * 0.9, pitchNorm * 0.45),
    0.24,
    1,
  );
  const glareX = 50 + yawNorm * 34;
  const glareY = 35 - pitchNorm * 23;
  const foilAngle = 116 + yawNorm * 28 + pitchNorm * 14;

  return {
    "--face-glare-x": `${glareX.toFixed(2)}%`,
    "--face-glare-y": `${glareY.toFixed(2)}%`,
    "--face-shine-shift": `${(yawNorm * 62).toFixed(2)}%`,
    "--face-foil-angle": `${foilAngle.toFixed(2)}deg`,
    "--face-foil-x": `${(50 + yawNorm * 28).toFixed(2)}%`,
    "--face-foil-y": `${(50 - pitchNorm * 24).toFixed(2)}%`,
    "--face-sparkle-x": `${(yawNorm * 22).toFixed(2)}px`,
    "--face-sparkle-y": `${(-pitchNorm * 16).toFixed(2)}px`,
    "--face-specular": specular.toFixed(3),
    "--face-shade-x": `${(50 - yawNorm * 38).toFixed(2)}%`,
    "--face-shade-y": `${(50 + pitchNorm * 30).toFixed(2)}%`,
  };
}

export function getCardStageShadow(rotateX: number, rotateY: number): {
  x: number;
  y: number;
  scale: number;
  opacity: number;
} {
  const yaw = normalizeCardAngle(rotateY);
  const yawRadians = (yaw * Math.PI) / 180;
  const pitchRadians = (rotateX * Math.PI) / 180;
  const facing = Math.abs(Math.cos(yawRadians));

  return {
    x: -Math.sin(yawRadians) * 30,
    y: 22 + Math.abs(Math.sin(pitchRadians)) * 16,
    scale: 0.82 + facing * 0.18,
    opacity: 0.22 + facing * 0.2,
  };
}
