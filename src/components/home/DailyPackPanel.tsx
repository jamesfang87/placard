"use client";

import { useGame } from "@/components/providers/GameProvider";
import { Button } from "@/components/ui/Button";
import { useCountdown } from "@/hooks/useCountdown";
import { PACK_COOLDOWN_HOURS } from "@/lib/constants";
import { cn, formatCountdownParts } from "@/lib/utils";

interface DailyPackPanelProps {
  className?: string;
}

export function DailyPackPanel({ className }: DailyPackPanelProps) {
  const { nextPackAt, openPack } = useGame();
  const remainingSeconds = useCountdown(nextPackAt);
  const isReady = nextPackAt === null || remainingSeconds === 0;
  const countdown = formatCountdownParts(remainingSeconds);

  const countdownLabel = isReady
    ? "Daily pack is ready"
    : `Next free pack in ${countdown.hours} hours, ${countdown.minutes} minutes, ${countdown.seconds} seconds`;

  return (
    <section
      className={cn(
        "flex flex-col rounded-2xl border border-line bg-surface p-6 sm:p-8",
        className,
      )}
    >
      <p className="eyebrow">Daily Archive</p>

      <h2 className="mt-4 max-w-md font-serif text-[2.25rem] leading-[1] tracking-[-0.02em] text-ink sm:text-[2.65rem]">
        Three works, drawn from the archive.
      </h2>

      <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
        One free booster every {PACK_COOLDOWN_HOURS} hours. Keep, trade, or
        recycle duplicates.
      </p>

      <div className="mt-6 flex flex-1 flex-col justify-center gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] text-muted">
            {isReady ? "Ready to open" : "Next free pack in"}
          </p>
          <p
            role="timer"
            aria-label={countdownLabel}
            className="mt-1.5 font-mono text-[28px] leading-none tracking-[-0.02em] text-ink"
          >
            {countdown.hours}:{countdown.minutes}:{countdown.seconds}
          </p>
        </div>

        <Button
          size="lg"
          onClick={openPack}
          disabled={!isReady}
          className="w-full sm:w-auto"
        >
          {isReady
            ? "Open daily pack"
            : `Ready in ${countdown.hours}:${countdown.minutes}`}
        </Button>
      </div>
    </section>
  );
}
