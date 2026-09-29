/**
 * Modal accessibility support: focuses the first interactive element on mount, Esc triggers close, and focus is returned after unmount.
 * Used for the custom modals (ImportModal, BackupModal, LocalProfileModal, TutorPanel and others).
 */
import { useEffect, useRef } from "react";

export function useDialogA11y(onClose: () => void) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    restoreFocusRef.current = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    const focusable = dialog?.querySelector<HTMLElement>(
      "input, textarea, select, button"
    );
    focusable?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    dialog?.addEventListener("keydown", onKeyDown);
    return () => {
      dialog?.removeEventListener("keydown", onKeyDown);
      restoreFocusRef.current?.focus?.();
    };
  }, [onClose]);

  return dialogRef;
}
