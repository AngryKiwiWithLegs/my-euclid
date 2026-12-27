/** Official Euclid papers: pick a year, and its ten questions, diagrams and solutions go straight into the local bank. */
import { Download, TimerReset } from "lucide-react";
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
        notify(toUserMessage(error, "Failed to read the official papers"))
      );
  }, [notify]);
  if (!isDesktop) return null;

  const download = (year: number) =>
    runAction({
      setBusy: busy => setBusyYear(busy ? year : null),
      notify,
      fallbackError: "Failed to add the official paper",
      work: async () => {
        try {
          const paper = await api().officialPapers.download(year);
          notify(
            `${year} Euclid added: ${paper.questionIds.length} questions${paper.hasSolutions ? " with official solutions" : ""}.`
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
      fallbackError: "Failed to create the mock exam.",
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
    <section className="official-papers">
      <SectionTitle eyebrow="OFFICIAL PAPERS" title="Past Euclid contests" />
      <div className="official-papers-grid">
        {papers.map(paper => {
          const imported = paper.questionIds.length > 0;
          const missingSolutions =
            imported && paper.solutionsPublished && !paper.hasSolutions;
          return (
            <article className="official-paper" key={paper.year}>
              <div>
                <strong>{paper.year}</strong>
                <small>
                  {imported
                    ? `${paper.questionIds.length} questions in the bank`
                    : paper.solutionsPublished
                      ? "10 questions and solutions"
                      : "10 questions, no web solutions"}
                </small>
              </div>
              {imported && !missingSolutions ? (
                <button
                  className="primary-button"
                  disabled={busyYear !== null}
                  onClick={() => void takeExam(paper)}
                >
                  <TimerReset size={15} /> Take the exam
                </button>
              ) : (
                <button
                  className="secondary-button"
                  disabled={busyYear !== null}
                  onClick={() => void download(paper.year)}
                >
                  <Download size={15} />{" "}
                  {busyYear === paper.year
                    ? "Adding…"
                    : missingSolutions
                      ? "Get solutions"
                      : "Add paper"}
                </button>
              )}
            </article>
          );
        })}
      </div>
      <p className="official-papers-source">
        © University of Waterloo, Centre for Education in Mathematics and
        Computing (CEMC), under{" "}
        <button onClick={() => openLink(LICENSE_URL)}>CC BY-NC 4.0</button>.
        Papers are downloaded from the CEMC website only when you add them.
        Other years are available as PDF from{" "}
        <button onClick={() => openLink(PAST_CONTESTS_URL)}>
          the CEMC past contests page
        </button>
        ; download one and use Import documents.
      </p>
    </section>
  );
}
