"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useId, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { useModalDismiss } from "@/hooks/useModalDismiss";
import { cn } from "@/lib/utils";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  eyebrow?: string;
  children: ReactNode;
  className?: string;
  labelledBy?: string;
}

export function Modal({
  open,
  onClose,
  title,
  eyebrow,
  children,
  className,
  labelledBy,
}: ModalProps) {
  const generatedId = useId();
  const titleId = labelledBy ?? generatedId;

  useModalDismiss(open, onClose);

  if (typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          key="modal-root"
          className="fixed inset-0 z-[70] overflow-y-auto"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={onClose}
            className="fixed inset-0 h-full w-full cursor-default bg-black/60 backdrop-blur-sm"
          />
          <div className="relative flex min-h-full items-end justify-center sm:items-center sm:p-6">
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.2 }}
              className={cn(
                "relative z-10 w-full overflow-hidden rounded-t-[20px] border border-line bg-bg shadow-[0_24px_70px_-24px_rgba(0,0,0,0.5)] sm:rounded-[20px]",
                "max-w-lg",
                className,
              )}
            >
              {(eyebrow || title) && (
                <header className="flex items-start justify-between gap-4 px-6 pb-3 pt-6 sm:px-7 sm:pt-7">
                  <div>
                    {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
                    {title ? (
                      <h2
                        id={titleId}
                        className="mt-2.5 font-serif text-[2rem] leading-[1.02] tracking-[-0.02em] text-ink"
                      >
                        {title}
                      </h2>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close dialog"
                    className="-mr-1 -mt-1 flex size-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-sunken hover:text-ink"
                  >
                    <X size={17} strokeWidth={1.7} />
                  </button>
                </header>
              )}
              {children}
            </motion.div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
