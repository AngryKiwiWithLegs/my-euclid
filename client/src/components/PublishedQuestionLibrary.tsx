/** Euclid Archive: the official question bank shows traceable questions, and offers a per-use authorized interactive explanation entry point in the desktop app. */
import { t, translateMessage } from "@/lib/i18n";
import { ChevronRight, LibraryBig, Search, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api, isDesktop, toUserMessage } from "@/lib/api";
import { Toolbar } from "./Toolbar";
import { TutorPanel } from "./TutorPanel";

export function PublishedQuestionLibrary({
  openTraining,
  openReview,
  toolbarActions,
  children,
}: {
  openTraining: (id: string) => void;
  openReview: () => void;
  toolbarActions: React.ReactNode;
  children: React.ReactNode;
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
        toUserMessage(error, t("Failed to read the local question bank."))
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
        t(
          "Generating an AI variant question for “{0}”…",
          row.title || row.label
        )
      );
      const created = await api().ai.generateVariants({
        questionId: row.id,
        count: 1,
      });
      setNotice(
        created.length
          ? t(
              "AI variant question “{0}” generated and published to the question bank.",
              created[0].title || created[0].label
            )
          : t("AI didn't return a variant question.")
      );
      await refresh();
    } catch (error) {
      setNotice(toUserMessage(error, t("AI variant generation failed")));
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
      <Toolbar
        title={t("Question bank")}
        subtitle={
          loading ? t("Reading…") : t("{0} published questions", rows.length)
        }
      >
        <label className="search-box">
          <Search size={14} />
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder={t("Search")}
            aria-label={t("Search question number, source, topic or method")}
          />
        </label>
        <label className="filter-select">
          <select
            value={topic}
            onChange={event => setTopic(event.target.value)}
            aria-label={t("Topic")}
          >
            {topics.map(item => (
              <option key={item} value={item}>
                {t(item)}
              </option>
            ))}
          </select>
        </label>
        {toolbarActions}
      </Toolbar>
      <div className="view-shell">
        {notice && <p className="form-note">{notice}</p>}
        {rows.length ? (
          <div className="group">
            <div className="table-head">
              <span>{t("Question")}</span>
              <span>{t("Tags")}</span>
              <span>{t("Difficulty")}</span>
              <span />
            </div>
            {rows.map(row => (
              <article className="library-row" key={row.id}>
                <div>
                  <h4>{translateMessage(row.title || row.label)}</h4>
                  <small>
                    {t(
                      "{0} · {1} · {2} · {3} parts",
                      row.sourceName,
                      row.competitionYear ?? "—",
                      row.label,
                      row.subquestions.length
                    )}
                  </small>
                </div>
                <div>
                  {[row.primaryTopic, ...row.secondaryTopics, ...row.methods]
                    .filter(Boolean)
                    .slice(0, 5)
                    .map(tag => (
                      <span className="tag" key={tag}>
                        {t(tag)}
                      </span>
                    ))}
                </div>
                <span className="difficulty-dot">
                  {row.difficulty ? `${row.difficulty} / 5` : t("Not set")}
                </span>
                <div className="library-actions">
                  <button
                    className="row-action"
                    disabled={variantBusy === row.id}
                    onClick={() => void generateVariant(row)}
                  >
                    <Sparkles size={13} />{" "}
                    {variantBusy === row.id ? t("Generating…") : t("Variant")}
                  </button>
                  <button
                    className="row-action"
                    onClick={() => setTutorQuestion(row)}
                  >
                    <Sparkles size={13} /> {t("Explain")}
                  </button>
                  <button
                    className="row-action"
                    onClick={() => openTraining(row.id)}
                  >
                    {t("Train")} <ChevronRight size={14} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          !loading && (
            <div className="review-empty">
              <LibraryBig size={28} />
              <h3>
                {query || topic !== "All modules"
                  ? t("No matching questions")
                  : t("No questions yet")}
              </h3>
              <p>
                {t(
                  "Add an official paper on the Workbench, or import a document and publish its questions in the Review workbench."
                )}
              </p>
              <button className="secondary-button" onClick={openReview}>
                {t("Open the review workbench")}
              </button>
            </div>
          )
        )}
        {children}
        {tutorQuestion && (
          <TutorPanel
            question={tutorQuestion}
            close={() => setTutorQuestion(null)}
          />
        )}
      </div>
    </>
  );
}
