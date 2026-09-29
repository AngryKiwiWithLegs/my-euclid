/** Question bank archive view: the desktop app shows the real question bank and import ledger; the browser preview falls back to a demo table. */
import {
  Archive,
  Camera,
  CheckCircle2,
  ChevronRight,
  FileSearch,
  FileText,
  Filter,
  Search,
  Upload,
} from "lucide-react";
import { useState } from "react";
import { PublishedQuestionLibrary } from "@/components/PublishedQuestionLibrary";
import { demoTasks } from "@/lib/demoQuestions";
import { isDesktop } from "@/lib/api";
import { formatDateTime } from "@/lib/ui";
import type { ImportKind } from "@/lib/views";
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
    <div className="inline-actions">
      <button className="text-action" onClick={() => openImport("source")}>
        <Upload size={15} /> Import documents
      </button>
      <button className="text-action" onClick={() => openImport("paper")}>
        <Camera size={15} /> Upload answers
      </button>
    </div>
  );
  if (isDesktop)
    return (
      <div className="view-shell">
        <SectionTitle
          eyebrow="SOURCE INDEX"
          title="Question bank archive"
          action={importActions}
        />
        <PublishedQuestionLibrary
          openTraining={openTraining}
          openReview={openReview}
        />
        <ImportLedger importJobs={importJobs} openReview={openReview} />
        <div className="archive-footnote">
          <Archive size={17} />
          <p>
            The official question bank shows only published questions; every
            record links back to the original, page number, OCR review version,
            split draft and human tags.
          </p>
        </div>
      </div>
    );
  return (
    <div className="view-shell">
      <SectionTitle
        eyebrow="SOURCE INDEX"
        title="Question bank archive"
        action={importActions}
      />
      <div className="library-toolbar">
        <label className="search-box">
          <Search size={16} />
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Search question number, source, topic"
          />
        </label>
        <label className="filter-select">
          <Filter size={15} />
          <select
            value={filter}
            onChange={event => setFilter(event.target.value)}
          >
            <option>All modules</option>
            <option>Sequences</option>
            <option>Counting</option>
            <option>Geometry</option>
          </select>
        </label>
        <span className="result-count">{filtered.length} sample entries</span>
      </div>
      <div className="library-table">
        <div className="table-head">
          <span>Source / part</span>
          <span>Tags</span>
          <span>Difficulty</span>
          <span>Status</span>
          <span />
        </div>
        {filtered.map(task => (
          <article className="library-row" key={task.id}>
            <div>
              <p className="record-id">{task.id}</p>
              <h4>
                {task.source} · {task.number}
              </h4>
              <small>{task.title}</small>
            </div>
            <div>
              {task.tags.map(tag => (
                <span className="tag" key={tag}>
                  {tag}
                </span>
              ))}
            </div>
            <span className="difficulty-dot">
              <i />
              {task.difficulty}
            </span>
            <span className="status-pill">{task.status}</span>
            <button
              className="row-action"
              onClick={() => openTraining(task.id)}
            >
              Open <ChevronRight size={15} />
            </button>
          </article>
        ))}
      </div>
      <ImportLedger importJobs={importJobs} openReview={openReview} />
      <div className="archive-footnote">
        <Archive size={17} />
        <p>
          Sample questions are only for showing the training interface. Really
          imported documents link back to the original file, page number, split
          area, OCR version and tag review records.
        </p>
      </div>
    </div>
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
        eyebrow="LOCAL IMPORT LEDGER"
        title="Archived real documents"
        action={
          <button className="text-action" onClick={openReview}>
            <FileSearch size={15} /> Open the review workbench
          </button>
        }
      />
      <div className="import-job-list">
        {importJobs.map(job => (
          <article key={job.id}>
            <div>
              <FileText size={17} />
              <span>
                <strong>{job.originalName}</strong>
                <small>
                  {job.kind === "paper_response"
                    ? "Paper answer"
                    : "Question document"}{" "}
                  · {formatDateTime(job.createdAt)}
                </small>
              </span>
            </div>
            <span className="job-status">
              <CheckCircle2 size={14} />{" "}
              {job.status === "needs_review"
                ? "Awaiting OCR / split review"
                : job.status}
            </span>
          </article>
        ))}
      </div>
    </section>
  );
}
