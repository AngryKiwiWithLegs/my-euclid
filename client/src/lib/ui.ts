/** Interface copy mapping: decouples English statuses/enums from display copy, and centralizes date formatting. */

import { getLocale, t } from "./i18n";

export type AnswerFormat = "keyboard" | "handwritten" | "paper_attachment";

const answerFormatNames: Record<AnswerFormat, string> = {
  keyboard: "Keyboard",
  handwritten: "Handwriting",
  paper_attachment: "Paper attachment",
};

export function answerFormatName(format: AnswerFormat): string {
  return t(answerFormatNames[format] ?? format);
}

export type MockExamStatus = "draft" | "active" | "submitted" | "archived";

const mockExamStatusNames: Record<MockExamStatus, string> = {
  draft: "Not started",
  active: "In progress",
  submitted: "Handed in",
  archived: "Archived",
};

export function mockExamStatusName(status: MockExamStatus): string {
  return t(mockExamStatusNames[status] ?? status);
}

export function formatDateTime(value: string): string {
  return new Date(value).toLocaleString(getLocale());
}

export function questionToText(question: MyEuclidQuestionBankQuestion): string {
  return [
    question.promptText,
    ...question.subquestions.map(part => `${part.label} ${part.promptText}`),
  ]
    .filter(Boolean)
    .join("\n\n");
}
