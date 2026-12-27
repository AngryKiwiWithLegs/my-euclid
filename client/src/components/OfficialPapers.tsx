/** Official Euclid papers: pick a year, and its ten questions, diagrams and solutions go straight into the local bank. */
import { t } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { SectionTitle } from "@/components/home/shared";
import { api, isDesktop, runAction, toUserMessage } from "@/lib/api";
import { MOCK_EXAM } from "@/lib/constants";
import { useNotify } from "@/lib/toast";

const PAST_CONTESTS_URL = "https://cemc.uwaterloo.ca/resources/past-contests";
const LICENSE_URL = "https://creativecommons.org/licenses/by-nc/4.0/";

export function OfficialPapers({
  openMockExam,
  onImported,
}: {
  openMockExam: (examId: string) => void;
  onImported: () => Promise<void>;
}) {
  const notify = useNotify();
  const [papers, setPapers] = useState<MyEuclidOfficialPaper[]>([]);
  const [busyYear, setBusyYear] = useState<number | null>(null);
  useEffect(() => {
    if (!isDesktop) return;
    api()
      .officialPapers.list()
      .then(setPapers)
      .catch(error =>
        notify(toUserMessage(error, t("Failed to read the official papers")))
      );
  }, [notify]);
  if (!isDesktop) return null;

  const download = (year: number) =>
    runAction({
      setBusy: busy => setBusyYear(busy ? year : null),
      notify,
      fallbackError: t("Failed to add the official paper"),
      work: async () => {
        try {
          const paper = await api().officialPapers.download(year);
          notify(
            t(
              "{0} Euclid added: {1} questions{2}.",
              year,
              paper.questionIds.length,
              paper.hasSolutions ? t(" with official solutions") : ""
            )
          );
        } finally {
          // The questions may be in the bank even when the solutions failed to download
          setPapers(await api().officialPapers.list());
          await onImported();
        }
      },
    });
  const takeExam = (paper: MyEuclidOfficialPaper) =>
    runAction({
      setBusy: busy => setBusyYear(busy ? paper.year : null),
      notify,
      fallbackError: t("Failed to create the mock exam."),
      work: async () => {
        const exam = await api().mockExam.create({
          title: `${paper.year} Euclid Contest`,
          questionIds: paper.questionIds,
          durationSeconds: MOCK_EXAM.durationSeconds,
        });
        openMockExam(exam.id);
      },
    });
  const openLink = (url: string) => void api().app.openExternal(url);

  return (
    <section className="view-section">
      <SectionTitle title={t("Past Euclid contests")} />
      <div className="official-papers-grid">
        {papers.map(paper => {
          const imported = paper.questionIds.length > 0;
          const missingSolutions =
            imported && paper.solutionsPublished && !paper.hasSolutions;
          return (
            <article className="group official-paper" key={paper.year}>
              <div>
                <strong>{paper.year}</strong>
                <small>
                  {imported
                    ? t("In the bank")
                    : paper.solutionsPublished
                      ? t("With solutions")
                      : t("Questions only")}
                </small>
              </div>
              {imported && !missingSolutions ? (
                <button
                  className="primary-button"
                  disabled={busyYear !== null}
                  onClick={() => void takeExam(paper)}
                >
                  {t("Take the exam")}
                </button>
              ) : (
                <button
                  className="secondary-button"
                  disabled={busyYear !== null}
                  onClick={() => void download(paper.year)}
                >
                  {busyYear === paper.year
                    ? t("Adding…")
                    : missingSolutions
                      ? t("Get solutions")
                      : t("Add paper")}
                </button>
              )}
            </article>
          );
        })}
      </div>
      <p className="official-papers-source">
        {t(
          "© University of Waterloo, Centre for Education in Mathematics and Computing (CEMC), under"
        )}{" "}
        <button className="link-button" onClick={() => openLink(LICENSE_URL)}>
          CC BY-NC 4.0
        </button>
        {t(
          ". Papers are downloaded from the CEMC website only when you add them. Other years are available as PDF from"
        )}{" "}
        <button
          className="link-button"
          onClick={() => openLink(PAST_CONTESTS_URL)}
        >
          {t("the CEMC past contests page")}
        </button>
        {t("; download one and use Import documents.")}
      </p>
    </section>
  );
}
