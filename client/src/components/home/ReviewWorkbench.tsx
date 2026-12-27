/** Review workbench: OCR revision, area-selection recognition, question splitting and the publish entry point; AI automatic review is off by default and turned on explicitly by the user. */
import { t } from "@/lib/i18n";
import { useEffect, useState } from "react";
import {
  Archive,
  Check,
  CheckCircle2,
  FileSearch,
  FileText,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { OcrRegionSelector } from "@/components/OcrRegionSelector";
import { QuestionPublishPanel } from "@/components/QuestionPublishPanel";
import { api, isDesktop, runAction, toUserMessage } from "@/lib/api";
import { STORAGE_KEYS, readLocalFlag, writeLocalFlag } from "@/lib/constants";
import { Toolbar } from "@/components/Toolbar";
import { useNotify } from "@/lib/toast";

export function ReviewWorkbench({
  documents,
  refreshDocuments,
}: {
  documents: MyEuclidReviewDocumentSummary[];
  refreshDocuments: () => Promise<void>;
}) {
  const notify = useNotify();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<MyEuclidReviewDocumentDetail | null>(
    null
  );
  const [pageId, setPageId] = useState<string | null>(null);
  const [pageText, setPageText] = useState("");
  const [drafts, setDrafts] = useState<MyEuclidQuestionDraft[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagePreview, setPagePreview] =
    useState<MyEuclidReviewPagePreview | null>(null);
  const [recognizingRegion, setRecognizingRegion] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [savingDrafts, setSavingDrafts] = useState(false);
  const [savingPage, setSavingPage] = useState(false);
  const [autoBusy, setAutoBusy] = useState(false);
  const [autoOn, setAutoOn] = useState(() =>
    readLocalFlag(STORAGE_KEYS.autoReview, false)
  );

  const toggleAuto = () => {
    const next = !autoOn;
    writeLocalFlag(STORAGE_KEYS.autoReview, next);
    setAutoOn(next);
    notify(
      next
        ? t(
            "On: automatic AI review and publishing after import, with no clicks needed."
          )
        : t("Off: after import, review must be triggered manually here.")
    );
  };

  const runAutoReview = () =>
    runAction({
      setBusy: setAutoBusy,
      notify,
      fallbackError: t("AI automatic review failed"),
      work: async () => {
        notify(
          t(
            "AI automatic review started: proofreading OCR, splitting and publishing to the question bank. This may take a few minutes; please keep the network connected."
          ),
          15000
        );
        const summary = await api().ai.autoReviewAll();
        const detailText = summary.documents
          .map(item =>
            t(
              "“{0}”: proofread {1} pages, published {2} questions{3}",
              item.originalName,
              item.pagesReviewed,
              item.questionsPublished,
              item.warnings?.length
                ? t(" (warnings: {0})", item.warnings.join("; "))
                : ""
            )
          )
          .join("; ");
        notify(
          t(
            "AI automatic review done ({0} · {1}): {2}{3}",
            summary.providerLabel,
            summary.model,
            detailText || t("no documents processed"),
            summary.failures.length
              ? t("; unfinished → {0}", summary.failures.join("; "))
              : ""
          ),
          20000
        );
        await refreshDocuments();
        if (selectedId) {
          const next = await api().review.getDocument(selectedId);
          if (next) {
            setDetail(next);
            setDrafts(next.questions ?? []);
          }
        }
      },
    });

  useEffect(() => {
    if (!selectedId && documents[0])
      setSelectedId(documents[0].sourceDocumentId);
  }, [documents, selectedId]);
  useEffect(() => {
    if (!selectedId || !isDesktop) return;
    void (async () => {
      try {
        setLoading(true);
        const next = await api().review.getDocument(selectedId);
        setDetail(next);
        setPageId(next?.pages[0]?.id ?? null);
        setPageText(next?.pages[0]?.ocrText ?? "");
        setDrafts(next?.questions ?? []);
      } catch (error) {
        notify(toUserMessage(error, t("Failed to read the review archive")));
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);
  const activePage = detail?.pages.find(page => page.id === pageId) ?? null;
  useEffect(() => {
    let cancelled = false;
    setPagePreview(null);
    if (!pageId || !isDesktop)
      return () => {
        cancelled = true;
      };
    void (async () => {
      try {
        const preview = await api().review.getPagePreview(pageId);
        if (!cancelled) setPagePreview(preview);
      } catch (error) {
        if (!cancelled)
          setPagePreview({
            pageId,
            pageNumber: activePage?.pageNumber ?? 0,
            sourceKind: "text",
            available: false,
            reason: toUserMessage(
              error,
              t("Unable to generate the local page preview.")
            ),
          });
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageId]);
  const selectPage = (nextPageId: string) => {
    setPageId(nextPageId);
    setPageText(
      detail?.pages.find(page => page.id === nextPageId)?.ocrText ?? ""
    );
  };
  const savePage = () =>
    runAction({
      setBusy: setSavingPage,
      notify,
      fallbackError: t("Failed to save this page's OCR"),
      work: async () => {
        if (!pageId || !selectedId)
          throw new Error(t("Choose the page to save first."));
        await api().review.updatePageOcr(pageId, pageText);
        const next = await api().review.getDocument(selectedId);
        setDetail(next);
        await refreshDocuments();
        notify(t("This page's OCR text was saved and marked as reviewed"));
      },
    });
  const addQuestion = () => {
    if (!detail?.pages[0]) return;
    setDrafts(current => [
      ...current,
      {
        pageId: activePage?.id ?? detail.pages[0].id,
        label: t("Question {0}", current.length + 1),
        title: t("Untitled question"),
        promptText: activePage?.ocrText ?? "",
        ordinal: current.length + 1,
        subquestions: [],
      },
    ]);
  };
  const updateDraft = (
    index: number,
    key: keyof Omit<MyEuclidQuestionDraft, "subquestions">,
    value: string | number
  ) =>
    setDrafts(current =>
      current.map((draft, draftIndex) =>
        draftIndex === index ? { ...draft, [key]: value } : draft
      )
    );
  const saveDrafts = () =>
    runAction({
      setBusy: setSavingDrafts,
      notify,
      fallbackError: t(
        "Failed to save the question drafts. Check each question's number, problem text and source page."
      ),
      work: async () => {
        if (!selectedId) throw new Error(t("Choose a document first."));
        const invalidDraft = drafts.find(
          draft =>
            !draft.label.trim() ||
            (!draft.promptText.trim() && !draft.subquestions.length)
        );
        if (invalidDraft)
          throw new Error(
            t(
              "Fill in the number and problem text for every question before confirming them into the question archive."
            )
          );
        await api().review.saveQuestionDrafts(selectedId, drafts);
        const next = await api().review.getDocument(selectedId);
        if (!next)
          throw new Error(
            t(
              "The question drafts were saved, but the current document couldn't be read again. Reopen the review workbench to confirm."
            )
          );
        setDetail(next);
        setDrafts(next.questions);
        await refreshDocuments();
        notify(
          t(
            "Question and part split confirmed and written to the local archive."
          )
        );
      },
    });
  const recognizeRegion = (rect: MyEuclidNormalizedRect) =>
    runAction({
      setBusy: setRecognizingRegion,
      notify,
      fallbackError: t("Local OCR failed"),
      work: async () => {
        if (!pageId || !selectedId) throw new Error(t("Choose a page first."));
        await api().review.recognizeRegion({ pageId, rect });
        const next = await api().review.getDocument(selectedId);
        setDetail(next);
        await refreshDocuments();
        notify(
          t(
            "Local OCR saved as separate evidence; review it before adopting the text."
          )
        );
      },
    });
  const adoptRegionText = (text: string) => {
    if (!text.trim()) return;
    setPageText(current =>
      current.trim() ? `${current.trim()}\n\n${text.trim()}` : text.trim()
    );
    notify(
      t(
        "Locally recognized text added to the editor; this page's OCR is confirmed only after saving."
      )
    );
  };

  if (!isDesktop)
    return (
      <>
        <Toolbar title={t("Review workbench")} />
        <div className="view-shell">
          <div className="review-empty">
            <FileSearch size={32} />
            <h3>
              {t("The browser preview doesn't access your local documents.")}
            </h3>
            <p>
              {t(
                "Use `pnpm dev:desktop` to launch the desktop version; after importing documents, review pages, OCR text, questions and parts here."
              )}
            </p>
          </div>
        </div>
      </>
    );
  if (!documents.length)
    return (
      <>
        <Toolbar title={t("Review workbench")} />
        <div className="view-shell">
          <div className="review-empty">
            <Archive size={32} />
            <h3>{t("No documents awaiting review yet.")}</h3>
            <p>
              {t(
                "After importing PDFs, images or paper answers from the “Workbench” or the “Question bank archive”, the system creates page records locally and lists them here."
              )}
            </p>
          </div>
        </div>
      </>
    );
  return (
    <>
      <Toolbar
        title={t("Review workbench")}
        subtitle={t("Check recognized text and split questions")}
      >
        <label className="toolbar-check">
          <input type="checkbox" checked={autoOn} onChange={toggleAuto} />
          {t("Auto-review after import")}
        </label>
        <button
          className="secondary-button"
          disabled={autoBusy}
          onClick={() => void runAutoReview()}
        >
          {autoBusy ? t("AI reviewing…") : t("Run AI review")}
        </button>
      </Toolbar>
      <div className="view-shell review-view">
        <div className="review-layout">
          <aside className="review-doc-list">
            <p className="section-label">
              {t("Documents · {0}", documents.length)}
            </p>
            {documents.map(document => (
              <button
                key={document.sourceDocumentId}
                className={
                  selectedId === document.sourceDocumentId ? "is-selected" : ""
                }
                onClick={() => setSelectedId(document.sourceDocumentId)}
              >
                <FileText size={16} />
                <span>
                  <strong>{document.originalName}</strong>
                  <small>
                    {t(
                      "{0} · {1} pages",
                      document.kind === "paper_response"
                        ? t("Paper answer")
                        : t("Question document"),
                      document.pageCount
                    )}
                  </small>
                </span>
                <i>
                  {document.reviewStatus === "needs_review"
                    ? t("To review")
                    : t("Reviewed")}
                </i>
              </button>
            ))}
          </aside>
          <section className="review-page-panel">
            {loading || !detail ? (
              <div className="review-loading">
                {t("Reading the local review archive…")}
              </div>
            ) : (
              <>
                <div className="review-panel-head">
                  <div>
                    <h3>{detail.originalName}</h3>
                  </div>
                  <span className="status-pill">
                    {activePage?.ocrStatus === "failed"
                      ? t("OCR to retry")
                      : activePage?.ocrStatus === "pending"
                        ? t("Awaiting OCR")
                        : t("Ready for human confirmation")}
                  </span>
                </div>
                <div className="page-tabs">
                  {detail.pages.map(page => (
                    <button
                      key={page.id}
                      className={pageId === page.id ? "is-selected" : ""}
                      onClick={() => selectPage(page.id)}
                    >
                      {t("P.{0}", page.pageNumber)}
                      <small>
                        {page.ocrStatus === "extracted"
                          ? t("Extracted")
                          : page.ocrStatus === "failed"
                            ? t("Failed")
                            : t("Pending")}
                      </small>
                    </button>
                  ))}
                </div>
                <div className="original-preview">
                  <span className="page-watermark">
                    {activePage
                      ? String(activePage.pageNumber).padStart(2, "0")
                      : "—"}
                  </span>
                  <div>
                    <strong>{t("Original page number linked")}</strong>
                    <small>
                      {t(
                        "Local recognition from a drag selection is kept separately, and enters this page's human OCR only when you click to adopt it and save."
                      )}
                    </small>
                  </div>
                </div>
                <OcrRegionSelector
                  preview={pagePreview}
                  regions={activePage?.regions ?? []}
                  isBusy={recognizingRegion}
                  onRecognize={recognizeRegion}
                  onUseText={adoptRegionText}
                />
                <label className="ocr-editor">
                  <span>
                    <strong>{t("OCR text")}</strong>
                    <small>
                      {t(
                        "Recognition errors can be corrected directly; after saving it's kept as the human-reviewed version."
                      )}
                    </small>
                  </span>
                  <textarea
                    value={pageText}
                    onChange={event => setPageText(event.target.value)}
                    placeholder={t("Text extracted by local OCR appears here.")}
                  />
                </label>
                <div className="review-actions">
                  <span>
                    {activePage?.reviewStatus === "confirmed" ? (
                      <>
                        <CheckCircle2 size={15} />{" "}
                        {t("This page's text is confirmed")}
                      </>
                    ) : (
                      t("Save this page's text after editing")
                    )}
                  </span>
                  <button
                    className="primary-button"
                    onClick={() => void savePage()}
                    disabled={savingPage}
                  >
                    <Save size={15} />{" "}
                    {savingPage ? t("Saving…") : t("Save this page's OCR")}
                  </button>
                </div>
              </>
            )}
          </section>
          <section className="draft-panel">
            {detail && (
              <>
                <div className="review-panel-head">
                  <div>
                    <h3>{t("Question and part split")}</h3>
                  </div>
                  <button className="icon-label" onClick={addQuestion}>
                    <Plus size={15} /> {t("Add question")}
                  </button>
                </div>
                <p className="draft-note">
                  {t(
                    "AI Automatic review is off by default; when on, questions are split and published automatically on import. This panel is for viewing and revising drafts; after revising, rerun AI review to publish again."
                  )}
                </p>
                <div className="draft-list">
                  {drafts.map((draft, index) => (
                    <article
                      key={`${draft.id ?? "new"}-${index}`}
                      className="draft-card"
                    >
                      <div className="draft-card-head">
                        <span className="draft-index">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <input
                          value={draft.label}
                          onChange={event =>
                            updateDraft(index, "label", event.target.value)
                          }
                          aria-label={t("Question number")}
                        />
                        <button
                          className="remove-draft"
                          onClick={() =>
                            setDrafts(current =>
                              current.filter(
                                (_, draftIndex) => draftIndex !== index
                              )
                            )
                          }
                          aria-label={t("Delete question draft")}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                      <input
                        className="draft-title"
                        value={draft.title}
                        onChange={event =>
                          updateDraft(index, "title", event.target.value)
                        }
                        aria-label={t("Question title")}
                      />
                      <textarea
                        value={draft.promptText}
                        onChange={event =>
                          updateDraft(index, "promptText", event.target.value)
                        }
                        aria-label={t("Question text")}
                      />
                      <label className="draft-page-select">
                        {t("Source page")}
                        <select
                          value={draft.pageId}
                          onChange={event =>
                            updateDraft(index, "pageId", event.target.value)
                          }
                        >
                          {detail.pages.map(page => (
                            <option key={page.id} value={page.id}>
                              {t("Page {0}", page.pageNumber)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </article>
                  ))}
                  {!drafts.length && (
                    <div className="no-drafts">
                      <Sparkles size={17} />{" "}
                      {t(
                        "Add a question first, or wait for later automatic split suggestions."
                      )}
                    </div>
                  )}
                </div>
                <button
                  className="primary-button wide-button"
                  onClick={() => {
                    if (!drafts.length) {
                      notify(
                        t(
                          "First click “Add question”, then fill in the question number and problem text and confirm."
                        )
                      );
                      return;
                    }
                    void saveDrafts();
                  }}
                  disabled={savingDrafts}
                >
                  <Check size={15} />{" "}
                  {savingDrafts
                    ? t("Confirming…")
                    : drafts.length
                      ? t("Confirm and write to the question archive")
                      : t("Add a question before confirming")}
                </button>
                {drafts.some(draft => draft.id) && (
                  <button
                    className="icon-label"
                    onClick={() => setPublishing(value => !value)}
                  >
                    <CheckCircle2 size={14} />{" "}
                    {publishing
                      ? t("Hide manual publish options")
                      : t(
                          "Manual publish options (AI has already published automatically; usually not needed)"
                        )}
                  </button>
                )}
                {publishing && (
                  <div className="publish-drawer">
                    <QuestionPublishPanel
                      sourceDocumentId={selectedId!}
                      drafts={drafts}
                      onClose={() => setPublishing(false)}
                      onPublished={async () => {
                        const next = await api().review.getDocument(
                          selectedId!
                        );
                        setDetail(next);
                        setDrafts(next?.questions ?? []);
                      }}
                    />
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
