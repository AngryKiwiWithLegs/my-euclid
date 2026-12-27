/** Training sessions: switches between single-question training (real problem statements from the bank, with demo questions only as a fallback), full mock exams and IRT focused training. */
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  ImageUp,
  Keyboard,
  MousePointer2,
  Save,
  Send,
  Undo2,
} from "lucide-react";
import { AdaptiveTrainingWorkspace } from "@/components/AdaptiveTrainingWorkspace";
import { InkCanvas } from "@/components/InkCanvas";
import { MathText } from "@/components/MathText";
import { MockExamWorkspace } from "@/components/MockExamWorkspace";
import { api, isDesktop, runAction } from "@/lib/api";
import { MOCK_EXAM_VIEW } from "@/lib/constants";
import { demoTasks } from "@/lib/demoQuestions";
import { OfficialSolution } from "@/components/OfficialSolution";
import "@/components/TrainingHub.css";
import { useNotify } from "@/lib/toast";

export function TrainingHub({
  initialId,
  backToLibrary,
  onSubmit,
}: {
  initialId: string;
  backToLibrary: () => void;
  onSubmit: () => void;
}) {
  const [mode, setMode] = useState<"single" | "mock" | "adaptive">(() =>
    initialId.startsWith(MOCK_EXAM_VIEW) ? "mock" : "single"
  );
  const [selectedId, setSelectedId] = useState(initialId);
  if (mode === "mock")
    return (
      <MockExamWorkspace
        initialExamId={initialId.split(":")[1]}
        backToSingle={() => setMode("single")}
      />
    );
  if (mode === "adaptive")
    return (
      <AdaptiveTrainingWorkspace
        backToSingle={() => setMode("single")}
        openQuestion={id => {
          setSelectedId(id);
          setMode("single");
        }}
      />
    );
  return (
    <>
      <div className="training-mode-switch">
        <button className="is-selected" onClick={() => setMode("single")}>
          Single-question training
        </button>
        <button onClick={() => setMode("mock")}>
          Full 150-minute mock exam
        </button>
        <button onClick={() => setMode("adaptive")}>
          IRT focused training
        </button>
      </div>
      <TrainingView
        initialId={selectedId}
        backToLibrary={backToLibrary}
        onSubmit={onSubmit}
      />
    </>
  );
}

type AnswerMode = "keyboard" | "ink" | "paper";

const answerModes: { id: AnswerMode; label: string }[] = [
  { id: "keyboard", label: "Keyboard answer" },
  { id: "ink", label: "Handwriting board" },
  { id: "paper", label: "Upload paper answer" },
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
    <div className="timer-block">
      <Clock3 size={18} />
      <strong>{elapsed}</strong>
      <span>This session</span>
    </div>
  );
}

export function TrainingView({
  initialId,
  backToLibrary,
  onSubmit,
}: {
  initialId: string;
  backToLibrary: () => void;
  onSubmit: () => void;
}) {
  const notify = useNotify();
  const [mode, setMode] = useState<AnswerMode>(() =>
    new URLSearchParams(window.location.search).get("mode") === "ink"
      ? "ink"
      : "keyboard"
  );
  const [answer, setAnswer] = useState("");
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
      fallbackError: "Failed to save the answer",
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
        if (status === "submitted") {
          setSubmitted(true);
          onSubmit();
        } else notify("Draft written to the local archive");
      },
    });
  const attachPaper = () =>
    runAction({
      setBusy: setIsSaving,
      notify,
      fallbackError: "Failed to archive the paper answer",
      work: async () => {
        if (!task) return;
        const result = await api().practice.selectPaperAttachments({
          sessionId: session?.id,
          referenceKey: task.id,
          title: task.heading,
        });
        if (result.session) {
          setSession(result.session);
          notify("Paper answer archived to this answer");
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
      fallbackError: "Failed to save the handwriting",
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
        } else notify("Handwriting draft written to the local archive");
      },
    });
  const attachmentCount =
    session?.responses.flatMap(response => response.attachments).length ?? 0;
  if (!task)
    return (
      <div className="training-view">
        <button className="back-link" onClick={backToLibrary}>
          <ArrowLeft size={16} /> Back to the question bank
        </button>
        <div className="review-loading">Reading the question…</div>
      </div>
    );
  return (
    <div className="training-view">
      <button className="back-link" onClick={backToLibrary}>
        <ArrowLeft size={16} /> Back to the question bank
      </button>
      <div className="training-top">
        <div>
          <p className="eyebrow">TRAINING SESSION</p>
          <h2>{task.heading}</h2>
        </div>
        <SessionClock />
      </div>
      <div className="training-grid">
        <article className="problem-sheet">
          <div className="sheet-label">
            <span>Problem</span>
            <small>{task.note}</small>
          </div>
          <h3>{task.title}</h3>
          <MathText text={task.promptText} className="problem-prompt" />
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
                {tag}
              </span>
            ))}
            {(task.kind === "demo" || task.proofRequired) && (
              <span className="tag proof-tag">Requires a complete proof</span>
            )}
          </div>
        </article>
        <aside className="answer-panel">
          <div className="answer-head">
            <div>
              <p className="eyebrow">YOUR WORK</p>
              <h3>Answer history</h3>
            </div>
            <span className="autosave">
              {session ? (
                <>
                  <CheckCircle2 size={14} /> Saved {session.responses.length}{" "}
                  versions
                </>
              ) : (
                "Not saved yet"
              )}
            </span>
          </div>
          <div className="answer-modes">
            {answerModes.map(({ id, label }) => (
              <button
                key={id}
                className={mode === id ? "is-selected" : ""}
                onClick={() => setMode(id)}
              >
                {id === "keyboard" ? (
                  <Keyboard size={15} />
                ) : id === "ink" ? (
                  <MousePointer2 size={15} />
                ) : (
                  <ImageUp size={15} />
                )}
                {label}
              </button>
            ))}
          </div>
          {mode === "paper" ? (
            <div className="input-placeholder">
              <ImageUp size={26} />
              <strong>Paper answer attachments</strong>
              <p>
                After you choose a PDF, scan or photo, the file is copied into
                the local archive and bound to this answer.
              </p>
              <button onClick={() => void attachPaper()} disabled={isSaving}>
                {isSaving ? "Archiving…" : "Choose paper answer"}
              </button>
              {attachmentCount ? (
                <small>{attachmentCount} attachments linked</small>
              ) : null}
            </div>
          ) : mode === "ink" ? (
            <InkCanvas onSave={saveInk} isSaving={isSaving} />
          ) : (
            <>
              <textarea
                value={answer}
                onChange={event => setAnswer(event.target.value)}
                onBlur={() => void save("draft")}
                placeholder="Write your proof here. Formulas can use LaTeX syntax, such as $\frac{a}{b}$, and are shown with math typesetting after saving."
              />
              <p className="session-hint">
                Leaving the input box saves a draft automatically; every save is
                kept as a separate version.
              </p>
            </>
          )}
          {mode === "keyboard" && (
            <div className="answer-actions">
              <button
                className="secondary-button"
                onClick={() => setAnswer("")}
              >
                <Undo2 size={15} /> Clear draft
              </button>
              <button
                className="secondary-button"
                onClick={() => void save("draft")}
                disabled={isSaving}
              >
                <Save size={15} /> Save draft
              </button>
              <button
                className="primary-button"
                onClick={() => void save("submitted")}
                disabled={isSaving}
              >
                <Send size={15} /> Submit and analyze
              </button>
            </div>
          )}
          {submitted && (
            <div className="assessment-card">
              <div>
                <p className="eyebrow">ASSESSMENT ARCHIVE</p>
                <h4>The answer has entered the local score archive</h4>
              </div>
              <span>Awaiting score confirmation</span>
              <p>
                In “Error evidence”, you can create traceable scoring criteria,
                error causes and a module breakdown for this answer. AI grading
                is enabled only after you configure a service and key yourself.
              </p>
            </div>
          )}
          {submitted && task.kind === "bank" && (
            <OfficialSolution text={task.referenceSolution} />
          )}
        </aside>
      </div>
    </div>
  );
}
