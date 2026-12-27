/** Euclid Archive: differences are only for human review and never automatically confirm or overwrite score records. */
import { t } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { api, isDesktop } from "@/lib/api";
export function AssessmentDiffPanel({
  current,
  records,
}: {
  current: MyEuclidAssessmentDetail | null;
  records: MyEuclidAssessmentRecord[];
}) {
  const [counterpart, setCounterpart] =
    useState<MyEuclidAssessmentDetail | null>(null);
  useEffect(() => {
    const target = current
      ? records.find(
          item =>
            item.responseId === current.responseId &&
            item.id !== current.id &&
            item.origin !== current.origin
        )
      : undefined;
    if (!target || !isDesktop) {
      setCounterpart(null);
      return;
    }
    api()
      .assessment.getRecord(target.id)
      .then(setCounterpart)
      .catch(() => setCounterpart(null));
  }, [current?.id, records]);
  if (!current) return null;
  if (!counterpart)
    return (
      <section className="assessment-diff">
        <h4>{t("No scores to compare yet")}</h4>
        <p>
          {t(
            "Keep both an AI draft and a manual score for the same answer sheet. The system only shows the differences and never merges or confirms drafts automatically."
          )}
        </p>
      </section>
    );
  const scoreDelta = current.scoreAwarded - counterpart.scoreAwarded;
  return (
    <section className="assessment-diff">
      <h4>
        {t(
          "{0} vs. {1}: differences",
          current.origin === "ai" ? t("AI draft") : t("Manual score"),
          counterpart.origin === "ai" ? t("AI draft") : t("manual score")
        )}
      </h4>
      <div>
        <strong>
          {current.scoreAwarded} / {current.scoreMaximum}
        </strong>
        <span>
          {scoreDelta === 0
            ? t("Total scores match")
            : t(
                "{0}{1} points from the comparison",
                scoreDelta > 0 ? "+" : "",
                scoreDelta
              )}
        </span>
        <em>
          {current.status === "confirmed"
            ? t("The current record is confirmed and can enter the report")
            : t("The current record is a draft and doesn't enter the report")}
        </em>
      </div>
      <ul>
        {current.evidence.map((item, index) => {
          const other = counterpart.evidence[index];
          const delta = other
            ? item.awardedPoints - other.awardedPoints
            : item.awardedPoints;
          return (
            <li key={item.id}>
              <span>{item.criterion || t("Criterion {0}", index + 1)}</span>
              <b>
                {item.awardedPoints} / {item.maximumPoints}
              </b>
              <small>
                {other
                  ? t(
                      "Comparison {0} / {1} · difference {2}{3}",
                      other.awardedPoints,
                      other.maximumPoints,
                      delta > 0 ? "+" : "",
                      delta
                    )
                  : t("The comparison record lacks this criterion")}
              </small>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
