/** Generic confirm dialog: replaces the native window.confirm, keeping the same paper style and accessibility behavior as the custom modals. */
import { t } from "@/lib/i18n";
import { AlertTriangle } from "lucide-react";
import { useDialogA11y } from "@/hooks/useDialogA11y";

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = t("Confirm"),
  destructive = false,
  busy = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const dialogRef = useDialogA11y(onClose);
  return (
    <div
      className="modal-backdrop"
      role="alertdialog"
      aria-modal="true"
      ref={dialogRef}
    >
      <div className="modal-card confirm-modal">
        <h2>{title}</h2>
        <div className="confirm-message">
          {destructive && <AlertTriangle size={18} />}
          <p>{message}</p>
        </div>
        <div className="modal-actions">
          <button
            className="secondary-button"
            onClick={onClose}
            disabled={busy}
          >
            {t("Cancel")}
          </button>
          <button
            className={
              destructive
                ? "primary-button destructive-action"
                : "primary-button"
            }
            disabled={busy}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
