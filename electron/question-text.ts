/** Text forms of a question: with parts for display and snapshots, and without figure markers for AI requests. */

const FIGURE_MARKER = /\[\[figure:[\w-]+\|([^\]]*)\]\]/g;

export function composeQuestionText(question: {
  promptText: string;
  subquestions: Array<{ label: string; promptText: string }>;
}): string {
  return [
    question.promptText,
    ...question.subquestions.map(part => `${part.label} ${part.promptText}`),
  ]
    .map(text => text.trim())
    .filter(Boolean)
    .join("\n\n");
}

/** Images are never uploaded, so the model is told that a diagram exists and what its caption says. */
export function describeFigures(text: string): string {
  return text.replace(FIGURE_MARKER, (_marker, alt: string) =>
    alt.trim() ? `[Diagram: ${alt.trim()}]` : "[Diagram not included]"
  );
}
