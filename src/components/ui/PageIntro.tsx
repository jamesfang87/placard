import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface PageIntroProps {
  eyebrow?: string;
  title: ReactNode;
  lede?: string;
  aside?: ReactNode;
  className?: string;
}

export function PageIntro({
  eyebrow,
  title,
  lede,
  aside,
  className,
}: PageIntroProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-5 md:flex-row md:items-end md:justify-between",
        className,
      )}
    >
      <div className="max-w-2xl">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1
          className={cn(
            "font-serif text-[2.5rem] leading-[0.98] tracking-[-0.02em] text-ink sm:text-[3.25rem]",
            eyebrow && "mt-3",
          )}
        >
          {title}
        </h1>
        {lede ? (
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted sm:text-[15px]">
            {lede}
          </p>
        ) : null}
      </div>
      {aside ? <div className="shrink-0">{aside}</div> : null}
    </header>
  );
}
