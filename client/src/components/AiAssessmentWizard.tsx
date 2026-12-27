/**
 * Euclid Archive: real AI grading must first show the text being sent this time and get one-time confirmation.
 * AI output only produces an auditable local draft and is never counted in reports automatically.
 */
import { getLocale, t, translateMessage } from "@/lib/i18n";
import { LockKeyhole, Send, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { api, isDesktop, toUserMessage } from "@/lib/api";
import { answerFormatName, questionToText } from "@/lib/ui";
import "./AiAssessmentWizard.css";
import { useNotify } from "@/lib/toast";

export function AiAssessmentWizard({
  sessions,
  onCreated,
}: {
  sessions: MyEuclidPracticeSession[];
  onCreated: () => Promise<void>;
}) {
  const notify = useNotify();
  const [sessionId, setSessionId] = useState("");
  const [responseId, setResponseId] = useState("");
  const [scoreMaximum, setScoreMaximum] = useState(10);
  const [questionText, setQuestionText] = useState("");
  const [preview, setPreview] = useState<MyEuclidAiAssessmentPreview | null>(
    null
  );
  const [busy, setBusy] = useState(false);
  const session = sessions.find(item => item.id === sessionId);
  const responses = session?.responses ?? [];
  // Bank questions are filled in with their official solution; the text stays editable and is shown again before sending
  useEffect(() => {
    if (!sessionId || !isDesktop) return;
    let cancelled = false;
    api()
      .library.getSessionQuestion(sessionId)
      .then(question => {
        if (cancelled || !question) return;
        setQuestionText(
          [
            questionToText(question),
            question.referenceSolution &&
              `Official solution:\n${question.referenceSolution}`,
          ]
            .filter(Boolean)
            .join("\n\n")
        );
        if (question.maximumPoints) setScoreMaximum(question.maximumPoints);
      })
      .catch(() => {
        /* The problem statement can still be pasted by hand */
      });
    return () => {
      cancelled = true;
    };
  }, [sessionId]);
  const prepare = async () => {
    if (!isDesktop) return;
    try {
      if (!sessionId || !responseId)
        throw new Error(
          t("Choose a local training session and answer sheet version first.")
        );
      if (!questionText.trim())
        throw new Error(
          t(
            "Paste this question's problem statement, then review what will be sent."
          )
        );
      setBusy(true);
      setPreview(
        await api().ai.prepareAssessment({
          sessionId,
          responseId,
          questionText,
          scoreMaximum,
        })
      );
    } catch (error) {
      notify(
        toUserMessage(
          error,
          t("Unable to build the AI grading authorization preview.")
        )
      );
    } finally {
      setBusy(false);
    }
  };
  const run = async () => {
    if (!isDesktop || !preview) return;
    try {
      setBusy(true);
      const result = await api().ai.runAssessment(preview.authorizationToken);
      setPreview(null);
      await onCreated();
      notify(
        t(
          "AI scoring draft saved: {0} · {1}. Review it before confirming it into the report.",
          result.providerLabel,
          result.model
        )
      );
    } catch (error) {
      notify(
        toUserMessage(
          error,
          t("AI grading didn't finish; no scoring draft was saved.")
        )
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="ai-assessment-wizard">
      <div className="assessment-section-head">
        <div>
          <h3>{t("Generate an AI scoring draft")}</h3>
        </div>
        <span className="status-pill">{t("Confirm each time")}</span>
      </div>
      <p className="assessment-note">
        {t(
          "Saving an answer never automatically calls AI. First check the problem statement, answer text and service being sent this time, then confirm explicitly. The output only creates a draft awaiting review."
        )}
      </p>
      {!preview ? (
        <>
          <div className="assessment-source-select">
            <label>
              {t("Training session")}
              <select
                value={sessionId}
                onChange={event => {
                  const next = sessions.find(
                    item => item.id === event.target.value
                  );
                  setSessionId(event.target.value);
                  setResponseId(next?.responses[0]?.id ?? "");
                }}
              >
                <option value="">{t("Choose a local training session")}</option>
                {sessions.map(item => (
                  <option value={item.id} key={item.id}>
                    {t(
                      "{0} · {1} answer versions",
                      translateMessage(item.title),
                      item.responses.length
                    )}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Answer sheet version")}
              <select
                value={responseId}
                onChange={event => setResponseId(event.target.value)}
              >
                <option value="">{t("Choose an answer sheet version")}</option>
                {responses.map(item => (
                  <option value={item.id} key={item.id}>
                    {t(
                      "V{0} · {1}",
                      item.version,
                      item.answerFormat === "keyboard"
                        ? t("Keyboard")
                        : item.answerFormat === "handwritten"
                          ? t("Handwriting")
                          : t("Paper attachment")
                    )}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="assessment-text-field">
            <span>
              {t(
                "Problem statement for this question (only this text is sent)"
              )}
            </span>
            <textarea
              value={questionText}
              onChange={event => setQuestionText(event.target.value)}
              placeholder={t(
                "Paste the question and parts to be scored. Don't paste personal information unrelated to this question."
              )}
            />
          </label>
          <label className="ai-score-maximum">
            {t("Full marks")}
            <input
              type="number"
              min="1"
              max="1000"
              value={scoreMaximum}
              onChange={event => setScoreMaximum(Number(event.target.value))}
            />
          </label>
          <button
            className="secondary-button ai-preview-button"
            disabled={busy}
            onClick={() => void prepare()}
          >
            <LockKeyhole size={15} />{" "}
            {busy
              ? t("Generating send preview…")
              : t("Review what will be sent")}
          </button>
        </>
      ) : (
        <div className="ai-authorization-preview">
          <div className="authorization-head">
            <ShieldCheck size={18} />
            <div>
              <strong>{t("Please confirm what will be sent")}</strong>
              <p>
                {t(
                  "The authorization expires at {0}; after confirming, one scoring request is sent to the listed service.",
                  new Date(preview.expiresAt).toLocaleTimeString(getLocale())
                )}
              </p>
            </div>
          </div>
          <dl>
            <div>
              <dt>{t("Service")}</dt>
              <dd>{preview.providerLabel}</dd>
            </div>
            <div>
              <dt>{t("Model")}</dt>
              <dd>{preview.model}</dd>
            </div>
            <div>
              <dt>{t("Answer sheet")}</dt>
              <dd>
                {t(
                  "{0} · {1} · Full marks {2}",
                  translateMessage(preview.sessionTitle),
                  answerFormatName(preview.answerFormat),
                  preview.scoreMaximum
                )}
              </dd>
            </div>
            <div>
              <dt>{t("Attachments")}</dt>
              <dd>
                {preview.attachments.length
                  ? t(
                      "{0} attachments stay on this Mac only and aren't uploaded",
                      preview.attachments.length
                    )
                  : t("No attachments")}
              </dd>
            </div>
          </dl>
          <div className="authorization-content">
            <strong>{t("Problem statement text")}</strong>
            <pre>{preview.questionText}</pre>
            <strong>{t("Answer text")}</strong>
            <pre>
              {preview.answerText ||
                t(
                  "(This answer version has no sendable text; attachments won't be read or uploaded.)"
                )}
            </pre>
          </div>
          <ul>
            {preview.disclosure.map(item => (
              <li key={item}>{translateMessage(item)}</li>
            ))}
          </ul>
          <div className="authorization-actions">
            <button
              className="secondary-button"
              disabled={busy}
              onClick={() => setPreview(null)}
            >
              {t("Cancel this authorization")}
            </button>
            <button
              className="primary-button"
              disabled={busy}
              onClick={() => void run()}
            >
              <Send size={15} />{" "}
              {busy
                ? t("Requesting and validating…")
                : t("Confirm sending and generate scoring draft")}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
