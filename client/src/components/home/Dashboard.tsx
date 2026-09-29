/** 首页仪表盘：导入入口与演示训练队列（示例数据，不计入统计）。 */
import { useMemo } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Download,
  FileUp,
  PenLine,
  ScanLine,
  Sparkles,
  TimerReset,
} from "lucide-react";
import { demoTasks } from "@/lib/demoQuestions";
import type { ImportKind } from "@/lib/views";
import { Metric, SectionTitle } from "./shared";

export function Dashboard({
  openImport,
  openTraining,
  importedCount,
}: {
  openImport: (kind: Exclude<ImportKind, null>) => void;
  openTraining: (id?: string) => void;
  importedCount: number;
}) {
  const today = useMemo(
    () =>
      new Intl.DateTimeFormat("zh-CN", {
        month: "long",
        day: "numeric",
        weekday: "long",
      }).format(new Date()),
    []
  );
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
          number="—"
          label="Current ability estimate"
          note="Computed after real answers"
        />
        <Metric
          number="0 h"
          label="Focused training this week"
          note="Timed sessions will show here"
        />
        <Metric
          number="TBD"
          label="First mock exam report"
          note="Generated after you finish a 150-minute paper"
        />
      </section>
      <section className="split-layout">
        <div className="main-column">
          <SectionTitle
            eyebrow="FIRST ACTION"
            title="Build your first training archive"
            action={
              <span className="subtle-caption">
                Every entry point can be tried in the current prototype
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
              <span className="queue-filter">
                <Clock3 size={15} /> Sample queue · not counted in data
              </span>
            }
          />
          <div className="task-list">
            {demoTasks.map((task, index) => (
              <article key={task.id} className="task-row">
                <span
                  className={`index-bar ${index === 1 ? "vermilion" : index === 2 ? "graphite" : "navy"}`}
                />
                <div className="task-index">0{index + 1}</div>
                <div className="task-content">
                  <p>
                    {task.source} · {task.number}
                  </p>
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
                    {task.difficulty} · {task.points} 分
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
      <button className="outline-button">
        <Download size={15} /> View the data migration spec
      </button>
    </aside>
  );
}
