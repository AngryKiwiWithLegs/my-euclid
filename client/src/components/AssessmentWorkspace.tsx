/**
 * Euclid Archive: auditable scoring and report views.
 * Shows only real local data; when AI isn't configured it's clearly left empty, never replaced by demo scores or fabricated conclusions.
 */
import { getLocale, t, translateMessage } from "@/lib/i18n";
import {
  BarChart3,
  BookOpenCheck,
  ChevronRight,
  CircleAlert,
  FileCheck2,
  Gauge,
  Plus,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { AiAssessmentWizard } from "./AiAssessmentWizard";
import { AssessmentDiffPanel } from "./AssessmentDiffPanel";
import { api, isDesktop, toUserMessage } from "@/lib/api";
import { MathText } from "./MathText";
import { OfficialSolution } from "./OfficialSolution";
import { answerFormatName, questionToText } from "@/lib/ui";
import "./AssessmentWorkspace.css";
import { useNotify } from "@/lib/toast";
import { Toolbar } from "./Toolbar";

const categoryNames: Record<MyEuclidMistakeCategory, string> = {
  conceptual: "Concept",
  method: "Method",
  reasoning: "Reasoning",
  completeness: "Completeness",
  calculation: "Calculation",
  communication: "Communication",
  time: "Time",
  other: "Other",
};
const severityNames: Record<MyEuclidMistakeSeverity, string> = {
  minor: "Minor",
  moderate: "Moderate",
  major: "Major",
};
const percent = (value: number | null) =>
  value === null ? "—" : `${Math.round(value * 100)}%`;
const newUid = () => crypto.randomUUID();

type FormState = {
  sessionId: string;
  responseId: string;
  scoreAwarded: number;
  scoreMaximum: number;
  summary: string;
  overallFeedback: string;
  evidence: Array<MyEuclidAssessmentEvidence & { uid: string }>;
  mistakes: Array<MyEuclidAssessmentMistake & { uid: string }>;
  modules: Array<MyEuclidAssessmentModule & { uid: string }>;
};
const initialForm = (): FormState => ({
  sessionId: "",
  responseId: "",
  scoreAwarded: 0,
  scoreMaximum: 0,
  summary: "",
  overallFeedback: "",
  evidence: [],
  mistakes: [],
  modules: [],
});
const reOrdinal = <T extends { ordinal: number }>(items: T[]) =>
  items.map((item, index) => ({ ...item, ordinal: index + 1 }));
const stripUid = <T extends { uid: string }>({
  uid: _uid,
  ...rest
}: T): Omit<T, "uid"> => rest;

function AiReadiness({ openSettings }: { openSettings: () => void }) {
  const [registry, setRegistry] = useState<MyEuclidAiProviderRegistry | null>(
    null
  );
  useEffect(() => {
    const load = () =>
      void api()
        .ai.getProviderRegistry()
        .then(setRegistry)
        .catch(() => setRegistry(null));
    load();
    // Services are edited in the Settings window; pick the changes up on return
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, []);
  const provider = registry?.providers.find(item => item.isDefault);
  return (
    <div className="ai-readiness">
      <Sparkles size={16} />
      <div>
        <strong>
          {provider
            ? t("Default AI service: {0}", provider.providerLabel)
            : t("No default AI service chosen")}
        </strong>
        <p>
          {provider
            ? t(
                "{0} · every grading still needs you to confirm what's sent.",
                provider.model
              )
            : registry?.secureStorageAvailable
              ? t("First add a provider in Settings and set a default.")
              : t(
                  "macOS Keychain is currently unavailable, so service keys can't be saved."
                )}
        </p>
      </div>
      <button className="text-action" onClick={openSettings}>
        {t("AI settings…")}
      </button>
    </div>
  );
}

function EvidenceRow({
  item,
  onChange,
  onRemove,
}: {
  item: MyEuclidAssessmentEvidence & { uid: string };
  onChange: (next: MyEuclidAssessmentEvidence & { uid: string }) => void;
  onRemove: () => void;
}) {
  return (
    <article className="assessment-edit-row evidence-edit">
      <div className="assessment-edit-head">
        <span>{t("Scoring criterion {0}", item.ordinal)}</span>
        <button
          type="button"
          onClick={onRemove}
          aria-label={t("Delete scoring criterion")}
        >
          <Trash2 size={14} />
        </button>
      </div>
      <input
        value={item.criterion}
        onChange={event => onChange({ ...item, criterion: event.target.value })}
        placeholder={t(
          "Scoring point, for example: construct an invariant and verify it"
        )}
      />
      <div className="score-pair">
        <label>
          {t("Full marks")}
          <input
            type="number"
            min="0"
            value={item.maximumPoints}
            onChange={event =>
              onChange({ ...item, maximumPoints: Number(event.target.value) })
            }
          />
        </label>
        <label>
          {t("Points")}
          <input
            type="number"
            min="0"
            value={item.awardedPoints}
            onChange={event =>
              onChange({ ...item, awardedPoints: Number(event.target.value) })
            }
          />
        </label>
      </div>
      <textarea
        value={item.rationale}
        onChange={event => onChange({ ...item, rationale: event.target.value })}
        placeholder={t(
          "Rationale: explain how points are awarded or deducted for this item"
        )}
      />
      <textarea
        value={item.responseQuote}
        onChange={event =>
          onChange({ ...item, responseQuote: event.target.value })
        }
        placeholder={t("Matching excerpt from the answer (optional)")}
      />
    </article>
  );
}

function AssessmentEditor({
  sessions,
  busy,
  onSaved,
}: {
  sessions: MyEuclidPracticeSession[];
  busy: boolean;
  onSaved: () => Promise<void>;
}) {
  const notify = useNotify();
  const [form, setForm] = useState<FormState>(initialForm);
  const selectedSession = sessions.find(
    session => session.id === form.sessionId
  );
  const availableResponses = selectedSession?.responses ?? [];
  useEffect(() => {
    if (!form.sessionId && sessions[0])
      setForm(current => ({
        ...current,
        sessionId: sessions[0].id,
        responseId: sessions[0].responses[0]?.id ?? "",
      }));
  }, [sessions, form.sessionId]);
  const [question, setQuestion] = useState<MyEuclidQuestionBankQuestion | null>(
    null
  );
  useEffect(() => {
    setQuestion(null);
    if (!form.sessionId || !isDesktop) return;
    let cancelled = false;
    api()
      .library.getSessionQuestion(form.sessionId)
      .then(next => {
        if (cancelled) return;
        setQuestion(next);
        if (next?.maximumPoints)
          setForm(current => ({
            ...current,
            scoreMaximum: current.scoreMaximum || next.maximumPoints!,
          }));
      })
      .catch(() => {
        /* Scoring also works without the original question */
      });
    return () => {
      cancelled = true;
    };
  }, [form.sessionId]);
  const updateEvidence = (
    index: number,
    next: MyEuclidAssessmentEvidence & { uid: string }
  ) =>
    setForm(current => ({
      ...current,
      evidence: current.evidence.map((item, itemIndex) =>
        itemIndex === index ? next : item
      ),
    }));
  const save = async (status: MyEuclidAssessmentStatus) => {
    if (!isDesktop) return;
    try {
      if (!form.sessionId || !form.responseId)
        throw new Error(t("Choose a local answer version first."));
      if (status === "confirmed") {
        const maximum = form.evidence.reduce(
          (sum, item) => sum + item.maximumPoints,
          0
        );
        const awarded = form.evidence.reduce(
          (sum, item) => sum + item.awardedPoints,
          0
        );
        if (!form.evidence.length)
          throw new Error(
            t("Confirming a score needs at least one scoring criterion.")
          );
        if (
          Math.abs(maximum - form.scoreMaximum) > 0.001 ||
          Math.abs(awarded - form.scoreAwarded) > 0.001
        )
          throw new Error(
            t(
              "The points and maximums in the scoring criteria must add up to the total score."
            )
          );
      }
      await api().assessment.saveManual({
        ...form,
        status,
        evidence: reOrdinal(form.evidence).map(stripUid),
        mistakes: reOrdinal(form.mistakes).map(stripUid),
        modules: reOrdinal(form.modules).map(stripUid),
      });
      setForm(initialForm());
      await onSaved();
      notify(
        status === "confirmed"
          ? t("Local score record confirmed and added to report aggregation.")
          : t("Score draft saved to the local archive.")
      );
    } catch (error) {
      notify(toUserMessage(error, t("Failed to save the score record")));
    }
  };
  const addEvidence = () =>
    setForm(current => ({
      ...current,
      evidence: [
        ...current.evidence,
        {
          uid: newUid(),
          criterion: "",
          maximumPoints: 0,
          awardedPoints: 0,
          rationale: "",
          responseQuote: "",
          ordinal: current.evidence.length + 1,
        },
      ],
    }));
  const addMistake = () =>
    setForm(current => ({
      ...current,
      mistakes: [
        ...current.mistakes,
        {
          uid: newUid(),
          category: "reasoning",
          module: "",
          severity: "moderate",
          note: "",
          ordinal: current.mistakes.length + 1,
        },
      ],
    }));
  const addModule = () =>
    setForm(current => ({
      ...current,
      modules: [
        ...current.modules,
        {
          uid: newUid(),
          module: "",
          awardedPoints: 0,
          maximumPoints: 1,
          note: "",
          ordinal: current.modules.length + 1,
        },
      ],
    }));
  return (
    <section className="assessment-editor">
      <div className="assessment-section-head">
        <div>
          <h3>{t("Create a manual score record")}</h3>
        </div>
        <span className="status-pill">{t("Local only")}</span>
      </div>
      <p className="assessment-note">
        {t(
          "No AI is called here. The scoring conclusion, scoring points and error causes are entered by you, and each can be traced back through its criterion."
        )}
      </p>
      <div className="assessment-source-select">
        <label>
          {t("Training session")}
          <select
            value={form.sessionId}
            onChange={event => {
              const session = sessions.find(
                item => item.id === event.target.value
              );
              setForm(current => ({
                ...current,
                sessionId: event.target.value,
                responseId: session?.responses[0]?.id ?? "",
              }));
            }}
          >
            <option value="">{t("Choose a saved training session")}</option>
            {sessions.map(session => (
              <option value={session.id} key={session.id}>
                {t(
                  "{0} · {1} answer versions",
                  translateMessage(session.title),
                  session.responses.length
                )}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Answer sheet version")}
          <select
            value={form.responseId}
            onChange={event =>
              setForm(current => ({
                ...current,
                responseId: event.target.value,
              }))
            }
          >
            <option value="">{t("Choose an answer sheet version")}</option>
            {availableResponses.map(response => (
              <option value={response.id} key={response.id}>
                {t(
                  "V{0} · {1} · {2}",
                  response.version,
                  answerFormatName(response.answerFormat),
                  response.status === "submitted" ? t("Submitted") : t("Draft")
                )}
              </option>
            ))}
          </select>
        </label>
      </div>
      {question && (
        <details className="official-solution">
          <summary>{t("Question")}</summary>
          <MathText text={questionToText(question)} />
        </details>
      )}
      {question && <OfficialSolution text={question.referenceSolution} />}
      <div className="assessment-total">
        <label>
          {t("Total score")}
          <input
            type="number"
            min="0"
            value={form.scoreAwarded}
            onChange={event =>
              setForm(current => ({
                ...current,
                scoreAwarded: Number(event.target.value),
              }))
            }
          />
        </label>
        <span>/</span>
        <label>
          {t("Full marks")}
          <input
            type="number"
            min="1"
            value={form.scoreMaximum}
            onChange={event =>
              setForm(current => ({
                ...current,
                scoreMaximum: Number(event.target.value),
              }))
            }
          />
        </label>
      </div>
      <label className="assessment-text-field">
        <span>{t("Conclusion summary")}</span>
        <input
          value={form.summary}
          onChange={event =>
            setForm(current => ({ ...current, summary: event.target.value }))
          }
          placeholder={t(
            "For example: the main scoring chain is complete, but the final proof doesn't close"
          )}
        />
      </label>
      <label className="assessment-text-field">
        <span>{t("Overall feedback")}</span>
        <textarea
          value={form.overallFeedback}
          onChange={event =>
            setForm(current => ({
              ...current,
              overallFeedback: event.target.value,
            }))
          }
          placeholder={t(
            "Record an overall scoring explanation you can revisit and review."
          )}
        />
      </label>
      <div className="assessment-group">
        <div className="assessment-group-head">
          <strong>{t("Scoring criteria")}</strong>
          <button type="button" onClick={addEvidence}>
            <Plus size={14} /> {t("Add criterion")}
          </button>
        </div>
        {form.evidence.map((item, index) => (
          <EvidenceRow
            key={item.uid}
            item={item}
            onChange={next => updateEvidence(index, next)}
            onRemove={() =>
              setForm(current => ({
                ...current,
                evidence: reOrdinal(
                  current.evidence.filter((_, itemIndex) => itemIndex !== index)
                ),
              }))
            }
          />
        ))}
        {!form.evidence.length && (
          <p className="assessment-empty-inline">
            {t(
              "Confirming a score needs at least one scoring criterion you can revisit."
            )}
          </p>
        )}
      </div>
      <div className="assessment-group">
        <div className="assessment-group-head">
          <strong>{t("Error causes")}</strong>
          <button type="button" onClick={addMistake}>
            <Plus size={14} /> {t("Add error cause")}
          </button>
        </div>
        {form.mistakes.map((item, index) => (
          <article className="assessment-edit-row compact-edit" key={item.uid}>
            <div className="assessment-edit-head">
              <span>{t("Error cause {0}", item.ordinal)}</span>
              <button
                type="button"
                onClick={() =>
                  setForm(current => ({
                    ...current,
                    mistakes: reOrdinal(
                      current.mistakes.filter(
                        (_, itemIndex) => itemIndex !== index
                      )
                    ),
                  }))
                }
              >
                <Trash2 size={14} />
              </button>
            </div>
            <div className="assessment-select-grid">
              <select
                value={item.category}
                onChange={event =>
                  setForm(current => ({
                    ...current,
                    mistakes: current.mistakes.map((row, rowIndex) =>
                      rowIndex === index
                        ? {
                            ...row,
                            category: event.target
                              .value as MyEuclidMistakeCategory,
                          }
                        : row
                    ),
                  }))
                }
              >
                {Object.entries(categoryNames).map(([key, name]) => (
                  <option key={key} value={key}>
                    {t(name)}
                  </option>
                ))}
              </select>
              <select
                value={item.severity}
                onChange={event =>
                  setForm(current => ({
                    ...current,
                    mistakes: current.mistakes.map((row, rowIndex) =>
                      rowIndex === index
                        ? {
                            ...row,
                            severity: event.target
                              .value as MyEuclidMistakeSeverity,
                          }
                        : row
                    ),
                  }))
                }
              >
                {Object.entries(severityNames).map(([key, name]) => (
                  <option key={key} value={key}>
                    {t(name)}
                  </option>
                ))}
              </select>
              <input
                value={item.module}
                onChange={event =>
                  setForm(current => ({
                    ...current,
                    mistakes: current.mistakes.map((row, rowIndex) =>
                      rowIndex === index
                        ? { ...row, module: event.target.value }
                        : row
                    ),
                  }))
                }
                placeholder={t("Module involved")}
              />
            </div>
            <textarea
              value={item.note}
              onChange={event =>
                setForm(current => ({
                  ...current,
                  mistakes: current.mistakes.map((row, rowIndex) =>
                    rowIndex === index
                      ? { ...row, note: event.target.value }
                      : row
                  ),
                }))
              }
              placeholder={t("Error cause description")}
            />
          </article>
        ))}
      </div>
      <div className="assessment-group">
        <div className="assessment-group-head">
          <strong>{t("Module breakdown")}</strong>
          <button type="button" onClick={addModule}>
            <Plus size={14} /> {t("Add module")}
          </button>
        </div>
        {form.modules.map((item, index) => (
          <article className="assessment-edit-row compact-edit" key={item.uid}>
            <div className="assessment-edit-head">
              <span>{t("Module {0}", item.ordinal)}</span>
              <button
                type="button"
                onClick={() =>
                  setForm(current => ({
                    ...current,
                    modules: reOrdinal(
                      current.modules.filter(
                        (_, itemIndex) => itemIndex !== index
                      )
                    ),
                  }))
                }
              >
                <Trash2 size={14} />
              </button>
            </div>
            <input
              value={item.module}
              onChange={event =>
                setForm(current => ({
                  ...current,
                  modules: current.modules.map((row, rowIndex) =>
                    rowIndex === index
                      ? { ...row, module: event.target.value }
                      : row
                  ),
                }))
              }
              placeholder={t("For example: sequences and recurrences")}
            />
            <div className="score-pair">
              <label>
                {t("Points")}
                <input
                  type="number"
                  min="0"
                  value={item.awardedPoints}
                  onChange={event =>
                    setForm(current => ({
                      ...current,
                      modules: current.modules.map((row, rowIndex) =>
                        rowIndex === index
                          ? {
                              ...row,
                              awardedPoints: Number(event.target.value),
                            }
                          : row
                      ),
                    }))
                  }
                />
              </label>
              <label>
                {t("Full marks")}
                <input
                  type="number"
                  min="1"
                  value={item.maximumPoints}
                  onChange={event =>
                    setForm(current => ({
                      ...current,
                      modules: current.modules.map((row, rowIndex) =>
                        rowIndex === index
                          ? {
                              ...row,
                              maximumPoints: Number(event.target.value),
                            }
                          : row
                      ),
                    }))
                  }
                />
              </label>
            </div>
            <input
              value={item.note}
              onChange={event =>
                setForm(current => ({
                  ...current,
                  modules: current.modules.map((row, rowIndex) =>
                    rowIndex === index
                      ? { ...row, note: event.target.value }
                      : row
                  ),
                }))
              }
              placeholder={t("Module notes (optional)")}
            />
          </article>
        ))}
      </div>
      <div className="assessment-save-actions">
        <button
          className="secondary-button"
          disabled={busy}
          onClick={() => void save("draft")}
        >
          {t("Save draft")}
        </button>
        <button
          className="primary-button"
          disabled={busy}
          onClick={() => void save("confirmed")}
        >
          {t("Confirm and add to report")}
        </button>
      </div>
    </section>
  );
}

function AssessmentDetail({
  record,
}: {
  record: MyEuclidAssessmentDetail | null;
}) {
  if (!record)
    return (
      <div className="assessment-detail-empty">
        <FileCheck2 size={24} />
        <p>
          {t(
            "Choose a score record on the left to see its scoring criteria, error causes and module breakdown."
          )}
        </p>
      </div>
    );
  return (
    <section className="assessment-detail">
      <div className="assessment-detail-title">
        <div>
          <h3>{translateMessage(record.title)}</h3>
          <small>
            {t(
              "Answer V{0} · {1}",
              record.responseVersion,
              new Date(record.createdAt).toLocaleString(getLocale())
            )}
          </small>
        </div>
        <strong>
          {record.scoreAwarded} / {record.scoreMaximum}
        </strong>
      </div>
      <p className="assessment-summary">
        {record.summary || t("No conclusion summary.")}
      </p>
      {record.overallFeedback && (
        <p className="assessment-feedback">{record.overallFeedback}</p>
      )}
      <div className="assessment-detail-section">
        <h4>{t("Scoring criteria")}</h4>
        {record.evidence.length ? (
          record.evidence.map(item => (
            <article key={item.id}>
              <div>
                <strong>{item.criterion || t("Unnamed scoring point")}</strong>
                <span>
                  {item.awardedPoints} / {item.maximumPoints}
                </span>
              </div>
              <p>{item.rationale || t("No scoring explanation.")}</p>
              {item.responseQuote && (
                <blockquote>{item.responseQuote}</blockquote>
              )}
            </article>
          ))
        ) : (
          <p className="assessment-empty-inline">
            {t("No scoring criteria entered in this draft yet.")}
          </p>
        )}
      </div>
      <div className="assessment-detail-section">
        <h4>{t("Error causes")}</h4>
        {record.mistakes.length ? (
          record.mistakes.map(item => (
            <article className="mistake-evidence" key={item.id}>
              <span>
                {t(categoryNames[item.category])} ·{" "}
                {t(severityNames[item.severity])}
              </span>
              <strong>{item.module || t("No module")}</strong>
              <p>{item.note || t("No error cause description.")}</p>
            </article>
          ))
        ) : (
          <p className="assessment-empty-inline">
            {t("No error causes recorded.")}
          </p>
        )}
      </div>
      <div className="assessment-detail-section">
        <h4>{t("Module breakdown")}</h4>
        {record.modules.length ? (
          record.modules.map(item => (
            <article className="module-evidence" key={item.id}>
              <div>
                <strong>{t(item.module)}</strong>
                <span>
                  {item.awardedPoints} / {item.maximumPoints}
                </span>
              </div>
              {item.note && <p>{item.note}</p>}
            </article>
          ))
        ) : (
          <p className="assessment-empty-inline">
            {t("No module breakdown recorded.")}
          </p>
        )}
      </div>
    </section>
  );
}

export function EvidenceWorkspace({
  sessions,
  records,
  refresh,
  openAiSettings,
}: {
  sessions: MyEuclidPracticeSession[];
  records: MyEuclidAssessmentRecord[];
  refresh: () => Promise<void>;
  openAiSettings: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<MyEuclidAssessmentDetail | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!selectedId && records[0]) setSelectedId(records[0].id);
  }, [records, selectedId]);
  useEffect(() => {
    let cancelled = false;
    if (!selectedId || !isDesktop) {
      setDetail(null);
      return;
    }
    api()
      .assessment.getRecord(selectedId)
      .then(record => {
        if (!cancelled) setDetail(record);
      })
      .catch(() => {
        if (!cancelled) setDetail(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);
  const refreshAll = async () => {
    setSaving(true);
    await refresh();
    setSaving(false);
  };
  if (!isDesktop)
    return (
      <>
        <Toolbar title={t("Error evidence")} />
        <div className="view-shell">
          <SectionFallback
            icon={<BookOpenCheck size={32} />}
            title={t("The browser preview doesn't access score records.")}
            body="Launch the desktop version with pnpm dev:desktop. Scores, criteria and reports all stay in local SQLite."
          />
        </div>
      </>
    );
  return (
    <>
      <Toolbar
        title={t("Error evidence")}
        subtitle={t("Scores traced back to an answer and its criteria")}
      />
      <div className="view-shell assessment-view">
        <AiReadiness openSettings={openAiSettings} />
        <AiAssessmentWizard sessions={sessions} onCreated={refreshAll} />
        <div className="assessment-layout">
          <aside className="assessment-record-list">
            <div className="assessment-list-head">
              <span>{t("Local score records")}</span>
              <b>{records.length}</b>
            </div>
            {records.length ? (
              records.map(record => (
                <button
                  key={record.id}
                  className={selectedId === record.id ? "is-selected" : ""}
                  onClick={() => setSelectedId(record.id)}
                >
                  <span>
                    <strong>{translateMessage(record.title)}</strong>
                    <small>
                      {record.scoreAwarded} / {record.scoreMaximum} ·{" "}
                      {record.status === "confirmed"
                        ? t("Confirmed")
                        : t("Draft")}
                    </small>
                  </span>
                  <ChevronRight size={15} />
                </button>
              ))
            ) : (
              <p className="assessment-list-empty">
                {t("No real score records yet.")}
              </p>
            )}
          </aside>
          <div>
            <AssessmentDetail record={detail} />
            <AssessmentDiffPanel current={detail} records={records} />
          </div>
          <AssessmentEditor
            sessions={sessions}
            busy={saving}
            onSaved={refreshAll}
          />
        </div>
      </div>
    </>
  );
}

export function ReportsWorkspace({
  dashboard,
}: {
  dashboard: MyEuclidAssessmentDashboard | null;
}) {
  const modules = dashboard?.modules ?? [];
  const history = dashboard?.history ?? [];
  if (!isDesktop)
    return (
      <>
        <Toolbar title={t("Reports & trajectory")} />
        <div className="view-shell">
          <SectionFallback
            icon={<BarChart3 size={32} />}
            title={t("The browser preview doesn't read local report data.")}
            body="Use pnpm dev:desktop to see the real report aggregated from local score records."
          />
        </div>
      </>
    );
  return (
    <>
      <Toolbar
        title={t("Reports & trajectory")}
        subtitle={t("From confirmed scores only")}
      />
      <div className="view-shell report-real-view">
        <div className="report-real-metrics">
          <MetricLocal
            icon={<Gauge size={17} />}
            value={percent(dashboard?.weightedScoreRate ?? null)}
            label={t("Cumulative weighted score rate")}
            note={t("{0} confirmed scores", dashboard?.confirmedCount ?? 0)}
          />
          <MetricLocal
            icon={<Target size={17} />}
            value={percent(dashboard?.latestScoreRate ?? null)}
            label={t("Most recent score rate")}
            note={
              dashboard?.assessmentCount
                ? t("From the latest confirmed record")
                : t("No confirmed records yet")
            }
          />
          <MetricLocal
            icon={<BookOpenCheck size={17} />}
            value={String(
              dashboard?.mistakes.reduce((sum, item) => sum + item.count, 0) ??
                0
            )}
            label={t("Archived error causes")}
            note={t("From error cause entries in confirmed scores")}
          />
        </div>
        <div className="report-real-grid">
          <section className="report-real-card history-card">
            <div className="card-head">
              <div>
                <h3>{t("Score trajectory")}</h3>
              </div>
              <span>{t("{0} real data points", history.length)}</span>
            </div>
            {history.length ? (
              <div className="history-points">
                {history.map(point => (
                  <div
                    key={point.assessmentId}
                    title={`${Math.round(point.scoreRate * 100)}%`}
                  >
                    <i
                      style={{
                        height: `${Math.max(4, Math.round(point.scoreRate * 100))}%`,
                      }}
                    />
                    <small>{Math.round(point.scoreRate * 100)}%</small>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyReport
                text={t(
                  "After you confirm your first score record, the real score trajectory appears here."
                )}
              />
            )}
          </section>
          <section className="report-real-card">
            <div className="card-head">
              <div>
                <h3>{t("Module analysis")}</h3>
              </div>
              <BarChart3 size={18} />
            </div>
            {modules.length ? (
              <div className="report-module-list">
                {modules.map(module => (
                  <div key={module.module}>
                    <span>{t(module.module)}</span>
                    <i>
                      <b
                        style={{
                          width: `${Math.round(module.scoreRate * 100)}%`,
                        }}
                      />
                    </i>
                    <em>
                      {module.awardedPoints} / {module.maximumPoints}
                    </em>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyReport
                text={t(
                  "After you enter module breakdowns, actual scores are summarized here."
                )}
              />
            )}
          </section>
          <section className="report-real-card">
            <div className="card-head">
              <div>
                <h3>{t("Error cause distribution")}</h3>
              </div>
              <CircleAlert size={18} />
            </div>
            {dashboard?.mistakes.length ? (
              <div className="report-mistake-list">
                {dashboard.mistakes.map(item => (
                  <div key={item.category}>
                    <span>{t(categoryNames[item.category])}</span>
                    <strong>{item.count}</strong>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyReport
                text={t(
                  "After you confirm scores and record error causes, the real distribution appears here."
                )}
              />
            )}
          </section>
        </div>
      </div>
    </>
  );
}

function MetricLocal({
  icon,
  value,
  label,
  note,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
  note: string;
}) {
  return (
    <article>
      <span>{icon}</span>
      <strong>{value}</strong>
      <p>{label}</p>
      <small>{note}</small>
    </article>
  );
}
function EmptyReport({ text }: { text: string }) {
  return (
    <div className="report-empty-local">
      <FileCheck2 size={22} />
      <p>{text}</p>
    </div>
  );
}
function SectionFallback({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="review-empty">
      {icon}
      <h3>{title}</h3>
      <p>{body}</p>
    </div>
  );
}
