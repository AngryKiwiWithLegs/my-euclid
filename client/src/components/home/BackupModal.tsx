/** Local backup and restore dialog: exports a verifiable backup package; before restoring, runs a preflight and keeps a restore point before overwriting. */
import { t } from "@/lib/i18n";
import { useState } from "react";
import { ChevronRight, Download, Upload } from "lucide-react";
import { api, runAction } from "@/lib/api";
import { useDialogA11y } from "@/hooks/useDialogA11y";
import { useNotify } from "@/lib/toast";

export function BackupModal({ onClose }: { onClose: () => void }) {
  const notify = useNotify();
  const [selection, setSelection] = useState<MyEuclidBackupSelection | null>(
    null
  );
  const [busy, setBusy] = useState(false);
  const dialogRef = useDialogA11y(onClose);
  const exportBackup = () =>
    runAction({
      setBusy,
      notify,
      fallbackError: t("Backup export failed"),
      work: async () => {
        const result = await api().backup.export();
        if ("outputName" in result)
          notify(t("Local backup exported: {0}", result.outputName));
      },
    });
  const selectRestore = () =>
    runAction({
      setBusy,
      notify,
      fallbackError: t("Backup preflight failed"),
      work: async () => {
        const result = await api().backup.selectForRestore();
        if (result.selection) setSelection(result.selection);
      },
    });
  const restore = () =>
    runAction({
      setBusy,
      notify,
      fallbackError: t("Backup restore failed"),
      work: async () => {
        if (!selection) return;
        await api().backup.restore(selection.token);
        notify(
          t("Backup restored; the workbench will reload the local archive")
        );
        onClose();
        window.setTimeout(() => window.location.reload(), 800);
      },
    });
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      ref={dialogRef}
    >
      <div className="modal-card backup-modal">
        <h2>{t("Local backup and restore")}</h2>
        <p className="modal-copy">
          {t(
            "The export package contains SQLite, original source files, answer attachments and a checksum manifest. Restoring overwrites the current local archive, automatically keeping a restore point before replacing it."
          )}
        </p>
        <div className="backup-actions">
          <button
            className="native-file-button"
            onClick={() => void exportBackup()}
            disabled={busy}
          >
            <Download size={22} />
            <span>
              <strong>{t("Export the current archive")}</strong>
              <small>
                {t("Generate a portable, verifiable backup package")}
              </small>
            </span>
            <ChevronRight size={17} />
          </button>
          <button
            className="native-file-button"
            onClick={() => void selectRestore()}
            disabled={busy}
          >
            <Upload size={22} />
            <span>
              <strong>{t("Choose a backup package and preflight it")}</strong>
              <small>
                {t(
                  "Verifies files and the manifest first, without overwriting immediately"
                )}
              </small>
            </span>
            <ChevronRight size={17} />
          </button>
        </div>
        {selection && (
          <div className="restore-preflight">
            <h3>{selection.fileName}</h3>
            <div>
              <span>{t("{0} documents", selection.documentCount)}</span>
              <span>{t("{0} answer versions", selection.responseCount)}</span>
              <span>{t("{0} attachments", selection.attachmentCount)}</span>
            </div>
            <p>
              {t(
                "This will overwrite the current local archive. Make sure you've exported the latest data you want to keep."
              )}
            </p>
            <button
              className="primary-button wide-button destructive-action"
              onClick={() => void restore()}
              disabled={busy}
            >
              {t("Confirm overwrite and restore")}
            </button>
          </div>
        )}
        <div className="modal-actions">
          <button className="secondary-button" onClick={onClose}>
            {t("Close")}
          </button>
        </div>
      </div>
    </div>
  );
}
