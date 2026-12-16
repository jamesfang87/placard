"use client";

import { AnimatePresence, motion } from "framer-motion";

import { useGame } from "@/components/providers/GameProvider";
import { cn } from "@/lib/utils";

export function Toasts() {
  const { toast } = useGame();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+96px)] z-[90] flex justify-center px-4"
    >
      <AnimatePresence mode="wait">
        {toast ? (
          <motion.div
            key={toast.id}
            role="status"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.18 }}
            className={cn(
              "max-w-[min(420px,calc(100vw-32px))] rounded-xl px-4 py-2.5 text-[13px] font-medium leading-snug",
              toast.tone === "error"
                ? "bg-trade text-white"
                : "bg-ink text-bg",
            )}
          >
            {toast.message}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
