/** Question bank archive view: the desktop app shows the real question bank and import ledger; the browser preview falls back to a demo table. */
import {
  Camera,
  ChevronRight,
  FilePlus2,
  FileText,
  Search,
} from "lucide-react";
import { useState } from "react";
import { PublishedQuestionLibrary } from "@/components/PublishedQuestionLibrary";
import { demoTasks } from "@/lib/demoQuestions";
import { isDesktop } from "@/lib/api";
import { formatDateTime } from "@/lib/ui";
import type { ImportKind } from "@/lib/views";
import { Toolbar } from "@/components/Toolbar";
import { SectionTitle } from "./shared";

export function LibraryView({
  openImport,
  openTraining,
  importJobs,
  openReview,
}: {
  openImport: (kind: Exclude<ImportKind, null>) => void;
  openTraining: (id: string) => void;
  importJobs: MyEuclidImportJob[];
  openReview: () => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All modules");
  const filtered = demoTasks.filter(
    task =>
      `${task.source}${task.title}${task.tags.join("")}`
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (filter === "All modules" || task.tags.includes(filter))
  );
  const importActions = (
    <>
      <button
        className="icon-button"
        onClick={() => openImport("source")}
        title="Import documents"
        aria-label="Import documents"
      >
        <FilePlus2 size={17} />
      </button>
      <button
        className="icon-button"
        onClick={() => openImport("paper")}
        title="Upload answers"
        aria-label="Upload answers"
      >
        <Camera size={17} />
      </button>
    </>
  );
  if (isDesktop)
    return (
      <PublishedQuestionLibrary
        openTraining={openTraining}
        openReview={openReview}
        toolbarActions={importActions}
      >
        <ImportLedger importJobs={importJobs} openReview={openReview} />
      </PublishedQuestionLibrary>
    );
  return (
    <>
      <Toolbar
        title="Question bank"
        subtitle={`${filtered.length} sample entries`}
      >
        <label className="search-box">
          <Search size={14} />
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Search"
            aria-label="Search question number, source or topic"
          />
        </label>
        <label className="filter-select">
          <select
            value={filter}
            onChange={event => setFilter(event.target.value)}
            aria-label="Topic"
          >
            <option>All modules</option>
            <option>Sequences</option>
            <option>Counting</option>
            <option>Geometry</option>
          </select>
        </label>
        {importActions}
      </Toolbar>
      <div className="view-shell">
        <div className="group">
          <div className="table-head">
            <span>Question</span>
            <span>Tags</span>
            <span>Difficulty</span>
            <span />
          </div>
          {filtered.map(task => (
            <article className="library-row" key={task.id}>
              <div>
                <h4>{task.title}</h4>
                <small>
                  {task.source} · {task.number}
                </small>
              </div>
              <div>
                {task.tags.map(tag => (
                  <span className="tag" key={tag}>
                    {tag}
                  </span>
                ))}
              </div>
              <span className="difficulty-dot">{task.difficulty}</span>
              <div className="library-actions">
                <button
                  className="row-action"
                  onClick={() => openTraining(task.id)}
                >
                  Train <ChevronRight size={14} />
                </button>
              </div>
            </article>
          ))}
        </div>
        <p className="archive-footnote">
          Sample questions only show the training interface. Imported questions
          link back to their original file and page.
        </p>
      </div>
    </>
  );
}

function ImportLedger({
  importJobs,
  openReview,
}: {
  importJobs: MyEuclidImportJob[];
  openReview: () => void;
}) {
  if (!importJobs.length) return null;
  return (
    <section className="import-ledger">
      <SectionTitle
        title="Archived documents"
        action={
          <button className="text-action" onClick={openReview}>
            Open the review workbench
          </button>
        }
      />
      <div className="group">
        {importJobs.map(job => (
          <article className="list-row" key={job.id}>
            <FileText size={17} />
            <div>
              <strong>{job.originalName}</strong>
              <small>
                {job.kind === "paper_response"
                  ? "Paper answer"
                  : "Question document"}{" "}
                · {formatDateTime(job.createdAt)}
              </small>
            </div>
            {job.status === "needs_review" && (
              <span className="row-meta">Awaiting review</span>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
