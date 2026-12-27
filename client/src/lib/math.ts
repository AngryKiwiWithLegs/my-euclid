/**
 * Math text rendering: renders LaTeX fragments in problem statements ($...$, $$...$$, \(...\), \[...\])
 * as formulas with KaTeX; with no formulas or on render failure, returns the plain text as is, losing nothing.
 * A dollar amount is written \$ so that it isn't read as a formula delimiter.
 */
import katex from "katex";

const MATH_SEGMENTS =
  /(\$\$[\s\S]+?\$\$|(?<!\\)\$[^$\n]+?(?<!\\)\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\))/g;

/** Display formulas bring their own spacing, so line breaks next to them would only add empty lines. */
const DISPLAY_SURROUNDINGS = /\s*(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\])\s*/g;

function renderSegment(segment: string): string {
  // Official papers sometimes put display-only environments in inline delimiters
  const isBlock =
    segment.startsWith("$$") ||
    segment.startsWith("\\[") ||
    /\\begin\{(align|gather|equation)/.test(segment);
  // The delimiter of $...$ is one character; the other three are two
  const delimiter =
    segment.startsWith("$") && !segment.startsWith("$$") ? 1 : 2;
  const source = segment.slice(delimiter, -delimiter).trim();
  try {
    return katex.renderToString(source, {
      displayMode: isBlock,
      throwOnError: false,
      output: "html",
      macros: { "\\mbox": "\\text" },
    });
  } catch {
    return segment;
  }
}

export function renderMathHtml(text: string): string {
  return text
    .replace(DISPLAY_SURROUNDINGS, "$1")
    .split(MATH_SEGMENTS)
    .map((segment, index) =>
      index % 2 === 1
        ? renderSegment(segment)
        : segment
            .replace(/\\\$/g, "$")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
    )
    .join("");
}
