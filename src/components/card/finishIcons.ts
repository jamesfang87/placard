import {
  Circle,
  Crown,
  Layers,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

import type { FinishType } from "@/types/game";

export const FINISH_ICONS: Record<FinishType, LucideIcon> = {
  standard: Circle,
  textured: Layers,
  gilded: Crown,
  holo: Sparkles,
};
