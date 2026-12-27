/** Import dialog: the desktop app uses the system file picker; the browser preview offers demo tasks. */
import { t } from "@/lib/i18n";
import { useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  FolderOpen,
  Upload,
} from "lucide-react";
import { isDesktop, toUserMessage } from "@/lib/api";
import type { ImportKind } from "@/lib/views";
import { useDialogA11y } from "@/hooks/useDialogA11y";
import { useNotify } from "@/lib/toast";

export function ImportModal({
  kind,
  onClose,
  openTraining,
  desktopImport,
}: {
  kind: Exclude<ImportKind, null>;
  onClose: () => void;
  openTraining: () => void;
  desktopImport: (kind: MyEuclidImportKind) => Promise<number>;
}) {
  const notify = useNotify();
  const [fileName, setFileName] = useState("");
  const [step, setStep] = useState(1);
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const dialogRef = useDialogA11y(onClose);
  const isPaper = kind === "paper";
  const title =
    kind === "source"
      ? t("Import question documents")
      : isPaper
        ? t("Upload paper answers")
        : t("New online answer");
  const complete = async () => {
    setImportError(null);
    if (!isDesktop) {
      setStep(2);
      window.setTimeout(
        () =>
          notify(
            isPaper
              ? t("Paper answer demo task created")
              : t("Document demo task created")
          ),
        350
      );
      return;
    }
    try {
      setIsImporting(true);
      const count = await desktopImport(
        isPaper ? "paper_response" : "source_document"
      );
      if (!count) return;
      setStep(2);
      notify(
        isPaper
          ? t(
              "Archived {0} paper answers, awaiting question number review",
              count
            )
          : t("Archived {0} documents, awaiting OCR and split review", count)
      );
    } catch (error) {
      setImportError(
        toUserMessage(
          error,
          t("Import failed; check the documents and try again.")
        )
      );
    } finally {
      setIsImporting(false);
    }
  };
  if (kind === "answer")
    return (
      <div
        className="modal-backdrop"
        role="dialog"
        aria-modal="true"
        ref={dialogRef}
      >
        <div className="modal-card answer-modal">
          <h2>{t("Start an online answer")}</h2>
          <p>
            {t(
              "Choose a question to open the unified answer page. Typing, handwriting and paper attachments are saved to the same question along a timeline."
            )}
          </p>
          <div className="modal-actions">
            <button className="secondary-button" onClick={onClose}>
              {t("Cancel")}
            </button>
            <button
              className="primary-button"
              onClick={() => {
                onClose();
                openTraining();
              }}
            >
              {t("Open a sample problem")}
            </button>
          </div>
        </div>
      </div>
    );
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      ref={dialogRef}
    >
      <div className="modal-card">
        <h2>{title}</h2>
        {step === 1 ? (
          <>
            <p className="modal-copy">
              {t(
                "Original files stay on this Mac. {0}",
                isPaper
                  ? t(
                      "After submitting, it's archived page by page, and after review it enters the same scoring flow as online answers."
                    )
                  : t(
                      "After import, OCR text is generated for you to review and split item by item."
                    )
              )}
            </p>
            {isDesktop ? (
              <button
                className="native-file-button"
                onClick={() => void complete()}
                disabled={isImporting}
              >
                <FolderOpen size={23} />
                <span>
                  <strong>
                    {isImporting
                      ? t("Archiving local files…")
                      : t("Choose documents from this Mac")}
                  </strong>
                  <small>
                    {t(
                      "Imports through the native macOS file picker; multiple selection allowed"
                    )}
                  </small>
                </span>
                <ChevronRight size={17} />
              </button>
            ) : (
              <label className="drop-zone">
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.heic,.txt,.md"
                  onChange={event =>
                    setFileName(event.target.files?.[0]?.name ?? "")
                  }
                />
                <Upload size={24} />
                <strong>{fileName || t("Choose files")}</strong>
                <span>{t("Supports PDFs, images, scans and text")}</span>
              </label>
            )}
            {importError && (
              <p className="import-error">
                <CircleHelp size={14} /> {importError}
              </p>
            )}
            <div className="modal-actions">
              <button className="secondary-button" onClick={onClose}>
                {t("Cancel")}
              </button>
            </div>
          </>
        ) : (
          <div className="import-progress">
            <CheckCircle2 size={32} />
            <h3>
              {isPaper
                ? t("Answer sheet review task created")
                : t("Document review task created")}
            </h3>
            <p>
              {isPaper
                ? t(
                    "Next, question numbers, handwriting areas and answer ownership are recognized page by page."
                  )
                : t(
                    "Next, page numbers, split boundaries, OCR text and draft tags are shown."
                  )}
            </p>
            <div className="progress-steps">
              <span className="done">
                <Check size={13} /> {t("Original archived")}
              </span>
              <span>{t("Awaiting OCR")}</span>
              <span>{t("Review split")}</span>
            </div>
            <button className="primary-button wide-button" onClick={onClose}>
              {t("Back to the workbench")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
