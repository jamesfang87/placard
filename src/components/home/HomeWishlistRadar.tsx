"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { useGame } from "@/components/providers/GameProvider";
import { cn } from "@/lib/utils";

interface HomeWishlistRadarProps {
  className?: string;
}

export function HomeWishlistRadar({ className }: HomeWishlistRadarProps) {
  const { wishlistMatches } = useGame();

  return (
    <div className={cn("flex min-w-0 flex-col justify-center", className)}>
      <p className="eyebrow flex items-center gap-2">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-trade" />
        Wishlist matches
      </p>
      <h2 className="mt-3 font-serif text-[1.8rem] leading-[1.05] tracking-[-0.02em] text-ink">
        {wishlistMatches.length === 0
          ? "No wishlist matches yet."
          : `${wishlistMatches.length} ${wishlistMatches.length === 1 ? "work" : "works"} friends would trade.`}
      </h2>
      <Link
        href="/social"
        className="mt-5 inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink"
      >
        See matches
        <ArrowUpRight size={13} strokeWidth={1.8} aria-hidden="true" />
      </Link>
    </div>
  );
}
