/** Euclid Archive: full mock exams use immutable snapshots of published questions, and create a unified answer session for each question. */
import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock3,
  FileCheck2,
  Play,
  Plus,
  Send,
  Sparkles,
  TimerReset,
} from "lucide-react";
import { api, isDesktop, runAction } from "@/lib/api";
import { MOCK_EXAM } from "@/lib/constants";
import { MathText } from "@/components/MathText";
import { OfficialSolution } from "@/components/OfficialSolution";
import { mockExamStatusName } from "@/lib/ui";
import "./MockExamWorkspace.css";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useNotify } from "@/lib/toast";

const formatRemaining = (seconds: number) =>
  `${String(Math.max(0, Math.floor(seconds / 3600))).padStart(2, "0")}:${String(Math.max(0, Math.floor((seconds % 3600) / 60))).padStart(2, "0")}:${String(Math.max(0, seconds % 60)).padStart(2, "0")}`;

/** The timer is its own small component: per-second re-renders happen only inside the clock, without touching the question list. */
function MockClock({ exam }: { exam: MyEuclidMockExam }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (exam.status !== "active") return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [exam.status]);
  const remaining = !exam.startedAt
    ? exam.durationSeconds
    : Math.max(
        0,
        exam.durationSeconds -
          Math.floor((now - new Date(exam.startedAt).getTime()) / 1000)
      );
  return (
    <div className={`mock-clock ${remaining === 0 ? "is-expired" : ""}`}>
      <Clock3 size={18} />
      <strong>{formatRemaining(remaining)}</strong>
      <span>Time remaining</span>
    </div>
  );
}

function MockExamAnswer({
  exam,
  item,
  onSaved,
}: {
  exam: MyEuclidMockExam;
  item: MyEuclidMockExamItem;
  onSaved: () => Promise<void>;
}) {
  const notify = useNotify();
  const [answer, setAnswer] = useState(item.latestAnswer);
  const [busy, setBusy] = useState(false);
  const save = (status: "draft" | "submitted") =>
    runAction({
      setBusy,
      notify,
      fallbackError: "Failed to save the mock exam answer.",
      work: async () => {
        await api().practice.saveResponse({
          sessionId: item.sessionId,
          referenceKey: `mock:${exam.id}:q:${item.ordinal}`,
          title: `${exam.title} · Question ${item.ordinal}`,
          answerFormat: "keyboard",
          content: answer,
          status,
        });
        await onSaved();
        notify(
          status === "submitted"
            ? `Answer to question ${item.ordinal} submitted to the mock exam archive.`
            : `Draft for question ${item.ordinal} saved.`
        );
      },
    });
  return (
    <section className="mock-answer">
      <label>
        <span>Answer to question {item.ordinal}</span>
        <textarea
          value={answer}
          onChange={event => setAnswer(event.target.value)}
          onBlur={event => {
            // Moving to another question keeps the work; the save buttons do their own saving
            const staysHere = event.currentTarget
              .closest(".mock-answer")
              ?.contains(event.relatedTarget);
            if (!staysHere && answer.trim() && answer !== item.latestAnswer)
              void save("draft");
          }}
          placeholder="Work through this question here; saving a draft doesn't hand in the exam early."
          disabled={exam.status === "submitted"}
        />
      </label>
      <div>
        <small>
          {item.submittedResponseCount
            ? "This question has a submitted version"
            : item.responseCount
              ? "This question has a draft version"
              : "No answer saved for this question yet"}
        </small>
        <button
          className="secondary-button"
          disabled={busy || exam.status === "submitted"}
          onClick={() => void save("draft")}
        >
          Save draft
        </button>
        <button
          className="primary-button"
          disabled={busy || exam.status === "submitted"}
          onClick={() => void save("submitted")}
        >
          Submit this question
        </button>
      </div>
    </section>
  );
}

export function MockExamWorkspace({
  initialExamId,
  backToSingle,
}: {
  initialExamId?: string;
  backToSingle: () => void;
}) {
  const notify = useNotify();
  const [questions, setQuestions] = useState<MyEuclidQuestionBankQuestion[]>(
    []
  );
  const [exams, setExams] = useState<MyEuclidMockExam[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [exam, setExam] = useState<MyEuclidMockExam | null>(null);
  const [activeItem, setActiveItem] = useState(0);
  const [title, setTitle] = useState(
    () => `Euclid full mock exam · ${new Date().toLocaleDateString("en-CA")}`
  );
  const [busy, setBusy] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [composing, setComposing] = useState(false);
  const refresh = async () => {
    if (!isDesktop) return;
    const [nextQuestions, nextExams] = await Promise.all([
      api().library.listQuestions({ limit: 500 }),
      api().mockExam.list(),
    ]);
    setQuestions(nextQuestions);
    setExams(nextExams);
    if (exam) {
      const updated = await api().mockExam.get(exam.id);
      setExam(updated);
    } else if (initialExamId)
      setExam(nextExams.find(item => item.id === initialExamId) ?? null);
  };
  useEffect(() => {
    refresh().catch(error =>
      notify(
        `Failed to read the mock exam archive: ${error instanceof Error ? error.message : "Unknown error"}`
      )
    );
  }, []);
  const toggle = (id: string) =>
    setSelectedIds(current =>
      current.includes(id)
        ? current.filter(item => item !== id)
        : current.length < MOCK_EXAM.questionCount
          ? [...current, id]
          : current
    );
  const totalPoints =
    exam?.items.reduce((sum, item) => sum + (item.maximumPoints ?? 0), 0) ?? 0;
  const composeWithAi = () =>
    runAction({
      setBusy: setComposing,
      notify,
      fallbackError: "AI exam assembly failed.",
      work: async () => {
        notify(
          "AI assembling the exam: choosing questions to match the real Euclid paper structure (10 questions, increasing difficulty, multi-module coverage)…"
        );
        const result = await api().ai.composeMockExam({ title });
        setExam(result.exam);
        setExams(current => [result.exam, ...current]);
        setActiveItem(0);
        notify(
          result.rationale
            ? `AI exam assembly done (${result.providerLabel}): ${result.rationale}`
            : `AI exam assembly done (${result.providerLabel}): created a 10-question mock exam balanced by module and difficulty.`
        );
      },
    });
  const create = () =>
    runAction({
      setBusy,
      notify,
      fallbackError: "Failed to create the mock exam.",
      work: async () => {
        const next = await api().mockExam.create({
          title,
          questionIds: selectedIds,
          durationSeconds: MOCK_EXAM.durationSeconds,
        });
        setExam(next);
        setExams(current => [next, ...current]);
        setActiveItem(0);
        notify(
          `Full mock exam created: ${MOCK_EXAM.questionCount} questions, 150 minutes, with the questions written to an immutable snapshot.`
        );
      },
    });
  const start = () =>
    runAction({
      setBusy,
      notify,
      fallbackError: "The mock exam couldn't start.",
      work: async () => {
        if (!exam) return;
        const next = await api().mockExam.start(exam.id);
        setExam(next);
        notify(
          "Mock exam started. Timing is recorded only locally, and answers are never uploaded automatically."
        );
      },
    });
  const submit = async () => {
    if (!isDesktop || !exam) return;
    setConfirmSubmit(true);
  };
  const submitConfirmed = async () => {
    if (!exam) return;
    setConfirmSubmit(false);
    try {
      setBusy(true);
      const next = await api().mockExam.submit(exam.id);
      setExam(next);
      await refresh();
      notify(
        "Mock exam handed in. You can now score and review it in Error evidence and Reports."
      );
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Failed to hand in the mock exam."
      );
    } finally {
      setBusy(false);
    }
  };
  if (!isDesktop)
    return (
      <div className="view-shell">
        <div className="review-empty">
          <TimerReset size={32} />
          <h3>The browser preview doesn't create local mock exams.</h3>
          <p>
            Use <code>pnpm dev:desktop</code> to create a real local
            10-question, 150-minute mock exam from published questions.
          </p>
        </div>
      </div>
    );
  if (exam) {
    const item = exam.items[activeItem] ?? exam.items[0];
    return (
      <div className="view-shell mock-exam-view">
        <div className="mock-exam-head">
          <button className="text-action" onClick={() => setExam(null)}>
            Back to mock exam list
          </button>
          <div>
            <p className="eyebrow">FULL EUCLID SIMULATION</p>
            <h3>{exam.title}</h3>
            <small>
              {exam.questionCount} questions · {totalPoints || "—"} points total
              · {mockExamStatusName(exam.status)}
            </small>
          </div>
          <MockClock exam={exam} />
          {exam.status === "draft" && (
            <button
              className="primary-button"
              onClick={() => void start()}
              disabled={busy}
            >
              <Play size={15} /> Start the 150-minute mock exam
            </button>
          )}
          {exam.status === "active" && (
            <button
              className="primary-button"
              onClick={() => void submit()}
              disabled={busy}
            >
              <Send size={15} /> Hand in and go to scoring
            </button>
          )}
        </div>
        <div className="mock-exam-layout">
          <aside className="mock-question-nav">
            {exam.items.map((item, index) => (
              <button
                key={item.id}
                className={activeItem === index ? "is-selected" : ""}
                disabled={exam.status === "draft"}
                onClick={() => setActiveItem(index)}
              >
                <strong>{String(item.ordinal).padStart(2, "0")}</strong>
                <span>
                  {item.submittedResponseCount ? (
                    <CheckCircle2 size={14} />
                  ) : item.responseCount ? (
                    <FileCheck2 size={14} />
                  ) : (
                    "—"
                  )}
                </span>
                {exam.status === "submitted" && (
                  <small>{item.primaryTopic || "Untagged"}</small>
                )}
              </button>
            ))}
          </aside>
          {exam.status === "draft" && (
            <main className="mock-problem">
              <h2>Ready when you are</h2>
              <p className="mock-prompt">
                The questions appear when you start, together with the clock.
              </p>
            </main>
          )}
          {exam.status !== "draft" && item && (
            <main className="mock-problem">
              <div className="mock-problem-meta">
                <span>{item.label}</span>
                {exam.status === "submitted" && (
                  <>
                    <span>{item.primaryTopic}</span>
                    <span>
                      {item.difficulty
                        ? `Difficulty ${item.difficulty}/5`
                        : "Difficulty not set"}
                    </span>
                  </>
                )}
                {item.maximumPoints && <span>{item.maximumPoints} points</span>}
              </div>
              <h2>{item.title || item.label}</h2>
              <MathText text={item.promptText} className="mock-prompt" />
              <MockExamAnswer
                key={item.id}
                exam={exam}
                item={item}
                onSaved={refresh}
              />
              {exam.status === "submitted" && (
                <OfficialSolution
                  text={
                    questions.find(question => question.id === item.questionId)
                      ?.referenceSolution ?? ""
                  }
                />
              )}
            </main>
          )}
        </div>
        {confirmSubmit && (
          <ConfirmDialog
            title="Confirm hand-in"
            message="After handing in, the mock exam is locked as submitted, but existing answer versions are kept."
            confirmLabel="Hand in and go to scoring"
            busy={busy}
            onConfirm={() => void submitConfirmed()}
            onClose={() => setConfirmSubmit(false)}
          />
        )}
      </div>
    );
  }
  return (
    <div className="view-shell mock-exam-builder">
      <div className="section-heading">
        <div>
          <p className="eyebrow">EUCLID 150-MINUTE SIMULATION</p>
          <h3>Full mock exam</h3>
        </div>
        <button className="text-action" onClick={backToSingle}>
          Back to single-question training
        </button>
      </div>
      <section className="mock-intro">
        <TimerReset size={21} />
        <div>
          <strong>10 questions · 150 minutes · immutable exam snapshot</strong>
          <p>
            Choose exactly 10 questions from the published real question bank.
            Once created, problem statements, tags and full marks are written to
            a local snapshot, and later edits to the question bank won't change
            a mock exam already created.
          </p>
        </div>
      </section>
      <div className="mock-builder-grid">
        <section>
          <div className="mock-builder-head">
            <div>
              <p className="eyebrow">QUESTION SELECTION</p>
              <h4>Choose questions</h4>
            </div>
            <strong>
              {selectedIds.length} / {MOCK_EXAM.questionCount}
            </strong>
          </div>
          {questions.length ? (
            <div className="mock-question-picker">
              {questions.map(question => (
                <label
                  key={question.id}
                  className={
                    selectedIds.includes(question.id) ? "is-selected" : ""
                  }
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(question.id)}
                    onChange={() => toggle(question.id)}
                    disabled={
                      !selectedIds.includes(question.id) &&
                      selectedIds.length >= MOCK_EXAM.questionCount
                    }
                  />
                  <div>
                    <strong>
                      {question.sourceName} {question.competitionYear} ·{" "}
                      {question.label}
                    </strong>
                    <span>{question.title}</span>
                    <small>
                      {question.primaryTopic} · Difficulty{" "}
                      {question.difficulty ?? "—"} ·{" "}
                      {question.maximumPoints ?? "—"} points
                    </small>
                  </div>
                </label>
              ))}
            </div>
          ) : (
            <div className="review-empty">
              <FileCheck2 size={24} />
              <h3>Publish official questions first.</h3>
              <p>
                Questions can only be included in a real mock exam after you
                confirm the split and complete the tags in the review workbench.
              </p>
            </div>
          )}
        </section>
        <aside className="mock-create-card">
          <p className="eyebrow">EXAM ARCHIVE</p>
          <h4>Create a mock exam paper</h4>
          <label>
            Exam title
            <input
              value={title}
              onChange={event => setTitle(event.target.value)}
            />
          </label>
          <dl>
            <div>
              <dt>Questions</dt>
              <dd>10 questions</dd>
            </div>
            <div>
              <dt>Duration</dt>
              <dd>150 minutes</dd>
            </div>
            <div>
              <dt>Answers</dt>
              <dd>Local unified answer session</dd>
            </div>
          </dl>
          <button
            className="primary-button wide-button"
            disabled={busy || selectedIds.length !== MOCK_EXAM.questionCount}
            onClick={() => void create()}
          >
            <Plus size={15} /> Create full mock exam
          </button>
          <button
            className="secondary-button wide-button ai-compose-button"
            disabled={composing}
            onClick={() => void composeWithAi()}
          >
            <Sparkles size={15} />{" "}
            {composing
              ? "AI assembling the exam…"
              : "AI smart assembly (auto-pick 10 questions)"}
          </button>
          <small>
            Manual assembly requires choosing exactly 10 questions; AI assembly
            picks from the question bank automatically, balancing modules and
            difficulty. If the bank has fewer than 10 questions, first run AI
            automatic review or generate variant questions.
          </small>
        </aside>
      </div>
      {exams.length > 0 && (
        <section className="mock-history">
          <div className="mock-builder-head">
            <div>
              <p className="eyebrow">LOCAL EXAM ARCHIVE</p>
              <h4>Mock exams created</h4>
            </div>
          </div>
          {exams.map(item => (
            <button
              key={item.id}
              onClick={() => {
                setExam(item);
                setActiveItem(0);
              }}
            >
              <span>
                {item.status === "submitted" ? (
                  <CheckCircle2 size={16} />
                ) : (
                  <TimerReset size={16} />
                )}
              </span>
              <div>
                <strong>{item.title}</strong>
                <small>
                  {item.questionCount} questions ·{" "}
                  {mockExamStatusName(item.status)}
                </small>
              </div>
              <em>
                {item.submittedAt
                  ? new Date(item.submittedAt).toLocaleString("en-CA")
                  : new Date(item.createdAt).toLocaleString("en-CA")}
              </em>
            </button>
          ))}
        </section>
      )}
    </div>
  );
}
