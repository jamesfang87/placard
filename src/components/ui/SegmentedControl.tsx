"use client";

import { motion } from "framer-motion";

import { cn } from "@/lib/utils";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  layoutId: string;
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  layoutId,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "no-scrollbar flex gap-5 overflow-x-auto border-b border-line sm:gap-8",
        className,
      )}
    >
      {options.map((option) => {
        const isActive = option.value === value;

        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(option.value)}
            className={cn(
              "relative shrink-0 whitespace-nowrap pb-3 text-xs font-medium transition-colors sm:text-[13px]",
              isActive ? "text-ink" : "text-muted hover:text-ink",
            )}
          >
            {option.label}
            {isActive ? (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-x-0 -bottom-px h-px bg-ink"
                transition={{ duration: 0.2 }}
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
