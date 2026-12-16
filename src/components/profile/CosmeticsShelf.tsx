import { cn } from "@/lib/utils";
import type { Cosmetic } from "@/types/game";

interface CosmeticsShelfProps {
  unlocked: Cosmetic[];
  lockedCount: number;
  activeWallpaperId: string | null;
  sourceLabels: Record<string, string>;
  className?: string;
}

function CosmeticSwatch({ cosmetic }: { cosmetic: Cosmetic }) {
  if (cosmetic.id === "wallpaper-cafe-terrace") {
    return (
      <span className="relative block aspect-[4/3] w-full overflow-hidden rounded-lg bg-[repeating-linear-gradient(90deg,#E6C48A_0px,#E6C48A_9px,#F4E1BD_9px,#F4E1BD_18px)]">
        <span className="absolute right-3 top-3 size-2.5 rounded-full bg-[#B5513B]" />
      </span>
    );
  }

  if (cosmetic.type === "wallpaper") {
    return (
      <span className="block aspect-[4/3] w-full rounded-lg border border-line bg-[linear-gradient(150deg,#F2F0EB_0%,#DDDAD2_100%)]" />
    );
  }

  return (
    <span className="flex aspect-[4/3] w-full items-center justify-center rounded-lg border border-line bg-[#F2F0EB]">
      <span className="block h-[62%] w-[48%] rounded-[2px] border border-[#B08A47] bg-white" />
    </span>
  );
}

export function CosmeticsShelf({
  unlocked,
  lockedCount,
  activeWallpaperId,
  sourceLabels,
  className,
}: CosmeticsShelfProps) {
  return (
    <section
      aria-labelledby="cosmetics-title"
      className={cn(
        "rounded-2xl border border-line bg-surface p-5 sm:p-6",
        className,
      )}
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2
          id="cosmetics-title"
          className="font-serif text-[1.6rem] leading-none tracking-[-0.02em] text-ink"
        >
          Cosmetics
        </h2>
        <span className="text-xs text-muted">
          {unlocked.length} of {unlocked.length + lockedCount}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
        {unlocked.map((cosmetic) => {
          const isActive = cosmetic.id === activeWallpaperId;

          return (
            <article key={cosmetic.id} className="min-w-0">
              <CosmeticSwatch cosmetic={cosmetic} />
              <p className="mt-2.5 truncate text-[13px] font-medium text-ink">
                {cosmetic.name}
              </p>
              <p className="mt-0.5 text-[11px] capitalize text-muted">
                {cosmetic.type}
                {isActive ? (
                  <span className="text-accent-strong"> · Active</span>
                ) : null}
              </p>
              <p className="mt-1 text-[11px] leading-snug text-muted">
                {sourceLabels[cosmetic.id] ?? "Included with Placard"}
              </p>
            </article>
          );
        })}
      </div>

    </section>
  );
}
