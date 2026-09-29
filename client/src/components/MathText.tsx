/**
 * Math text rendering: renders LaTeX fragments in problem statements ($...$, $$...$$, \(...\), \[...\])
 * as formulas with KaTeX; with no formulas or on render failure, returns the plain text as is, losing nothing.
 */
import katex from "katex";
import { useMemo } from "react";
import "katex/dist/katex.min.css";

const MATH_SEGMENTS =
  /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\))/g;

function renderSegment(segment: string, key: number): string {
  const isBlock = segment.startsWith("$$") || segment.startsWith("\\[");
  const source = segment.slice(2, segment.length - (isBlock ? 2 : 1)).trim();
  try {
    return katex.renderToString(source, {
      displayMode: isBlock,
      throwOnError: false,
      output: "html",
    });
  } catch {
    return segment;
  }
}

function renderMathHtml(text: string): string {
  return text
    .split(MATH_SEGMENTS)
    .map((segment, index) =>
      index % 2 === 1
        ? renderSegment(segment, index)
        : segment
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
    )
    .join("");
}

export function MathText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const html = useMemo(() => renderMathHtml(text), [text]);
  return (
    <span className={className} dangerouslySetInnerHTML={{ __html: html }} />
  );
}
