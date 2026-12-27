/** Euclid Archive: full mock exams use immutable snapshots of published questions, and create a unified answer session for each question. */
import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  CircleDashed,
  Clock3,
  FileCheck2,
  TimerReset,
} from "lucide-react";
import { api, isDesktop, runAction } from "@/lib/api";
import { MOCK_EXAM } from "@/lib/constants";
import { MathText } from "@/components/MathText";
import { OfficialSolution } from "@/components/OfficialSolution";
import { SectionTitle } from "@/components/home/shared";
import { formatDateTime, mockExamStatusName } from "@/lib/ui";
import "./MockExamWorkspace.css";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Toolbar } from "@/components/Toolbar";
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
    <span
      className={`toolbar-clock ${remaining === 0 ? "is-expired" : ""}`}
      title="Time remaining"
    >
      <Clock3 size={14} /> {formatRemaining(remaining)}
    </span>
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
        <span>Your answer</span>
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
  modeSwitch,
}: {
  initialExamId?: string;
  modeSwitch: React.ReactNode;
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
      <>
        <Toolbar title="Training sessions">{modeSwitch}</Toolbar>
        <div className="view-shell review-empty-shell">
          <div className="review-empty">
            <TimerReset size={32} />
            <h3>The browser preview doesn't create local mock exams.</h3>
            <p>
              Use <code>pnpm dev:desktop</code> to create a real local
              10-question, 150-minute mock exam from published questions.
            </p>
          </div>
        </div>
      </>
    );
  if (exam) {
    const item = exam.items[activeItem] ?? exam.items[0];
    return (
      <>
        <Toolbar
          title={exam.title}
          subtitle={`${exam.questionCount} questions · ${totalPoints || "—"} points · ${mockExamStatusName(exam.status)}`}
          onBack={() => setExam(null)}
          backLabel="Back to mock exam list"
        >
          <MockClock exam={exam} />
          {exam.status === "active" && (
            <button
              className="primary-button"
              onClick={() => void submit()}
              disabled={busy}
            >
              Hand in…
            </button>
          )}
        </Toolbar>
        {exam.status === "draft" ? (
          <div className="view-shell">
            <div className="review-empty">
              <TimerReset size={32} />
              <h3>Ready when you are</h3>
              <p>
                The questions appear when you start, together with the
                150-minute clock.
              </p>
              <button
                className="primary-button"
                onClick={() => void start()}
                disabled={busy}
              >
                Start the exam
              </button>
            </div>
          </div>
        ) : (
          <div className="view-shell mock-exam-layout">
            <aside className="mock-question-nav" aria-label="Questions">
              {exam.items.map((item, index) => (
                <button
                  key={item.id}
                  className={activeItem === index ? "is-selected" : ""}
                  onClick={() => setActiveItem(index)}
                >
                  <span>
                    Question {item.ordinal}
                    {exam.status === "submitted" && (
                      <small>{item.primaryTopic || "Untagged"}</small>
                    )}
                  </span>
                  {item.submittedResponseCount ? (
                    <CheckCircle2 size={15} aria-label="Submitted" />
                  ) : item.responseCount ? (
                    <CircleDashed size={15} aria-label="Draft saved" />
                  ) : null}
                </button>
              ))}
            </aside>
            {item && (
              <main className="mock-problem">
                <article className="paper">
                  <div className="paper-label">
                    <span>{exam.title}</span>
                    <span>
                      {[
                        item.maximumPoints && `${item.maximumPoints} points`,
                        exam.status === "submitted" &&
                          item.difficulty &&
                          `Difficulty ${item.difficulty}/5`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </div>
                  <h2>{item.title || item.label}</h2>
                  <MathText text={item.promptText} />
                </article>
                <MockExamAnswer
                  key={item.id}
                  exam={exam}
                  item={item}
                  onSaved={refresh}
                />
                {exam.status === "submitted" && (
                  <OfficialSolution
                    text={
                      questions.find(
                        question => question.id === item.questionId
                      )?.referenceSolution ?? ""
                    }
                  />
                )}
              </main>
            )}
          </div>
        )}
        {confirmSubmit && (
          <ConfirmDialog
            title="Hand in this exam?"
            message="You can’t change your answers after this. Every saved version is kept for scoring."
            confirmLabel="Hand in"
            busy={busy}
            onConfirm={() => void submitConfirmed()}
            onClose={() => setConfirmSubmit(false)}
          />
        )}
      </>
    );
  }
  return (
    <>
      <Toolbar title="Training sessions">{modeSwitch}</Toolbar>
      <div className="view-shell">
        {exams.length > 0 && (
          <section className="view-section">
            <SectionTitle title="Your mock exams" />
            <div className="group">
              {exams.map(item => (
                <button
                  className="list-row"
                  key={item.id}
                  onClick={() => {
                    setExam(item);
                    setActiveItem(0);
                  }}
                >
                  {item.status === "submitted" ? (
                    <CheckCircle2 size={17} />
                  ) : (
                    <TimerReset size={17} />
                  )}
                  <span>
                    <strong>{item.title}</strong>
                    <small>
                      {item.questionCount} questions ·{" "}
                      {mockExamStatusName(item.status)}
                    </small>
                  </span>
                  <span className="row-meta">
                    {formatDateTime(item.submittedAt ?? item.createdAt)}
                  </span>
                  <ChevronRight size={15} />
                </button>
              ))}
            </div>
          </section>
        )}
        <div className="mock-builder-grid">
          <section>
            <SectionTitle
              title="New exam from your question bank"
              action={
                <span className="subtle-caption">
                  {selectedIds.length} of {MOCK_EXAM.questionCount} chosen
                </span>
              }
            />
            {questions.length ? (
              <div className="group mock-question-picker">
                {questions.map(question => (
                  <label key={question.id} className="list-row">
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
                      <strong>{question.title || question.label}</strong>
                      <small>
                        {question.sourceName} {question.competitionYear} ·{" "}
                        {question.label} · {question.primaryTopic}
                      </small>
                    </div>
                    <span className="row-meta">
                      Difficulty {question.difficulty ?? "—"} ·{" "}
                      {question.maximumPoints ?? "—"} points
                    </span>
                  </label>
                ))}
              </div>
            ) : (
              <div className="review-empty">
                <FileCheck2 size={24} />
                <h3>No questions yet</h3>
                <p>
                  Add an official paper on the Workbench to take it as an exam
                  right away.
                </p>
              </div>
            )}
          </section>
          <aside>
            <SectionTitle title="Exam" />
            <div className="group mock-create-card">
              <label>
                Title
                <input
                  value={title}
                  onChange={event => setTitle(event.target.value)}
                />
              </label>
              <dl>
                <div>
                  <dt>Questions</dt>
                  <dd>10</dd>
                </div>
                <div>
                  <dt>Time</dt>
                  <dd>150 minutes</dd>
                </div>
              </dl>
              <button
                className="primary-button wide-button"
                disabled={
                  busy || selectedIds.length !== MOCK_EXAM.questionCount
                }
                onClick={() => void create()}
              >
                Create exam
              </button>
              <button
                className="secondary-button wide-button"
                disabled={composing}
                onClick={() => void composeWithAi()}
              >
                {composing ? "Choosing questions…" : "Let AI choose 10"}
              </button>
            </div>
            <p className="archive-footnote">
              Questions are copied into the exam, so later edits to the question
              bank don’t change it.
            </p>
          </aside>
        </div>
      </div>
    </>
  );
}
