/**
 * Euclid Archive: auditable scoring and report views.
 * Shows only real local data; when AI isn't configured it's clearly left empty, never replaced by demo scores or fabricated conclusions.
 */
import {
  BarChart3,
  BookOpenCheck,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  FileCheck2,
  Gauge,
  Plus,
  Save,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { AiAssessmentWizard } from "./AiAssessmentWizard";
import { AssessmentDiffPanel } from "./AssessmentDiffPanel";
import { api, isDesktop } from "@/lib/api";
import { MathText } from "./MathText";
import { OfficialSolution } from "./OfficialSolution";
import { answerFormatName, questionToText } from "@/lib/ui";
import "./AssessmentWorkspace.css";
import { useNotify } from "@/lib/toast";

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

function LocalOnlyNote() {
  return (
    <div className="assessment-ai-note">
      <Sparkles size={17} />
      <div>
        <strong>Scores are kept as an auditable local archive</strong>
        <p>
          You can add providers, models and keys yourself on the “AI Services”
          page. Even with a service configured, every real grading must still be
          confirmed by you.
        </p>
      </div>
    </div>
  );
}

function AiReadiness({ openSettings }: { openSettings: () => void }) {
  const [registry, setRegistry] = useState<MyEuclidAiProviderRegistry | null>(
    null
  );
  useEffect(() => {
    api()
      .ai.getProviderRegistry()
      .then(setRegistry)
      .catch(() => setRegistry(null));
  }, []);
  const provider = registry?.providers.find(item => item.isDefault);
  return (
    <div className="ai-readiness">
      <Sparkles size={16} />
      <div>
        <strong>
          {provider
            ? `Default AI service: ${provider.providerLabel}`
            : "No default AI service chosen"}
        </strong>
        <p>
          {provider
            ? `${provider.model} · every grading still needs you to confirm what's sent.`
            : registry?.secureStorageAvailable
              ? "First add a provider in AI Services and set a default."
              : "macOS Keychain is currently unavailable, so service keys can't be saved."}
        </p>
      </div>
      <button className="text-action" onClick={openSettings}>
        Manage AI services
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
        <span>Scoring criterion {item.ordinal}</span>
        <button
          type="button"
          onClick={onRemove}
          aria-label="Delete scoring criterion"
        >
          <Trash2 size={14} />
        </button>
      </div>
      <input
        value={item.criterion}
        onChange={event => onChange({ ...item, criterion: event.target.value })}
        placeholder="Scoring point, for example: construct an invariant and verify it"
      />
      <div className="score-pair">
        <label>
          Full marks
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
          Points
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
        placeholder="Rationale: explain how points are awarded or deducted for this item"
      />
      <textarea
        value={item.responseQuote}
        onChange={event =>
          onChange({ ...item, responseQuote: event.target.value })
        }
        placeholder="Matching excerpt from the answer (optional)"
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
        throw new Error("Choose a local answer version first.");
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
            "Confirming a score needs at least one scoring criterion."
          );
        if (
          Math.abs(maximum - form.scoreMaximum) > 0.001 ||
          Math.abs(awarded - form.scoreAwarded) > 0.001
        )
          throw new Error(
            "The points and maximums in the scoring criteria must add up to the total score."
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
          ? "Local score record confirmed and added to report aggregation."
          : "Score draft saved to the local archive."
      );
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Failed to save the score record"
      );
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
          <p className="eyebrow">LOCAL ASSESSMENT</p>
          <h3>Create a manual score record</h3>
        </div>
        <span className="status-pill">Local only</span>
      </div>
      <p className="assessment-note">
        No AI is called here. The scoring conclusion, scoring points and error
        causes are entered by you, and each can be traced back through its
        criterion.
      </p>
      <div className="assessment-source-select">
        <label>
          Training session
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
            <option value="">Choose a saved training session</option>
            {sessions.map(session => (
              <option value={session.id} key={session.id}>
                {session.title} · {session.responses.length} answer versions
              </option>
            ))}
          </select>
        </label>
        <label>
          Answer sheet version
          <select
            value={form.responseId}
            onChange={event =>
              setForm(current => ({
                ...current,
                responseId: event.target.value,
              }))
            }
          >
            <option value="">Choose an answer sheet version</option>
            {availableResponses.map(response => (
              <option value={response.id} key={response.id}>
                V{response.version} · {answerFormatName(response.answerFormat)}{" "}
                · {response.status === "submitted" ? "Submitted" : "Draft"}
              </option>
            ))}
          </select>
        </label>
      </div>
      {question && (
        <details className="official-solution">
          <summary>Question</summary>
          <MathText text={questionToText(question)} />
        </details>
      )}
      {question && <OfficialSolution text={question.referenceSolution} />}
      <div className="assessment-total">
        <label>
          Total score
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
          Full marks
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
        <span>Conclusion summary</span>
        <input
          value={form.summary}
          onChange={event =>
            setForm(current => ({ ...current, summary: event.target.value }))
          }
          placeholder="For example: the main scoring chain is complete, but the final proof doesn't close"
        />
      </label>
      <label className="assessment-text-field">
        <span>Overall feedback</span>
        <textarea
          value={form.overallFeedback}
          onChange={event =>
            setForm(current => ({
              ...current,
              overallFeedback: event.target.value,
            }))
          }
          placeholder="Record an overall scoring explanation you can revisit and review."
        />
      </label>
      <div className="assessment-group">
        <div className="assessment-group-head">
          <strong>Scoring criteria</strong>
          <button type="button" onClick={addEvidence}>
            <Plus size={14} /> Add criterion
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
            Confirming a score needs at least one scoring criterion you can
            revisit.
          </p>
        )}
      </div>
      <div className="assessment-group">
        <div className="assessment-group-head">
          <strong>Error causes</strong>
          <button type="button" onClick={addMistake}>
            <Plus size={14} /> Add error cause
          </button>
        </div>
        {form.mistakes.map((item, index) => (
          <article className="assessment-edit-row compact-edit" key={item.uid}>
            <div className="assessment-edit-head">
              <span>Error cause {item.ordinal}</span>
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
                    {name}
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
                    {name}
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
                placeholder="Module involved"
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
              placeholder="Error cause description"
            />
          </article>
        ))}
      </div>
      <div className="assessment-group">
        <div className="assessment-group-head">
          <strong>Module breakdown</strong>
          <button type="button" onClick={addModule}>
            <Plus size={14} /> Add module
          </button>
        </div>
        {form.modules.map((item, index) => (
          <article className="assessment-edit-row compact-edit" key={item.uid}>
            <div className="assessment-edit-head">
              <span>Module {item.ordinal}</span>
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
              placeholder="For example: sequences and recurrences"
            />
            <div className="score-pair">
              <label>
                Points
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
                Full marks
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
              placeholder="Module notes (optional)"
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
          <Save size={15} /> Save draft
        </button>
        <button
          className="primary-button"
          disabled={busy}
          onClick={() => void save("confirmed")}
        >
          <CheckCircle2 size={15} /> Confirm and add to report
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
          Choose a score record on the left to see its scoring criteria, error
          causes and module breakdown.
        </p>
      </div>
    );
  return (
    <section className="assessment-detail">
      <div className="assessment-detail-title">
        <div>
          <p className="eyebrow">ASSESSMENT EVIDENCE</p>
          <h3>{record.title}</h3>
          <small>
            Answer V{record.responseVersion} ·{" "}
            {new Date(record.createdAt).toLocaleString("en-CA")}
          </small>
        </div>
        <strong>
          {record.scoreAwarded} / {record.scoreMaximum}
        </strong>
      </div>
      <p className="assessment-summary">
        {record.summary || "No conclusion summary."}
      </p>
      {record.overallFeedback && (
        <p className="assessment-feedback">{record.overallFeedback}</p>
      )}
      <div className="assessment-detail-section">
        <h4>Scoring criteria</h4>
        {record.evidence.length ? (
          record.evidence.map(item => (
            <article key={item.id}>
              <div>
                <strong>{item.criterion || "Unnamed scoring point"}</strong>
                <span>
                  {item.awardedPoints} / {item.maximumPoints}
                </span>
              </div>
              <p>{item.rationale || "No scoring explanation."}</p>
              {item.responseQuote && (
                <blockquote>{item.responseQuote}</blockquote>
              )}
            </article>
          ))
        ) : (
          <p className="assessment-empty-inline">
            No scoring criteria entered in this draft yet.
          </p>
        )}
      </div>
      <div className="assessment-detail-section">
        <h4>Error causes</h4>
        {record.mistakes.length ? (
          record.mistakes.map(item => (
            <article className="mistake-evidence" key={item.id}>
              <span>
                {categoryNames[item.category]} · {severityNames[item.severity]}
              </span>
              <strong>{item.module || "No module"}</strong>
              <p>{item.note || "No error cause description."}</p>
            </article>
          ))
        ) : (
          <p className="assessment-empty-inline">No error causes recorded.</p>
        )}
      </div>
      <div className="assessment-detail-section">
        <h4>Module breakdown</h4>
        {record.modules.length ? (
          record.modules.map(item => (
            <article className="module-evidence" key={item.id}>
              <div>
                <strong>{item.module}</strong>
                <span>
                  {item.awardedPoints} / {item.maximumPoints}
                </span>
              </div>
              {item.note && <p>{item.note}</p>}
            </article>
          ))
        ) : (
          <p className="assessment-empty-inline">
            No module breakdown recorded.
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
      <div className="view-shell">
        <SectionFallback
          icon={<BookOpenCheck size={32} />}
          title="The browser preview doesn't access score records."
          body="Launch the desktop version with pnpm dev:desktop. Scores, criteria and reports all stay in local SQLite."
        />
      </div>
    );
  return (
    <div className="view-shell assessment-view">
      <SectionTitleLocal
        eyebrow="MISCONCEPTION LEDGER"
        title="Error evidence"
        note="Every score must be traceable to the answer version and scoring criteria"
      />
      <LocalOnlyNote />
      <AiReadiness openSettings={openAiSettings} />
      <AiAssessmentWizard sessions={sessions} onCreated={refreshAll} />
      <div className="assessment-layout">
        <aside className="assessment-record-list">
          <div className="assessment-list-head">
            <span>Local score records</span>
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
                  <strong>{record.title}</strong>
                  <small>
                    {record.scoreAwarded} / {record.scoreMaximum} ·{" "}
                    {record.status === "confirmed" ? "Confirmed" : "Draft"}
                  </small>
                </span>
                <ChevronRight size={15} />
              </button>
            ))
          ) : (
            <p className="assessment-list-empty">No real score records yet.</p>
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
      <div className="view-shell">
        <SectionFallback
          icon={<BarChart3 size={32} />}
          title="The browser preview doesn't read local report data."
          body="Use pnpm dev:desktop to see the real report aggregated from local score records."
        />
      </div>
    );
  return (
    <div className="view-shell report-real-view">
      <SectionTitleLocal
        eyebrow="LONGITUDINAL EVIDENCE"
        title="Reports and trajectory"
        note="Summarizes only confirmed local score records"
      />
      <LocalOnlyNote />
      <div className="report-real-metrics">
        <MetricLocal
          icon={<Gauge size={17} />}
          value={percent(dashboard?.weightedScoreRate ?? null)}
          label="Cumulative weighted score rate"
          note={`${dashboard?.confirmedCount ?? 0} confirmed scores`}
        />
        <MetricLocal
          icon={<Target size={17} />}
          value={percent(dashboard?.latestScoreRate ?? null)}
          label="Most recent score rate"
          note={
            dashboard?.assessmentCount
              ? "From the latest confirmed record"
              : "No confirmed records yet"
          }
        />
        <MetricLocal
          icon={<BookOpenCheck size={17} />}
          value={String(
            dashboard?.mistakes.reduce((sum, item) => sum + item.count, 0) ?? 0
          )}
          label="Archived error causes"
          note="From error cause entries in confirmed scores"
        />
      </div>
      <div className="report-real-grid">
        <section className="report-real-card history-card">
          <div className="card-head">
            <div>
              <p className="eyebrow">SCORE HISTORY</p>
              <h3>Score trajectory</h3>
            </div>
            <span>{history.length} real data points</span>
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
            <EmptyReport text="After you confirm your first score record, the real score trajectory appears here." />
          )}
        </section>
        <section className="report-real-card">
          <div className="card-head">
            <div>
              <p className="eyebrow">MODULE BREAKDOWN</p>
              <h3>Module analysis</h3>
            </div>
            <BarChart3 size={18} />
          </div>
          {modules.length ? (
            <div className="report-module-list">
              {modules.map(module => (
                <div key={module.module}>
                  <span>{module.module}</span>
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
            <EmptyReport text="After you enter module breakdowns, actual scores are summarized here." />
          )}
        </section>
        <section className="report-real-card">
          <div className="card-head">
            <div>
              <p className="eyebrow">MISTAKE PROFILE</p>
              <h3>Error cause distribution</h3>
            </div>
            <CircleAlert size={18} />
          </div>
          {dashboard?.mistakes.length ? (
            <div className="report-mistake-list">
              {dashboard.mistakes.map(item => (
                <div key={item.category}>
                  <span>{categoryNames[item.category]}</span>
                  <strong>{item.count}</strong>
                </div>
              ))}
            </div>
          ) : (
            <EmptyReport text="After you confirm scores and record error causes, the real distribution appears here." />
          )}
        </section>
      </div>
    </div>
  );
}

function SectionTitleLocal({
  eyebrow,
  title,
  note,
}: {
  eyebrow: string;
  title: string;
  note: string;
}) {
  return (
    <div className="section-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h3>{title}</h3>
      </div>
      <span className="subtle-caption">{note}</span>
    </div>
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
