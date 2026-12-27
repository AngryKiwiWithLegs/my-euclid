/** Home dashboard: import entry point and training queue (the desktop app shows real questions from the bank ordered by priority; the browser preview falls back to sample data). */
import { t, translateMessage } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { Camera, ChevronRight, FilePlus2, PenLine } from "lucide-react";
import { api, isDesktop } from "@/lib/api";
import { demoTasks } from "@/lib/demoQuestions";
import type { ImportKind } from "@/lib/views";
import { OfficialPapers } from "@/components/OfficialPapers";
import { Toolbar } from "@/components/Toolbar";
import { Metric, SectionTitle } from "./shared";

interface QueueItem {
  id: string;
  source: string;
  title: string;
  tags: string[];
  difficulty: string;
  points: string;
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
        source: `${t(task.source)} · ${translateMessage(task.number)}`,
        title: task.title,
        tags: task.tags,
        difficulty: task.difficulty,
        points: `${task.points} points`,
      }));
  return (
    <>
      <Toolbar title={t("Workbench")}>
        <button
          className="icon-button"
          onClick={() => openImport("source")}
          title={t("Import documents")}
          aria-label={t("Import documents")}
        >
          <FilePlus2 size={17} />
        </button>
        <button
          className="icon-button"
          onClick={() => openImport("paper")}
          title={t("Upload paper answers")}
          aria-label={t("Upload paper answers")}
        >
          <Camera size={17} />
        </button>
      </Toolbar>
      <div className="view-shell">
        <section
          className="group metric-strip view-section"
          aria-label={t("Training overview")}
        >
          <Metric
            number={String(importedCount)}
            label={t("Archived documents")}
            note={t("Papers and documents saved on this Mac")}
          />
          <Metric
            number={String(answeredCount)}
            label={t("Questions answered")}
            note={t("With at least one submitted answer")}
          />
          <Metric
            number={String(dashboard?.confirmedCount ?? 0)}
            label={t("Scores confirmed")}
            note={t("Only confirmed scores enter reports")}
          />
          <Metric
            number={
              dashboard?.weightedScoreRate == null
                ? "—"
                : `${Math.round(dashboard.weightedScoreRate * 100)}%`
            }
            label={t("Average score")}
            note={t("Weighted by the marks of each question")}
          />
        </section>
        <OfficialPapers openMockExam={openMockExam} onImported={onImported} />
        <section className="view-section">
          <SectionTitle title={t("Add your own")} />
          <div className="group">
            <button className="list-row" onClick={() => openImport("source")}>
              <FilePlus2 size={17} />
              <span>
                <strong>{t("Import documents")}</strong>
                <small>{t("PDF, images or text from any other source")}</small>
              </span>
              <ChevronRight size={15} />
            </button>
            <button className="list-row" onClick={() => openImport("paper")}>
              <Camera size={17} />
              <span>
                <strong>{t("Upload paper answers")}</strong>
                <small>{t("Scans, photos or full papers")}</small>
              </span>
              <ChevronRight size={15} />
            </button>
            <button className="list-row" onClick={() => openImport("answer")}>
              <PenLine size={17} />
              <span>
                <strong>{t("New online answer")}</strong>
                <small>{t("Typed LaTeX, handwriting or a drawing")}</small>
              </span>
              <ChevronRight size={15} />
            </button>
          </div>
        </section>
        <section className="view-section">
          <SectionTitle
            title={t("Training queue")}
            action={
              <span className="subtle-caption">
                {isRealQueue
                  ? t("Top 5 by training priority")
                  : t("Sample questions, not counted in your data")}
              </span>
            }
          />
          <div className="group">
            {rows.map(task => (
              <article key={task.id} className="list-row">
                <div>
                  <strong>{translateMessage(task.title)}</strong>
                  <small>{task.source}</small>
                </div>
                <div>
                  {task.tags.map(tag => (
                    <span className="tag" key={tag}>
                      {t(tag)}
                    </span>
                  ))}
                </div>
                <span className="row-meta">
                  {t(task.difficulty)} · {translateMessage(task.points)}
                </span>
                <button
                  className="secondary-button"
                  onClick={() => openTraining(task.id)}
                >
                  {t("Start training")}
                </button>
              </article>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
