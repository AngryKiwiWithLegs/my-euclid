/** Local user profile: saves only the display name in the interface; no sign-up or sign-in needed. */
import { t } from "@/lib/i18n";
import { useState } from "react";
import { Check } from "lucide-react";
import { STORAGE_KEYS } from "@/lib/constants";
import { useDialogA11y } from "@/hooks/useDialogA11y";
import { useNotify } from "@/lib/toast";

export function LocalProfileModal({
  currentName,
  onClose,
  onSaved,
}: {
  currentName: string;
  onClose: () => void;
  onSaved: (name: string) => void;
}) {
  const notify = useNotify();
  const [name, setName] = useState(currentName);
  const dialogRef = useDialogA11y(onClose);
  const save = () => {
    const next = name.trim().slice(0, 24);
    try {
      window.localStorage.setItem(STORAGE_KEYS.localUserName, next);
    } catch {
      /* Local profile display falls back to in-session state */
    }
    onSaved(next);
    notify(
      t(
        "Local user profile saved; My Euclid doesn't need you to sign up or sign in."
      )
    );
    onClose();
  };
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="local-profile-title"
      ref={dialogRef}
    >
      <div className="modal-card answer-modal">
        <h2 id="local-profile-title">{t("Local user")}</h2>
        <p>
          {t(
            "My Euclid is a personal offline exam-prep tool, with no user sign-up or external account sign-in needed. This name is saved only on the current device, for display in the interface."
          )}
        </p>
        <label className="ocr-editor">
          <span>
            <strong>{t("Display name")}</strong>
            <small>{t("Up to 24 characters")}</small>
          </span>
          <input
            value={name}
            onChange={event => setName(event.target.value)}
            placeholder={t("Me")}
            maxLength={24}
            autoFocus
          />
        </label>
        <div className="modal-actions">
          <button className="secondary-button" onClick={onClose}>
            {t("Cancel")}
          </button>
          <button className="primary-button" onClick={save}>
            <Check size={15} /> {t("Save local profile")}
          </button>
        </div>
      </div>
    </div>
  );
}
