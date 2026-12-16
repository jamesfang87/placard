"use client";

import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";

import { useGame } from "@/components/providers/GameProvider";
import { Button } from "@/components/ui/Button";
import { useHydrated } from "@/hooks/useHydrated";
import { finishIntroTour, readIntroTourPending } from "@/lib/intro-tour";
import { cn } from "@/lib/utils";

interface TourStep {
  id: string;
  target: string;
  title: string;
  body: string;
  actionLabel: string;
  navPath?: string;
  placement?: "auto" | "above";
}

const TOUR_STEPS: TourStep[] = [
  {
    id: "pack",
    target: '[data-tour="daily-pack"]',
    title: "Open your first pack",
    body: "Tap the highlighted button to open today's free Daily Archive pack — three works are waiting.",
    actionLabel: "Open the pack",
  },
  {
    id: "card",
    target: '[data-tour="featured-card"] .trading-card',
    title: "Inspect any card up close",
    body: "Tap your card to open its full record in 3D. Drag to rotate it and watch the light move across the finish.",
    actionLabel: "Continue",
  },
  {
    id: "binder",
    target: 'nav[aria-label="Primary"] a[href="/binder"]',
    title: "Your Binder",
    body: "Every work you collect lives here. Sort so your owned cards come first, then tap one to open it.",
    actionLabel: "Next",
    navPath: "/binder",
    placement: "above",
  },
  {
    id: "capture",
    target: 'nav[aria-label="Primary"] a[href="/capture"]',
    title: "Capture in the museum",
    body: "Photograph works in the galleries. Follow museum rules, keep flash off, and be courteous to visitors.",
    actionLabel: "Next",
    navPath: "/capture",
    placement: "above",
  },
  {
    id: "social",
    target: 'nav[aria-label="Primary"] a[href="/social"]',
    title: "Social",
    body: "Add friends, match wishlists, and propose card trades.",
    actionLabel: "Next",
    navPath: "/social",
    placement: "above",
  },
  {
    id: "profile",
    target: 'nav[aria-label="Primary"] a[href="/profile"]',
    title: "Your Gallery Wall",
    body: "Pin favorite works, manage your wishlist, and link an account to keep your collection across devices.",
    actionLabel: "Got it",
    navPath: "/profile",
    placement: "above",
  },
];

interface HoleRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface ViewportSize {
  width: number;
  height: number;
}

const HOLE_PADDING_PX = 8;
const VIEWPORT_MARGIN_PX = 12;
const TOOLTIP_MAX_WIDTH_PX = 340;
const TOUR_START_DELAY_MS = 120;
const TOUR_ADVANCE_DELAY_MS = 90;
const NAV_ADVANCE_DELAY_MS = 160;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

export function IntroTour() {
  const { userId, isPackOpen, activeCard, cards, nextPackAt, openPack } =
    useGame();
  const pathname = usePathname();
  const hydrated = useHydrated();
  const [stepIndex, setStepIndex] = useState<number | null>(null);
  const [hole, setHole] = useState<HoleRect | null>(null);
  const [viewport, setViewport] = useState<ViewportSize>({
    width: 1280,
    height: 900,
  });
  const packWasOpenRef = useRef(false);
  const cardWasOpenRef = useRef(false);

  const activeStep = stepIndex !== null ? TOUR_STEPS[stepIndex] : undefined;

  useEffect(() => {
    if (!hydrated || !userId || stepIndex !== null || pathname !== "/") {
      return;
    }

    if (!readIntroTourPending(userId)) {
      return;
    }

    const packReady = nextPackAt === null || nextPackAt <= Date.now();
    const startIndex = cards.length > 0 || !packReady ? 1 : 0;
    const timer = window.setTimeout(() => {
      setStepIndex(startIndex);
    }, TOUR_START_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [cards.length, hydrated, nextPackAt, pathname, stepIndex, userId]);

  useEffect(() => {
    if (isPackOpen) {
      packWasOpenRef.current = true;
      return;
    }

    if (!packWasOpenRef.current) {
      return;
    }

    const timer = window.setTimeout(() => {
      packWasOpenRef.current = false;
      setStepIndex((current) => (current === 0 ? 1 : current));
    }, TOUR_ADVANCE_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [isPackOpen]);

  useEffect(() => {
    if (activeCard) {
      cardWasOpenRef.current = true;
      return;
    }

    if (!cardWasOpenRef.current) {
      return;
    }

    const timer = window.setTimeout(() => {
      cardWasOpenRef.current = false;
      setStepIndex((current) => (current === 1 ? 2 : current));
    }, TOUR_ADVANCE_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [activeCard]);

  useEffect(() => {
    if (!activeStep || stepIndex === null) {
      return;
    }

    let frame = 0;
    let retryTimer = 0;

    const update = (): void => {
      frame = 0;
      const element = document.querySelector<HTMLElement>(activeStep.target);

      if (!element) {
        retryTimer = window.setTimeout(update, 150);
        return;
      }

      const rect = element.getBoundingClientRect();
      const width = window.innerWidth;
      const height = window.innerHeight;

      setViewport({ width, height });
      setHole({
        top: Math.max(0, rect.top - HOLE_PADDING_PX),
        left: Math.max(0, rect.left - HOLE_PADDING_PX),
        width: Math.min(
          width,
          rect.width + HOLE_PADDING_PX * 2,
        ),
        height: Math.min(
          height,
          rect.height + HOLE_PADDING_PX * 2,
        ),
      });
    };

    const scheduleUpdate = (): void => {
      if (frame === 0) {
        frame = window.requestAnimationFrame(update);
      }
    };

    const target = document.querySelector<HTMLElement>(activeStep.target);

    if (target) {
      target.scrollIntoView({
        block: activeStep.placement === "above" ? "nearest" : "center",
        inline: "nearest",
        behavior: "instant",
      });
    }

    frame = window.requestAnimationFrame(() => {
      frame = window.requestAnimationFrame(update);
    });

    window.addEventListener("resize", scheduleUpdate);
    window.addEventListener("scroll", scheduleUpdate, true);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(retryTimer);
      window.removeEventListener("resize", scheduleUpdate);
      window.removeEventListener("scroll", scheduleUpdate, true);
    };
  }, [activeStep, stepIndex]);

  const finishTour = useCallback((): void => {
    if (userId) {
      finishIntroTour(userId);
    }

    setStepIndex(null);
    setHole(null);
  }, [userId]);

  useEffect(() => {
    if (stepIndex === null || isPackOpen || activeCard !== null) {
      return;
    }

    const handleEscape = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        finishTour();
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [activeCard, finishTour, isPackOpen, stepIndex]);

  useEffect(() => {
    if (stepIndex === null) {
      return;
    }

    const step = TOUR_STEPS[stepIndex];

    if (!step?.navPath) {
      return;
    }

    let timer = 0;

    const handleClick = (event: MouseEvent): void => {
      const target = event.target;

      if (!(target instanceof Element)) {
        return;
      }

      const link = target.closest("a");

      if (link?.getAttribute("href") !== step.navPath) {
        return;
      }

      const currentIndex = stepIndex;
      timer = window.setTimeout(() => {
        setStepIndex((current) => {
          if (current !== currentIndex) {
            return current;
          }

          if (currentIndex >= TOUR_STEPS.length - 1) {
            if (userId) {
              finishIntroTour(userId);
            }
            return null;
          }

          return currentIndex + 1;
        });
      }, NAV_ADVANCE_DELAY_MS);
    };

    document.addEventListener("click", handleClick, true);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("click", handleClick, true);
    };
  }, [stepIndex, userId]);

  const handleNext = (): void => {
    if (stepIndex === null) {
      return;
    }

    if (stepIndex >= TOUR_STEPS.length - 1) {
      finishTour();
      return;
    }

    setHole(null);
    setStepIndex(stepIndex + 1);
  };

  const handlePrimaryAction = (): void => {
    if (activeStep?.id === "pack") {
      openPack();
      return;
    }

    handleNext();
  };

  if (
    !hydrated ||
    stepIndex === null ||
    !activeStep ||
    !hole ||
    isPackOpen ||
    activeCard !== null
  ) {
    return null;
  }

  const tooltipWidth = Math.min(
    TOOLTIP_MAX_WIDTH_PX,
    viewport.width - VIEWPORT_MARGIN_PX * 2,
  );
  const tooltipLeft = clamp(
    hole.left + hole.width / 2 - tooltipWidth / 2,
    VIEWPORT_MARGIN_PX,
    viewport.width - tooltipWidth - VIEWPORT_MARGIN_PX,
  );
  const roomBelow = viewport.height - (hole.top + hole.height);
  let tooltipStyle: CSSProperties;

  if (activeStep.placement === "above" || roomBelow < 230) {
    tooltipStyle = {
      left: tooltipLeft,
      width: tooltipWidth,
      bottom: Math.max(
        VIEWPORT_MARGIN_PX,
        viewport.height - hole.top + 14,
      ),
    };
  } else {
    tooltipStyle = {
      left: tooltipLeft,
      width: tooltipWidth,
      top: hole.top + hole.height + 14,
    };
  }

  const bottomEdge = hole.top + hole.height;
  const rightEdge = hole.left + hole.width;
  const backdropColor = "rgba(8, 8, 9, 0.74)";

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed left-0 top-0 z-[100]"
        style={{
          width: "100vw",
          height: hole.top,
          backgroundColor: backdropColor,
        }}
      />
      <div
        aria-hidden="true"
        className="fixed left-0 z-[100]"
        style={{
          top: bottomEdge,
          width: "100vw",
          height: Math.max(0, viewport.height - bottomEdge),
          backgroundColor: backdropColor,
        }}
      />
      <div
        aria-hidden="true"
        className="fixed left-0 z-[100]"
        style={{
          top: hole.top,
          width: hole.left,
          height: hole.height,
          backgroundColor: backdropColor,
        }}
      />
      <div
        aria-hidden="true"
        className="fixed z-[100]"
        style={{
          top: hole.top,
          left: rightEdge,
          width: Math.max(0, viewport.width - rightEdge),
          height: hole.height,
          backgroundColor: backdropColor,
        }}
      />

      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none fixed z-[101] rounded-[14px] border-2 border-[#f2e5c4]",
          "shadow-[0_0_0_5px_rgba(242,229,196,0.2),0_0_38px_rgba(242,229,196,0.38)]",
          "transition-[top,left,width,height] duration-200 ease-out",
        )}
        style={{
          top: hole.top,
          left: hole.left,
          width: hole.width,
          height: hole.height,
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="intro-tour-title"
        className="fixed z-[102] rounded-2xl border border-line bg-surface p-5 text-ink shadow-[0_24px_70px_-24px_rgba(0,0,0,0.65)]"
        style={tooltipStyle}
      >
        <div className="flex items-center justify-between gap-4">
          <p className="eyebrow">
            Quick tour · {stepIndex + 1} of {TOUR_STEPS.length}
          </p>
          <button
            type="button"
            onClick={finishTour}
            className="shrink-0 text-xs font-medium text-muted transition-colors hover:text-ink"
          >
            Skip tour
          </button>
        </div>

        <h2
          id="intro-tour-title"
          className="mt-2 font-serif text-[1.75rem] leading-[1.02] tracking-[-0.02em] text-ink"
        >
          {activeStep.title}
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          {activeStep.body}
        </p>

        <div className="mt-4 flex justify-end">
          <Button
            size="sm"
            onClick={handlePrimaryAction}
            className="min-w-[116px]"
          >
            {activeStep.actionLabel}
          </Button>
        </div>
      </div>
    </>
  );
}
