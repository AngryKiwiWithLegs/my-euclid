/** Shows question text: formulas through lib/math, and [[figure:id|caption]] markers as the archived diagrams. */
import { t } from "@/lib/i18n";
import { useEffect, useMemo, useState } from "react";
import { api, isDesktop } from "@/lib/api";
import { renderMathHtml } from "@/lib/math";
import "katex/dist/katex.min.css";

const FIGURE_SEGMENTS = /\[\[figure:([\w-]+)\|([^\]]*)\]\]/g;

/** Original diagram from an official paper, read from the local archive. */
function Figure({ id, alt }: { id: string; alt: string }) {
  const [source, setSource] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    if (!isDesktop) return setMissing(true);
    let cancelled = false;
    api()
      .library.getFigure(id)
      .then(data => {
        if (cancelled) return;
        setSource(data);
        setMissing(!data);
      })
      .catch(() => !cancelled && setMissing(true));
    return () => {
      cancelled = true;
    };
  }, [id]);
  if (missing)
    return <em>[{alt || t("Diagram missing from the local archive")}]</em>;
  return source ? (
    <img className="problem-figure" src={source} alt={alt || t("Diagram")} />
  ) : null;
}

export function MathText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  // split() with two capture groups yields text, figure ID, caption, text, …
  const segments = useMemo(
    () =>
      text
        .split(FIGURE_SEGMENTS)
        .map((segment, index) =>
          index % 3 === 0 ? renderMathHtml(segment.trim()) : segment
        ),
    [text]
  );
  return (
    <span className={`math-text ${className ?? ""}`}>
      {segments.map((segment, index) =>
        index % 3 === 0 ? (
          <span key={index} dangerouslySetInnerHTML={{ __html: segment }} />
        ) : index % 3 === 1 ? (
          <Figure key={index} id={segment} alt={segments[index + 1] ?? ""} />
        ) : null
      )}
    </span>
  );
}
