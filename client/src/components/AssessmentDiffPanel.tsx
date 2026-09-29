/** Euclid Archive: differences are only for human review and never automatically confirm or overwrite score records. */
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
        <p className="eyebrow">AI / HUMAN REVIEW</p>
        <h4>No scores to compare yet</h4>
        <p>
          Keep both an AI draft and a manual score for the same answer sheet.
          The system only shows the differences and never merges or confirms
          drafts automatically.
        </p>
      </section>
    );
  const scoreDelta = current.scoreAwarded - counterpart.scoreAwarded;
  return (
    <section className="assessment-diff">
      <p className="eyebrow">AI / HUMAN REVIEW</p>
      <h4>
        {current.origin === "ai" ? "AI draft" : "Manual score"} vs.
        {counterpart.origin === "ai" ? "AI draft" : "manual score"}: differences
      </h4>
      <div>
        <strong>
          {current.scoreAwarded} / {current.scoreMaximum}
        </strong>
        <span>
          {scoreDelta === 0
            ? "Total scores match"
            : `${scoreDelta > 0 ? "+" : ""}${scoreDelta} points from the comparison`}
        </span>
        <em>
          {current.status === "confirmed"
            ? "The current record is confirmed and can enter the report"
            : "The current record is a draft and doesn't enter the report"}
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
              <span>{item.criterion || `Criterion ${index + 1}`}</span>
              <b>
                {item.awardedPoints} / {item.maximumPoints}
              </b>
              <small>
                {other
                  ? `Comparison ${other.awardedPoints} / ${other.maximumPoints} · difference ${delta > 0 ? "+" : ""}${delta}`
                  : "The comparison record lacks this criterion"}
              </small>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
