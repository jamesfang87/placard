import { Frame, Image as ImageIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import type {
  Collection,
  CollectionProgressSummary,
  Cosmetic,
} from "@/types/game";

interface CollectionProgressProps {
  collection: Collection;
  progress: CollectionProgressSummary;
  reward?: Cosmetic;
}

export function CollectionProgress({
  collection,
  progress,
  reward,
}: CollectionProgressProps) {
  const RewardIcon = reward?.type === "frame" ? Frame : ImageIcon;

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-serif text-[1.7rem] leading-none tracking-[-0.02em] text-ink sm:text-[2rem]">
            {collection.name}
          </h2>
          <span className="shrink-0 font-mono text-xs text-muted">
            {progress.ownedCount}/{progress.totalCount}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label={`${collection.name} collection progress`}
          aria-valuemin={0}
          aria-valuemax={progress.totalCount}
          aria-valuenow={progress.ownedCount}
          className="mt-4 h-1 overflow-hidden rounded-full bg-surface-sunken"
        >
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-700",
              progress.isComplete ? "bg-accent" : "bg-ink",
            )}
            style={{ width: `${progress.percent}%` }}
          />
        </div>
      </div>

      {reward ? (
        <div className="flex shrink-0 items-start gap-2.5 sm:w-[220px]">
          <RewardIcon
            size={15}
            strokeWidth={1.7}
            className={cn(
              "mt-0.5 shrink-0",
              progress.isComplete ? "text-accent-strong" : "text-muted",
            )}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted">
              {progress.isComplete ? "Unlocked" : "Reward"}
            </p>
            <p className="mt-0.5 truncate text-[13px] font-medium text-ink">
              {reward.name}
            </p>
            <p className="mt-0.5 text-[11px] capitalize text-muted">
              {reward.type}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
