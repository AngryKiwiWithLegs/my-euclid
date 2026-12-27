/**
 * Euclid Archive: the app home page.
 * Home only handles view routing and global refresh; notifications go through the lib/toast global store.
 */
import { t } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { BackupModal } from "@/components/home/BackupModal";
import { Dashboard } from "@/components/home/Dashboard";
import { ImportModal } from "@/components/home/ImportModal";
import { LibraryView } from "@/components/home/LibraryView";
import { GeneralSettings } from "@/components/GeneralSettings";
import { LocalProfileModal } from "@/components/home/LocalProfileModal";
import { ReviewWorkbench } from "@/components/home/ReviewWorkbench";
import { SideNav } from "@/components/home/SideNav";
import { TrainingHub } from "@/components/home/TrainingHub";
import {
  EvidenceWorkspace,
  ReportsWorkspace,
} from "@/components/AssessmentWorkspace";
import { AiProvidersWorkspace } from "@/components/AiProvidersWorkspace";
import { api, isDesktop, toUserMessage } from "@/lib/api";
import {
  DEMO_QUESTION_ID,
  MOCK_EXAM_VIEW,
  STORAGE_KEYS,
  readLocalFlag,
} from "@/lib/constants";
import { useNotify } from "@/lib/toast";
import { isView, type ImportKind, type View } from "@/lib/views";

export default function Home() {
  const [active, setActive] = useState<View>(() => {
    const view = new URLSearchParams(window.location.search).get("view");
    return isView(view) ? view : "dashboard";
  });
  const [importKind, setImportKind] = useState<ImportKind>(null);
  const [trainingId, setTrainingId] = useState(DEMO_QUESTION_ID);
  const [backupOpen, setBackupOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [localUserName, setLocalUserName] = useState(() => {
    try {
      return (
        window.localStorage.getItem(STORAGE_KEYS.localUserName)?.trim() ?? ""
      );
    } catch {
      return "";
    }
  });
  const [importJobs, setImportJobs] = useState<MyEuclidImportJob[]>([]);
  const [reviewDocuments, setReviewDocuments] = useState<
    MyEuclidReviewDocumentSummary[]
  >([]);
  const [autoReviewBusy, setAutoReviewBusy] = useState(false);
  const [assessmentSessions, setAssessmentSessions] = useState<
    MyEuclidPracticeSession[]
  >([]);
  const [assessmentRecords, setAssessmentRecords] = useState<
    MyEuclidAssessmentRecord[]
  >([]);
  const [assessmentDashboard, setAssessmentDashboard] =
    useState<MyEuclidAssessmentDashboard | null>(null);

  const notify = useNotify();
  const refreshImportJobs = async () => {
    if (!isDesktop) return;
    try {
      setImportJobs(await api().archive.listImportJobs());
    } catch (error) {
      notify(toUserMessage(error, t("Failed to read import records")));
    }
  };
  const refreshReviewDocuments = async () => {
    if (!isDesktop) return;
    try {
      setReviewDocuments(await api().review.listDocuments());
    } catch (error) {
      notify(
        toUserMessage(error, t("Failed to read documents awaiting review"))
      );
    }
  };
  const refreshAssessments = async () => {
    if (!isDesktop) return;
    try {
      const [sessions, records, dashboard] = await Promise.all([
        api().assessment.listSessions(),
        api().assessment.listRecords(),
        api().assessment.getDashboard(),
      ]);
      // A mock exam creates a session for every question; blank ones have nothing to score
      setAssessmentSessions(
        sessions.filter(session => session.responses.length > 0)
      );
      setAssessmentRecords(records);
      setAssessmentDashboard(dashboard);
    } catch (error) {
      notify(toUserMessage(error, t("Failed to read score records")));
    }
  };
  useEffect(() => {
    void refreshImportJobs();
    void refreshReviewDocuments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Answers are saved inside the training view, so the scoring views read them again when opened
  useEffect(() => {
    void refreshAssessments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  useEffect(() => {
    if (!isDesktop) return;
    return api().app.onMenuCommand(command => {
      if (command === "import-source") setImportKind("source");
      else if (command === "import-paper") setImportKind("paper");
      else if (command === "backup") setBackupOpen(true);
      else if (isView(command)) setActive(command);
    });
  }, []);

  const runAutoReviewSilently = async () => {
    if (
      !isDesktop ||
      autoReviewBusy ||
      !readLocalFlag(STORAGE_KEYS.autoReview, false)
    )
      return;
    try {
      setAutoReviewBusy(true);
      notify(
        t(
          "AI automatic review started: proofreading OCR, splitting and publishing questions, with nothing else needed…"
        ),
        15000
      );
      const summary = await api().ai.autoReviewAll();
      const detail = summary.documents
        .map(item =>
          t(
            "“{0}”: published {1} questions{2}",
            item.originalName,
            item.questionsPublished,
            item.warnings?.length
              ? t(" (warnings: {0})", item.warnings.join("; "))
              : ""
          )
        )
        .join("; ");
      notify(
        t(
          "AI automatic review done: {0}{1}",
          detail || t("no new questions"),
          summary.failures.length
            ? t("; failed → {0}", summary.failures.join("; "))
            : ""
        ),
        20000
      );
      await Promise.all([refreshImportJobs(), refreshReviewDocuments()]);
    } catch (error) {
      notify(toUserMessage(error, t("AI automatic review failed")));
    } finally {
      setAutoReviewBusy(false);
    }
  };
  const desktopImport = async (kind: MyEuclidImportKind) => {
    const result = await api().archive.selectAndImport(kind);
    if (!result.cancelled) {
      await refreshImportJobs();
      await refreshReviewDocuments();
      void runAutoReviewSilently();
    }
    return result.jobs.length;
  };
  const openTraining = (id: string = DEMO_QUESTION_ID) => {
    setTrainingId(id);
    setActive("training");
  };

  const openSettings = () =>
    isDesktop ? void api().app.openSettings() : setActive("ai");

  const renderView = () => {
    switch (active) {
      case "library":
        return (
          <LibraryView
            openImport={setImportKind}
            openTraining={openTraining}
            importJobs={importJobs}
            openReview={() => setActive("review")}
          />
        );
      case "review":
        return (
          <ReviewWorkbench
            documents={reviewDocuments}
            refreshDocuments={refreshReviewDocuments}
          />
        );
      case "training":
        return (
          <TrainingHub
            initialId={trainingId}
            backToLibrary={() => setActive("library")}
            onSubmit={() =>
              notify(
                t(
                  "Answer submitted; you can keep reviewing it later in Error evidence and Reports"
                )
              )
            }
          />
        );
      case "evidence":
        return (
          <EvidenceWorkspace
            sessions={assessmentSessions}
            records={assessmentRecords}
            refresh={refreshAssessments}
            openAiSettings={openSettings}
          />
        );
      case "reports":
        return <ReportsWorkspace dashboard={assessmentDashboard} />;
      case "ai":
        return (
          <>
            <GeneralSettings />
            <AiProvidersWorkspace />
          </>
        );
      default:
        return (
          <Dashboard
            openImport={setImportKind}
            openTraining={openTraining}
            importedCount={importJobs.length}
            dashboard={assessmentDashboard}
            answeredCount={
              assessmentSessions.filter(
                session =>
                  session.status === "submitted" ||
                  session.responses.some(
                    response => response.status === "submitted"
                  )
              ).length
            }
            openMockExam={examId => openTraining(`${MOCK_EXAM_VIEW}:${examId}`)}
            onImported={async () => {
              await Promise.all([
                refreshImportJobs(),
                refreshReviewDocuments(),
              ]);
            }}
          />
        );
    }
  };

  return (
    <div className="archive-app">
      <SideNav
        active={active}
        userName={localUserName || t("Me")}
        onOpenSettings={openSettings}
        reviewCount={
          reviewDocuments.filter(item => item.reviewStatus === "needs_review")
            .length
        }
        onChange={setActive}
        onEditProfile={() => setProfileOpen(true)}
      />
      <main className="workbench" key={active}>
        {renderView()}
      </main>
      {importKind && (
        <ImportModal
          kind={importKind}
          onClose={() => setImportKind(null)}
          openTraining={() => openTraining()}
          desktopImport={desktopImport}
        />
      )}
      {backupOpen && <BackupModal onClose={() => setBackupOpen(false)} />}
      {profileOpen && (
        <LocalProfileModal
          currentName={localUserName}
          onClose={() => setProfileOpen(false)}
          onSaved={setLocalUserName}
        />
      )}
    </div>
  );
}
