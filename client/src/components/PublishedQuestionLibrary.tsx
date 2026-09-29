/** Euclid Archive: the official question bank shows traceable questions, and offers a per-use authorized interactive explanation entry point in the desktop app. */
import {
  BookOpenCheck,
  ChevronRight,
  Filter,
  Search,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api, isDesktop } from "@/lib/api";
import { TutorPanel } from "./TutorPanel";

export function PublishedQuestionLibrary({
  openTraining,
  openReview,
}: {
  openTraining: (id: string) => void;
  openReview: () => void;
}) {
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("All modules");
  const [rows, setRows] = useState<MyEuclidQuestionBankQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [tutorQuestion, setTutorQuestion] =
    useState<MyEuclidQuestionBankQuestion | null>(null);
  const [variantBusy, setVariantBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const refresh = async () => {
    if (!isDesktop) return;
    setLoading(true);
    try {
      setRows(
        await api().library.listQuestions({
          query,
          primaryTopic: topic === "All modules" ? undefined : topic,
        })
      );
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Failed to read the local question bank."
      );
    } finally {
      setLoading(false);
    }
  };
  const generateVariant = async (row: MyEuclidQuestionBankQuestion) => {
    if (!isDesktop) return;
    try {
      setVariantBusy(row.id);
      setNotice(
        `Generating an AI variant question for “${row.title || row.label}”…`
      );
      const created = await api().ai.generateVariants({
        questionId: row.id,
        count: 1,
      });
      setNotice(
        created.length
          ? `AI variant question “${created[0].title || created[0].label}” generated and published to the question bank.`
          : "AI didn't return a variant question."
      );
      await refresh();
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "AI variant generation failed"
      );
    } finally {
      setVariantBusy(null);
    }
  };
  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 100);
    return () => window.clearTimeout(timer);
  }, [query, topic]);
  const topics = useMemo(
    () => [
      "All modules",
      ...Array.from(new Set(rows.map(row => row.primaryTopic).filter(Boolean))),
    ],
    [rows]
  );
  return (
    <>
      <div className="library-toolbar">
        <label className="search-box">
          <Search size={16} />
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Search question number, source, topic, method"
          />
        </label>
        <label className="filter-select">
          <Filter size={15} />
          <select
            value={topic}
            onChange={event => setTopic(event.target.value)}
          >
            {topics.map(item => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <span className="result-count">
          {loading
            ? "Reading the local question bank…"
            : `${rows.length} published questions`}
        </span>
      </div>
      {notice && <p className="form-note">{notice}</p>}
      {rows.length ? (
        <div className="library-table">
          <div className="table-head">
            <span>Source / question</span>
            <span>Tags</span>
            <span>Difficulty</span>
            <span>Status</span>
            <span />
          </div>
          {rows.map(row => (
            <article className="library-row" key={row.id}>
              <div>
                <p className="record-id">
                  {row.sourceName} · {row.competitionYear ?? "—"} · {row.label}
                </p>
                <h4>{row.title || row.label}</h4>
                <small>
                  Original: {row.originalName} · page {row.pageNumber} ·{" "}
                  {row.subquestions.length} parts
                </small>
              </div>
              <div>
                {[row.primaryTopic, ...row.secondaryTopics, ...row.methods]
                  .filter(Boolean)
                  .slice(0, 5)
                  .map(tag => (
                    <span className="tag" key={tag}>
                      {tag}
                    </span>
                  ))}
              </div>
              <span className="difficulty-dot">
                <i />
                {row.difficulty ? `${row.difficulty} / 5` : "Not set"}
              </span>
              <span className="status-pill">Published</span>
              <div className="library-actions">
                {isDesktop && (
                  <button
                    className="text-action"
                    disabled={variantBusy === row.id}
                    onClick={() => void generateVariant(row)}
                  >
                    <Sparkles size={14} />{" "}
                    {variantBusy === row.id ? "Generating…" : "AI variant"}
                  </button>
                )}
                <button
                  className="text-action"
                  onClick={() => setTutorQuestion(row)}
                >
                  <Sparkles size={14} /> Explain
                </button>
                <button
                  className="row-action"
                  onClick={() => openTraining(row.id)}
                >
                  Train <ChevronRight size={15} />
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="review-empty">
          <BookOpenCheck size={28} />
          <h3>No real questions published yet.</h3>
          <p>
            After confirming the question and part split in the “review
            workbench”, complete the source, topic, difficulty, method and
            scoring points to publish here.
          </p>
          <button className="secondary-button" onClick={openReview}>
            Go to the review workbench
          </button>
        </div>
      )}
      {tutorQuestion && (
        <TutorPanel
          question={tutorQuestion}
          close={() => setTutorQuestion(null)}
          notify={setNotice}
        />
      )}
    </>
  );
}
