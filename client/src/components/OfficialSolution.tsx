/** The official solution stays folded, so opening it is always the student's own choice. */
import { t } from "@/lib/i18n";
import { MathText } from "./MathText";

export function OfficialSolution({ text }: { text: string }) {
  if (!text) return null;
  return (
    <details className="official-solution">
      <summary>{t("Official solution")}</summary>
      <MathText text={text} />
    </details>
  );
}
