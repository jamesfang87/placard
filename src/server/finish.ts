import "server-only";

import { randomInt } from "node:crypto";

import { FINISH_ORDER, FINISH_WEIGHTS } from "@/lib/constants";
import type { FinishType } from "@/types/game";

const RANDOM_SCALE = 1_000_000;

function secureRandom(): number {
  return randomInt(0, RANDOM_SCALE) / RANDOM_SCALE;
}

export function rollFinish(random: () => number = secureRandom): FinishType {
  const roll = Math.min(Math.max(random(), 0), 1);
  let cumulative = 0;

  for (const finish of FINISH_ORDER) {
    cumulative += FINISH_WEIGHTS[finish];

    if (roll < cumulative) {
      return finish;
    }
  }

  return FINISH_ORDER[FINISH_ORDER.length - 1] ?? "standard";
}
