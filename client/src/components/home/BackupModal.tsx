/** Local backup and restore dialog: exports a verifiable backup package; before restoring, runs a preflight and keeps a restore point before overwriting. */
import { useState } from "react";
import { ChevronRight, Download, Upload, X } from "lucide-react";
import { api, runAction } from "@/lib/api";
import type { Notify } from "@/lib/views";
import { useDialogA11y } from "@/hooks/useDialogA11y";

export function BackupModal({
  onClose,
  notify,
}: {
  onClose: () => void;
  notify: Notify;
}) {
  const [selection, setSelection] = useState<MyEuclidBackupSelection | null>(
    null
  );
  const [busy, setBusy] = useState(false);
  const dialogRef = useDialogA11y(onClose);
  const exportBackup = () =>
    runAction({
      setBusy,
      notify,
      fallbackError: "Backup export failed",
      work: async () => {
        const result = await api().backup.export();
        if ("outputName" in result)
          notify(`Local backup exported: ${result.outputName}`);
      },
    });
  const selectRestore = () =>
    runAction({
      setBusy,
      notify,
      fallbackError: "Backup preflight failed",
      work: async () => {
        const result = await api().backup.selectForRestore();
        if (result.selection) setSelection(result.selection);
      },
    });
  const restore = () =>
    runAction({
      setBusy,
      notify,
      fallbackError: "Backup restore failed",
      work: async () => {
        if (!selection) return;
        await api().backup.restore(selection.token);
        notify("Backup restored; the workbench will reload the local archive");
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
        <button className="modal-close" onClick={onClose} aria-label="Close">
          <X size={19} />
        </button>
        <p className="eyebrow">LOCAL BACKUP · RESTORE</p>
        <h2>Local backup and restore</h2>
        <p className="modal-copy">
          The export package contains SQLite, original source files, answer
          attachments and a checksum manifest. Restoring overwrites the current
          local archive, automatically keeping a restore point before replacing
          it.
        </p>
        <div className="backup-actions">
          <button
            className="native-file-button"
            onClick={() => void exportBackup()}
            disabled={busy}
          >
            <Download size={22} />
            <span>
              <strong>Export the current archive</strong>
              <small>Generate a portable, verifiable backup package</small>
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
              <strong>Choose a backup package and preflight it</strong>
              <small>
                Verifies files and the manifest first, without overwriting
                immediately
              </small>
            </span>
            <ChevronRight size={17} />
          </button>
        </div>
        {selection && (
          <div className="restore-preflight">
            <p className="eyebrow">RESTORE PREVIEW</p>
            <h3>{selection.fileName}</h3>
            <div>
              <span>{selection.documentCount} documents</span>
              <span>{selection.responseCount} answer versions</span>
              <span>{selection.attachmentCount} attachments</span>
            </div>
            <p>
              This will overwrite the current local archive. Make sure you've
              exported the latest data you want to keep.
            </p>
            <button
              className="primary-button wide-button destructive-action"
              onClick={() => void restore()}
              disabled={busy}
            >
              Confirm overwrite and restore
            </button>
          </div>
        )}
        <div className="modal-actions">
          <button className="secondary-button" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
