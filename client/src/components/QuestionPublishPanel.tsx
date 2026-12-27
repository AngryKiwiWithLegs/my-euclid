/**
 * Euclid Archive: publishing to the question bank must combine a reviewed draft with human-entered training metadata.
 * The page only calls restricted local IPC; the source, problem statement and parts all keep their link back to the original OCR draft.
 */
import { t } from "@/lib/i18n";
import { Send, X } from "lucide-react";
import { useEffect, useState } from "react";
import { api, isDesktop, toUserMessage } from "@/lib/api";
import "./QuestionPublishPanel.css";
import { useNotify } from "@/lib/toast";

type PublishDraft = MyEuclidQuestionPublishInput["metadata"];
const split = (value: string) =>
  value
    .split(/[，,、]/)
    .map(item => item.trim())
    .filter(Boolean);
const initial = (draft: MyEuclidQuestionDraft): PublishDraft => ({
  sourceName: "Euclid",
  competitionYear: undefined,
  questionNumber: undefined,
  primaryTopic: "",
  secondaryTopics: [],
  difficulty: 3,
  questionType: "Proof",
  methods: [],
  proofRequired: false,
  estimatedMinutes: undefined,
  maximumPoints: undefined,
  scoringNotes: "",
  priority: 0,
  tags: [],
  subquestions: draft.subquestions.map(item => ({
    sourceSubquestionDraftId: item.id,
    ordinal: item.ordinal,
    label: item.label,
    promptText: item.text,
    maximumPoints: undefined,
  })),
});

export function QuestionPublishPanel({
  sourceDocumentId,
  drafts,
  onPublished,
  onClose,
}: {
  sourceDocumentId: string;
  drafts: MyEuclidQuestionDraft[];
  onPublished: () => Promise<void>;
  onClose: () => void;
}) {
  const notify = useNotify();
  const [metadata, setMetadata] = useState<Record<string, PublishDraft>>({});
  const [busy, setBusy] = useState(false);
  // Only initialize metadata when switching documents; editing drafts (a change in the drafts reference) must not reset fields the user has filled in.
  useEffect(() => {
    setMetadata(
      Object.fromEntries(
        drafts
          .filter(draft => draft.id)
          .map(draft => [draft.id!, initial(draft)])
      )
    );
  }, [sourceDocumentId]);
  const metaFor = (draft: MyEuclidQuestionDraft): PublishDraft =>
    metadata[draft.id!] ?? initial(draft);
  const update = (id: string, patch: Partial<PublishDraft>) =>
    setMetadata(current => {
      const draft = drafts.find(item => item.id === id);
      return {
        ...current,
        [id]: {
          ...(current[id] ?? (draft ? initial(draft) : ({} as PublishDraft))),
          ...patch,
        },
      };
    });
  const publish = async () => {
    if (!isDesktop) return;
    try {
      const inputs = drafts
        .filter(draft => draft.id)
        .map(draft => ({
          questionDraftId: draft.id!,
          metadata: metaFor(draft),
        }));
      if (!inputs.length)
        throw new Error(
          t(
            "Confirm the question and part split before publishing to the official question bank."
          )
        );
      setBusy(true);
      await api().review.publishQuestionDrafts(sourceDocumentId, inputs);
      await onPublished();
      onClose();
      notify(
        t(
          "Published {0} official questions; the source, page number, parts and tags are all traceable.",
          inputs.length
        )
      );
    } catch (error) {
      notify(
        toUserMessage(error, t("Failed to publish to the question bank."))
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="question-publish-panel">
      <div className="publish-panel-head">
        <div>
          <h3>{t("Complete the training metadata")}</h3>
        </div>
        <button className="text-action" onClick={onClose} disabled={busy}>
          <X size={15} /> {t("Close")}
        </button>
      </div>
      <p className="publish-note">
        {t(
          "Publishing never copies or overwrites the original; every official question links back to the confirmed draft, the original document and the page. Required fields are the source, main topic and question type."
        )}
      </p>
      {drafts
        .filter(draft => draft.id)
        .map(draft => {
          const meta = metaFor(draft);
          return (
            <article className="publish-question-card" key={draft.id}>
              <div className="publish-question-title">
                <span>{draft.label}</span>
                <div>
                  <strong>{draft.title || t("Untitled question")}</strong>
                  <small>
                    {t(
                      "Original page link: {0}… · parts {1}",
                      draft.pageId.slice(0, 8),
                      draft.subquestions.length
                    )}
                  </small>
                </div>
              </div>
              <div className="publish-grid">
                <label>
                  {t("Source *")}
                  <input
                    value={meta.sourceName}
                    onChange={event =>
                      update(draft.id!, { sourceName: event.target.value })
                    }
                    placeholder={t("For example: Euclid")}
                  />
                </label>
                <label>
                  {t("Year")}
                  <input
                    type="number"
                    value={meta.competitionYear ?? ""}
                    onChange={event =>
                      update(draft.id!, {
                        competitionYear: event.target.value
                          ? Number(event.target.value)
                          : undefined,
                      })
                    }
                    placeholder={t("For example: 2025")}
                  />
                </label>
                <label>
                  {t("Question number")}
                  <input
                    type="number"
                    value={meta.questionNumber ?? ""}
                    onChange={event =>
                      update(draft.id!, {
                        questionNumber: event.target.value
                          ? Number(event.target.value)
                          : undefined,
                      })
                    }
                    placeholder={t("For example: 7")}
                  />
                </label>
                <label>
                  {t("Main topic *")}
                  <input
                    value={meta.primaryTopic}
                    onChange={event =>
                      update(draft.id!, { primaryTopic: event.target.value })
                    }
                    placeholder={t("For example: sequences and recurrences")}
                  />
                </label>
                <label>
                  {t("Question type *")}
                  <input
                    value={meta.questionType}
                    onChange={event =>
                      update(draft.id!, { questionType: event.target.value })
                    }
                    placeholder={t("For example: Proof")}
                  />
                </label>
                <label>
                  {t("Difficulty (1–5)")}
                  <select
                    value={meta.difficulty ?? ""}
                    onChange={event =>
                      update(draft.id!, {
                        difficulty: event.target.value
                          ? Number(event.target.value)
                          : undefined,
                      })
                    }
                  >
                    <option value="">{t("Not set")}</option>
                    {[1, 2, 3, 4, 5].map(value => (
                      <option value={value} key={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("Estimated time (minutes)")}
                  <input
                    type="number"
                    min="1"
                    max="300"
                    value={meta.estimatedMinutes ?? ""}
                    onChange={event =>
                      update(draft.id!, {
                        estimatedMinutes: event.target.value
                          ? Number(event.target.value)
                          : undefined,
                      })
                    }
                  />
                </label>
                <label>
                  {t("Full marks")}
                  <input
                    type="number"
                    min="0.5"
                    max="100"
                    step="0.5"
                    value={meta.maximumPoints ?? ""}
                    onChange={event =>
                      update(draft.id!, {
                        maximumPoints: event.target.value
                          ? Number(event.target.value)
                          : undefined,
                      })
                    }
                  />
                </label>
                <label className="span-two">
                  {t("Secondary topics (comma-separated)")}
                  <input
                    value={meta.secondaryTopics.join(", ")}
                    onChange={event =>
                      update(draft.id!, {
                        secondaryTopics: split(event.target.value),
                      })
                    }
                    placeholder={t("For example: induction, invariants")}
                  />
                </label>
                <label className="span-two">
                  {t("Common methods (comma-separated)")}
                  <input
                    value={meta.methods.join(", ")}
                    onChange={event =>
                      update(draft.id!, { methods: split(event.target.value) })
                    }
                    placeholder={t(
                      "For example: construction, proof by contradiction"
                    )}
                  />
                </label>
                <label className="span-two">
                  {t("Custom tags (format: category:value, comma-separated)")}
                  <input
                    value={meta.tags
                      .map(tag => `${tag.category}:${tag.value}`)
                      .join(", ")}
                    onChange={event =>
                      update(draft.id!, {
                        tags: split(event.target.value).map(value => {
                          const [category, ...rest] = value.split(":");
                          return {
                            category: category.trim() || "Custom",
                            value: rest.join(":").trim() || category.trim(),
                          };
                        }),
                      })
                    }
                    placeholder={t(
                      "For example: topic:number theory, priority:mistakes"
                    )}
                  />
                </label>
                <label className="span-two">
                  {t("Scoring points and grading notes")}
                  <textarea
                    value={meta.scoringNotes}
                    onChange={event =>
                      update(draft.id!, { scoringNotes: event.target.value })
                    }
                    placeholder={t(
                      "Record key scoring points, proof completeness requirements or grading notes."
                    )}
                  />
                </label>
                <label className="proof-check">
                  <input
                    type="checkbox"
                    checked={meta.proofRequired}
                    onChange={event =>
                      update(draft.id!, { proofRequired: event.target.checked })
                    }
                  />{" "}
                  {t("Requires a complete proof")}
                </label>
                <label className="priority-select">
                  {t("Training priority")}
                  <select
                    value={meta.priority}
                    onChange={event =>
                      update(draft.id!, {
                        priority: Number(event.target.value),
                      })
                    }
                  >
                    {[0, 1, 2, 3, 4, 5].map(value => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {draft.subquestions.length > 0 && (
                <div className="publish-subs">
                  <strong>{t("Parts and their sources")}</strong>
                  {draft.subquestions.map(sub => (
                    <div key={sub.id ?? `${sub.ordinal}-${sub.label}`}>
                      <span>{sub.label}</span>
                      <small>{sub.text || t("No part text")}</small>
                    </div>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      <div className="publish-actions">
        <button className="secondary-button" onClick={onClose} disabled={busy}>
          {t("Back to review")}
        </button>
        <button
          className="primary-button"
          onClick={() => void publish()}
          disabled={busy || !drafts.some(draft => draft.id)}
        >
          <Send size={15} />{" "}
          {busy ? t("Publishing…") : t("Publish to the official question bank")}
        </button>
      </div>
    </section>
  );
}
