/** Home dashboard: import entry point and training queue (the desktop app shows real questions from the bank ordered by priority; the browser preview falls back to sample data). */
import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Clock3,
  FileUp,
  PenLine,
  ScanLine,
  Sparkles,
  TimerReset,
} from "lucide-react";
import { api, isDesktop } from "@/lib/api";
import { demoTasks } from "@/lib/demoQuestions";
import type { ImportKind } from "@/lib/views";
import { OfficialPapers } from "@/components/OfficialPapers";
import { Metric, SectionTitle } from "./shared";

interface QueueItem {
  id: string;
  source: string;
  title: string;
  tags: string[];
  difficulty: string;
  points: string;
  status: string;
}

export function Dashboard({
  openImport,
  openTraining,
  importedCount,
  dashboard,
  answeredCount,
  openMockExam,
  onImported,
}: {
  openImport: (kind: Exclude<ImportKind, null>) => void;
  openTraining: (id?: string) => void;
  importedCount: number;
  dashboard: MyEuclidAssessmentDashboard | null;
  answeredCount: number;
  openMockExam: (examId: string) => void;
  onImported: () => Promise<void>;
}) {
  const today = useMemo(
    () =>
      new Intl.DateTimeFormat("en-CA", {
        month: "long",
        day: "numeric",
        weekday: "long",
      }).format(new Date()),
    []
  );
  // null = browser preview or still reading; array = the real question bank queue (possibly empty)
  const [queue, setQueue] = useState<QueueItem[] | null>(null);
  useEffect(() => {
    if (!isDesktop) {
      setQueue([]);
      return;
    }
    let cancelled = false;
    api()
      .library.listQuestions({ limit: 5 })
      .then(
        questions =>
          !cancelled &&
          setQueue(
            questions.map(question => ({
              id: question.id,
              source: `${question.sourceName} · ${question.competitionYear ?? "—"} · ${question.label}`,
              title: question.title || question.label,
              tags: [
                question.primaryTopic,
                ...question.secondaryTopics,
                ...question.methods,
              ]
                .filter(Boolean)
                .slice(0, 3),
              difficulty: question.difficulty
                ? `${question.difficulty}/5`
                : "Not set",
              points:
                question.maximumPoints != null
                  ? `${question.maximumPoints} points`
                  : "Points not set",
              status: "Published",
            }))
          )
      )
      .catch(() => !cancelled && setQueue([]));
    return () => {
      cancelled = true;
    };
  }, [importedCount]);
  const isRealQueue = Boolean(queue && queue.length);
  const rows: QueueItem[] = isRealQueue
    ? queue!
    : demoTasks.map(task => ({
        id: task.id,
        source: `${task.source} · ${task.number}`,
        title: task.title,
        tags: task.tags,
        difficulty: task.difficulty,
        points: `${task.points} points`,
        status: task.status,
      }));
  return (
    <>
      <section className="intro-row">
        <div className="intro-copy">
          <p className="eyebrow">{today} · EVIDENCE-LED PRACTICE</p>
          <h2>
            Start from the evidence, <em>find your next breakthrough.</em>
          </h2>
          <p>
            Put original papers, online work and paper answers into one training
            archive. After you import your first document, the system builds a
            reviewable question index.
          </p>
        </div>
        <div
          className="paper-hero"
          aria-label="Math archive material decoration"
        />
      </section>
      <section className="metric-strip" aria-label="Training overview">
        <Metric
          number={String(importedCount)}
          label="Archived documents"
          note={
            importedCount
              ? "Written to the local SQLite archive"
              : "Import documents to start building the index"
          }
        />
        <Metric
          number={String(answeredCount)}
          label="Questions answered"
          note="With at least one submitted answer"
        />
        <Metric
          number={String(dashboard?.confirmedCount ?? 0)}
          label="Scores confirmed"
          note="Only confirmed scores enter reports"
        />
        <Metric
          number={
            dashboard?.weightedScoreRate == null
              ? "—"
              : `${Math.round(dashboard.weightedScoreRate * 100)}%`
          }
          label="Average score"
          note="Weighted by the marks of each question"
        />
      </section>
      <section className="split-layout">
        <div className="main-column">
          <OfficialPapers openMockExam={openMockExam} onImported={onImported} />
          <SectionTitle
            eyebrow="FIRST ACTION"
            title="Add your own documents"
            action={
              <span className="subtle-caption">
                PDFs, photos and text from any other source
              </span>
            }
          />
          <div className="import-grid">
            <button
              className="import-card"
              onClick={() => openImport("source")}
            >
              <span className="import-icon">
                <FileUp size={21} />
              </span>
              <span>
                <strong>Import documents</strong>
                <small>PDF · images · text</small>
              </span>
              <ArrowUpRight size={16} />
            </button>
            <button className="import-card" onClick={() => openImport("paper")}>
              <span className="import-icon">
                <ScanLine size={21} />
              </span>
              <span>
                <strong>Upload paper answers</strong>
                <small>Scans · photos · full papers</small>
              </span>
              <ArrowUpRight size={16} />
            </button>
            <button
              className="import-card"
              onClick={() => openImport("answer")}
            >
              <span className="import-icon">
                <PenLine size={21} />
              </span>
              <span>
                <strong>New online answer</strong>
                <small>LaTeX · handwriting · drawing</small>
              </span>
              <ArrowUpRight size={16} />
            </button>
          </div>
          <SectionTitle
            eyebrow="CURATED QUEUE"
            title="Training queue"
            action={
              isRealQueue ? (
                <span className="queue-filter">
                  <Clock3 size={15} /> Real question bank · ordered by training
                  priority
                </span>
              ) : (
                <span className="queue-filter">
                  <Clock3 size={15} /> Sample queue · not counted in data
                </span>
              )
            }
          />
          <div className="task-list">
            {rows.map((task, index) => (
              <article key={task.id} className="task-row">
                <span
                  className={`index-bar ${index === 1 ? "vermilion" : index === 2 ? "graphite" : "navy"}`}
                />
                <div className="task-index">0{index + 1}</div>
                <div className="task-content">
                  <p>{task.source}</p>
                  <h4>{task.title}</h4>
                  <div>
                    {task.tags.map(tag => (
                      <span className="tag" key={tag}>
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="task-time">
                  <TimerReset size={15} />
                  <span>
                    {task.difficulty} · {task.points}
                  </span>
                </div>
                <button
                  className="start-button"
                  onClick={() => openTraining(task.id)}
                >
                  {task.status === "To review"
                    ? "View evidence"
                    : "Start training"}
                </button>
              </article>
            ))}
            {isRealQueue && (
              <p className="session-hint" style={{ padding: "10px 14px" }}>
                After you publish more questions, the top 5 by training priority
                appear here.
              </p>
            )}
          </div>
        </div>
        <EvidenceDrawer />
      </section>
    </>
  );
}

function EvidenceDrawer() {
  return (
    <aside className="evidence-drawer">
      <div className="drawer-head">
        <div>
          <p className="eyebrow">TRACEABILITY</p>
          <h3>Archive evidence</h3>
        </div>
      </div>
      <div className="evidence-list">
        <article className="evidence-item">
          <span className="navy-accent" />
          <div>
            <p>OCR</p>
            <small>
              After import, pages, recognized text and part boundaries appear
              here.
            </small>
          </div>
        </article>
        <article className="evidence-item">
          <span className="red-accent" />
          <div>
            <p>Tags</p>
            <small>
              AI suggestions and human review status coexist and can be rolled
              back.
            </small>
          </div>
        </article>
        <article className="evidence-item">
          <span className="graphite-accent" />
          <div>
            <p>Archive</p>
            <small>
              Original documents can always be traced back from questions and
              reports.
            </small>
          </div>
        </article>
      </div>
      <div className="ai-note">
        <Sparkles size={18} />
        <div>
          <strong>AI only works when you start it</strong>
          <p>
            OCR, splitting, scoring and explanations all keep their review
            basis.
          </p>
        </div>
      </div>
    </aside>
  );
}
