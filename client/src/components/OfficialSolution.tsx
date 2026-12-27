/** The official solution stays folded, so opening it is always the student's own choice. */
import { MathText } from "./MathText";

export function OfficialSolution({ text }: { text: string }) {
  if (!text) return null;
  return (
    <details className="official-solution">
      <summary>Official solution</summary>
      <MathText text={text} />
    </details>
  );
}
