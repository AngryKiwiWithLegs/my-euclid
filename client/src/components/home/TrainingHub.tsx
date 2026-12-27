/** Training sessions: switches between single-question training (real problem statements from the bank, with demo questions only as a fallback), full mock exams and IRT focused training. */
import { t, translateMessage } from "@/lib/i18n";
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock3, ImageUp } from "lucide-react";
import { AdaptiveTrainingWorkspace } from "@/components/AdaptiveTrainingWorkspace";
import { InkCanvas } from "@/components/InkCanvas";
import { MathText } from "@/components/MathText";
import { MockExamWorkspace } from "@/components/MockExamWorkspace";
import { api, isDesktop, runAction } from "@/lib/api";
import { MOCK_EXAM_VIEW } from "@/lib/constants";
import { demoTasks } from "@/lib/demoQuestions";
import { OfficialSolution } from "@/components/OfficialSolution";
import { Segmented } from "@/components/Segmented";
import { Toolbar } from "@/components/Toolbar";
import { useNotify } from "@/lib/toast";

type TrainingMode = "single" | "mock" | "adaptive";
const trainingModes: { id: TrainingMode; label: string }[] = [
  { id: "single", label: "Single question" },
  { id: "mock", label: "Mock exam" },
  { id: "adaptive", label: "Focused (IRT)" },
];

export function TrainingHub({
  initialId,
  backToLibrary,
  onSubmit,
}: {
  initialId: string;
  backToLibrary: () => void;
  onSubmit: () => void;
}) {
  const [mode, setMode] = useState<TrainingMode>(() =>
    initialId.startsWith(MOCK_EXAM_VIEW) ? "mock" : "single"
  );
  const [selectedId, setSelectedId] = useState(initialId);
  const modeSwitch = (
    <Segmented
      label={t("Training mode")}
      value={mode}
      options={trainingModes.map(item => ({
        ...item,
        label: t(item.label),
      }))}
      onChange={setMode}
    />
  );
  if (mode === "mock")
    return (
      <MockExamWorkspace
        initialExamId={initialId.split(":")[1]}
        modeSwitch={modeSwitch}
      />
    );
  if (mode === "adaptive")
    return (
      <AdaptiveTrainingWorkspace
        modeSwitch={modeSwitch}
        openQuestion={id => {
          setSelectedId(id);
          setMode("single");
        }}
      />
    );
  return (
    <TrainingView
      initialId={selectedId}
      backToLibrary={backToLibrary}
      onSubmit={onSubmit}
      modeSwitch={modeSwitch}
    />
  );
}

type AnswerMode = "keyboard" | "ink" | "paper";

const answerModes: { id: AnswerMode; label: string }[] = [
  { id: "keyboard", label: "Keyboard" },
  { id: "ink", label: "Handwriting" },
  { id: "paper", label: "Paper" },
];

interface BankTrainingTask {
  kind: "bank";
  id: string;
  heading: string;
  title: string;
  promptText: string;
  tags: string[];
  note: string;
  subquestions: MyEuclidQuestionBankSubquestion[];
  proofRequired: boolean;
  referenceSolution: string;
}
interface DemoTrainingTask {
  kind: "demo";
  id: string;
  heading: string;
  title: string;
  promptText: string;
  tags: string[];
  note: string;
}
type TrainingTask = BankTrainingTask | DemoTrainingTask;

function toTrainingTask(
  bankQuestion: MyEuclidQuestionBankQuestion
): BankTrainingTask {
  return {
    kind: "bank",
    id: bankQuestion.id,
    heading: `${bankQuestion.sourceName} · ${bankQuestion.competitionYear ?? "—"} · ${bankQuestion.label}`,
    title: bankQuestion.title || bankQuestion.label,
    promptText: bankQuestion.promptText,
    tags: [
      bankQuestion.primaryTopic,
      ...bankQuestion.secondaryTopics,
      ...bankQuestion.methods,
    ]
      .filter(Boolean)
      .slice(0, 6),
    note: `Original: ${bankQuestion.originalName} · page ${bankQuestion.pageNumber}`,
    subquestions: bankQuestion.subquestions,
    proofRequired: bankQuestion.proofRequired,
    referenceSolution: bankQuestion.referenceSolution,
  };
}

function toDemoTrainingTask(initialId: string): DemoTrainingTask {
  const demo = demoTasks.find(item => item.id === initialId) ?? demoTasks[0];
  return {
    kind: "demo",
    id: demo.id,
    heading: `${demo.source} · ${demo.number}`,
    title: demo.title,
    promptText: demo.text,
    tags: demo.tags,
    note: "Demo problem: only for previewing the interface, never counted in real training statistics.",
  };
}

/** Session timer: isolated in a small component, so per-second re-renders don't touch the problem statement and answer area. */
function SessionClock() {
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const seconds = Math.floor((now - startedAt) / 1000);
  const elapsed = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <span className="toolbar-clock" title={t("Time in this session")}>
      <Clock3 size={14} /> {elapsed}
    </span>
  );
}

export function TrainingView({
  initialId,
  backToLibrary,
  onSubmit,
  modeSwitch,
}: {
  initialId: string;
  backToLibrary: () => void;
  onSubmit: () => void;
  modeSwitch: React.ReactNode;
}) {
  const notify = useNotify();
  const [mode, setMode] = useState<AnswerMode>(() =>
    new URLSearchParams(window.location.search).get("mode") === "ink"
      ? "ink"
      : "keyboard"
  );
  const [answer, setAnswer] = useState("");
  const [savedAnswer, setSavedAnswer] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [session, setSession] = useState<MyEuclidPracticeSession | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [bankQuestion, setBankQuestion] =
    useState<MyEuclidQuestionBankQuestion | null>(null);
  const [loadingTask, setLoadingTask] = useState(isDesktop);

  useEffect(() => {
    if (!isDesktop) {
      setLoadingTask(false);
      return;
    }
    let cancelled = false;
    setLoadingTask(true);
    api()
      .library.getQuestion(initialId)
      .then(question => {
        if (!cancelled) {
          setBankQuestion(question);
          setLoadingTask(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBankQuestion(null);
          setLoadingTask(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [initialId]);

  const task: TrainingTask | null = useMemo(() => {
    if (bankQuestion) return toTrainingTask(bankQuestion);
    if (isDesktop && loadingTask) return null;
    return toDemoTrainingTask(initialId);
  }, [bankQuestion, loadingTask, initialId]);

  const save = (status: "draft" | "submitted") =>
    runAction({
      setBusy: setIsSaving,
      notify,
      fallbackError: t("Failed to save the answer"),
      work: async () => {
        if (!task) return;
        if (!isDesktop) {
          if (status === "submitted") {
            setSubmitted(true);
            onSubmit();
          }
          return;
        }
        const next = await api().practice.saveResponse({
          sessionId: session?.id,
          referenceKey: task.id,
          title: task.heading,
          answerFormat: "keyboard",
          content: answer,
          status,
        });
        setSession(next);
        setSavedAnswer(answer);
        if (status === "submitted") {
          setSubmitted(true);
          onSubmit();
        } else notify(t("Draft written to the local archive"));
      },
    });
  const attachPaper = () =>
    runAction({
      setBusy: setIsSaving,
      notify,
      fallbackError: t("Failed to archive the paper answer"),
      work: async () => {
        if (!task) return;
        const result = await api().practice.selectPaperAttachments({
          sessionId: session?.id,
          referenceKey: task.id,
          title: task.heading,
        });
        if (result.session) {
          setSession(result.session);
          notify(t("Paper answer archived to this answer"));
        }
      },
    });
  const saveInk = (
    payload: {
      canvasWidth: number;
      canvasHeight: number;
      previewSvg: string;
      layers: MyEuclidInkLayer[];
    },
    status: "draft" | "submitted"
  ) =>
    runAction({
      setBusy: setIsSaving,
      notify,
      fallbackError: t("Failed to save the handwriting"),
      work: async () => {
        if (!task) return;
        const result = await api().practice.saveInkResponse({
          sessionId: session?.id,
          referenceKey: task.id,
          title: task.heading,
          status,
          ...payload,
        });
        setSession(result.session);
        if (status === "submitted") {
          setSubmitted(true);
          onSubmit();
        } else notify(t("Handwriting draft written to the local archive"));
      },
    });
  const attachmentCount =
    session?.responses.flatMap(response => response.attachments).length ?? 0;
  if (!task)
    return (
      <>
        <Toolbar
          title={t("Training sessions")}
          onBack={backToLibrary}
          backLabel={t("Back to the question bank")}
        >
          {modeSwitch}
        </Toolbar>
        <p className="view-shell review-loading">
          {t("Reading the question…")}
        </p>
      </>
    );
  return (
    <>
      <Toolbar
        title={translateMessage(task.title)}
        subtitle={task.heading}
        onBack={backToLibrary}
        backLabel={t("Back to the question bank")}
      >
        <SessionClock />
        {modeSwitch}
      </Toolbar>
      <div className="view-shell training-grid">
        <article className="paper problem-sheet">
          <div className="paper-label">
            <span>{translateMessage(task.note)}</span>
          </div>
          <h2>{translateMessage(task.title)}</h2>
          <MathText text={task.promptText} />
          {task.kind === "bank" && task.subquestions.length > 0 && (
            <ol className="problem-subquestions">
              {task.subquestions.map(sub => (
                <li key={sub.id}>
                  <MathText text={`${sub.label} ${sub.promptText}`} />
                </li>
              ))}
            </ol>
          )}
          {task.kind === "demo" && (
            <div className="math-block">
              a<sub>n+1</sub> = f(a<sub>n</sub>), &nbsp; n ∈ ℕ<sup>+</sup>
            </div>
          )}
          <div className="sheet-tags">
            {task.tags.map(tag => (
              <span key={tag} className="tag">
                {t(tag)}
              </span>
            ))}
            {(task.kind === "demo" || task.proofRequired) && (
              <span className="tag proof-tag">
                {t("Requires a complete proof")}
              </span>
            )}
          </div>
        </article>
        <aside className="answer-panel">
          <div className="answer-head">
            <h3>{t("Your answer")}</h3>
            <span className="autosave">
              {session && (
                <>
                  <CheckCircle2 size={13} />{" "}
                  {session.responses.length === 1
                    ? t("1 version saved")
                    : t("{0} versions saved", session.responses.length)}
                </>
              )}
            </span>
          </div>
          <Segmented
            label={t("Answer format")}
            value={mode}
            options={answerModes.map(item => ({
              ...item,
              label: t(item.label),
            }))}
            onChange={setMode}
          />
          {mode === "paper" ? (
            <div className="input-placeholder">
              <ImageUp size={26} />
              <strong>{t("Paper answer attachments")}</strong>
              <p>
                {t(
                  "After you choose a PDF, scan or photo, the file is copied into the local archive and bound to this answer."
                )}
              </p>
              <button
                className="secondary-button"
                onClick={() => void attachPaper()}
                disabled={isSaving}
              >
                {isSaving ? t("Archiving…") : t("Choose paper answer…")}
              </button>
              {attachmentCount ? (
                <small>{t("{0} attachments linked", attachmentCount)}</small>
              ) : null}
            </div>
          ) : mode === "ink" ? (
            <InkCanvas onSave={saveInk} isSaving={isSaving} />
          ) : (
            <>
              <textarea
                value={answer}
                onChange={event => setAnswer(event.target.value)}
                onBlur={event => {
                  // The buttons below do their own saving; a save started here would disable them mid-click
                  const staysHere = event.currentTarget
                    .closest(".answer-panel")
                    ?.contains(event.relatedTarget);
                  if (!staysHere && answer.trim() && answer !== savedAnswer)
                    void save("draft");
                }}
                aria-label={t("Your answer")}
                placeholder={t(
                  "Write your solution. Formulas can use LaTeX, such as $\\frac{a}{b}$."
                )}
              />
              <p className="session-hint">
                {t(
                  "A draft is saved whenever you leave the box, and every version is kept."
                )}
              </p>
              <div className="answer-actions">
                <button
                  className="secondary-button"
                  onClick={() => setAnswer("")}
                >
                  {t("Clear")}
                </button>
                <button
                  className="secondary-button"
                  onClick={() => void save("draft")}
                  disabled={isSaving}
                >
                  {t("Save draft")}
                </button>
                <button
                  className="primary-button"
                  onClick={() => void save("submitted")}
                  disabled={isSaving}
                >
                  {t("Submit")}
                </button>
              </div>
            </>
          )}
          {submitted && (
            <div className="assessment-card">
              <h4>{t("Answer submitted")}</h4>
              <p>
                {t(
                  "Score it in Error evidence, by hand or with your own AI service."
                )}
              </p>
            </div>
          )}
          {submitted && task.kind === "bank" && (
            <OfficialSolution text={task.referenceSolution} />
          )}
        </aside>
      </div>
    </>
  );
}
