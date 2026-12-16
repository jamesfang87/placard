"use client";

import { useEffect, useRef } from "react";

// Topmost modal owns Escape and Tab handling, so stacked modals close in order.
const modalStack: symbol[] = [];

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

function getActiveDialog(): HTMLElement | null {
  const dialogs = document.querySelectorAll<HTMLElement>(
    '[role="dialog"][aria-modal="true"]',
  );

  return dialogs.length > 0 ? dialogs[dialogs.length - 1] : null;
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter(
    (element) =>
      element.getClientRects().length > 0 &&
      element.getAttribute("aria-hidden") !== "true",
  );
}

export function useModalDismiss(open: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  const modalIdRef = useRef<symbol>(Symbol("modal"));

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) {
      return;
    }

    const modalId = modalIdRef.current;
    modalStack.push(modalId);

    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const dialog = getActiveDialog();

    if (dialog && !dialog.contains(document.activeElement)) {
      const initialTarget =
        getFocusableElements(dialog)[0] ?? dialog;
      initialTarget.focus({ preventScroll: true });
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (modalStack[modalStack.length - 1] !== modalId) {
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const activeDialog = getActiveDialog();

      if (!activeDialog) {
        return;
      }

      const focusable = getFocusableElements(activeDialog);

      if (focusable.length === 0) {
        event.preventDefault();
        activeDialog.focus({ preventScroll: true });
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const activeElement = document.activeElement;
      const isInsideDialog =
        activeElement instanceof Node && activeDialog.contains(activeElement);

      if (event.shiftKey && (!isInsideDialog || activeElement === first)) {
        event.preventDefault();
        last.focus();
        return;
      }

      if (!event.shiftKey && (!isInsideDialog || activeElement === last)) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      const stackIndex = modalStack.lastIndexOf(modalId);

      if (stackIndex !== -1) {
        modalStack.splice(stackIndex, 1);
      }

      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);

      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [open]);
}
