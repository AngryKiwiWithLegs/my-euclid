import { describe, expect, it } from "vitest";
import {
  asOptionalNumber,
  fallbackSelection,
  normalizeAiQuestion,
  parseAiJson,
} from "../electron/ai-authoring.js";
import type { QuestionBankQuestion } from "../electron/types.js";

const question = (
  id: string,
  primaryTopic: string,
  difficulty: number
): QuestionBankQuestion => ({
  id,
  sourceQuestionDraftId: `draft-${id}`,
  sourceDocumentId: "doc",
  pageId: "page",
  originalName: "original.pdf",
  pageNumber: 1,
  label: id,
  title: `Question ${id}`,
  promptText: "Problem statement",
  status: "published",
  sourceName: "Euclid",
  primaryTopic,
  secondaryTopics: [],
  difficulty,
  questionType: "Full solution",
  methods: [],
  proofRequired: false,
  scoringNotes: "",
  priority: 0,
  tags: [],
  subquestions: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
});

describe("parseAiJson", () => {
  it("parses bare JSON, fenced JSON and JSON mixed with text", () => {
    expect(parseAiJson('{"questions":[]}')).toEqual({ questions: [] });
    expect(parseAiJson('```\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(() => parseAiJson("oops")).toThrow();
  });
});

describe("asOptionalNumber", () => {
  it("accepts numbers and numeric strings within range; out-of-range or non-numeric returns undefined", () => {
    expect(asOptionalNumber(3, 1, 5)).toBe(3);
    expect(asOptionalNumber("4.5", 1, 5)).toBe(4.5);
    expect(asOptionalNumber(6, 1, 5)).toBeUndefined();
    expect(asOptionalNumber("abc", 1, 5)).toBeUndefined();
    expect(asOptionalNumber(undefined, 1, 5)).toBeUndefined();
  });
});

describe("normalizeAiQuestion", () => {
  it("accepts several common field namings and fills in defaults", () => {
    const result = normalizeAiQuestion(
      {
        question_number_label: "3",
        name: "Geometric construction",
        text: "Prove that...",
        sub_questions: [{ label: "(a)", text: "Part a." }, { text: "Part b." }],
        metadata: { topic: "Geometry", difficulty: 4, maximum_points: 10 },
      },
      { pageId: "page-1", labelPrefix: "", sourceName: "Euclid 2025" },
      0
    );
    expect(result).not.toBeNull();
    const { draft, meta } = result!;
    expect(draft).toMatchObject({
      label: "3",
      title: "Geometric construction",
      promptText: "Prove that...",
      pageId: "page-1",
      ordinal: 1,
    });
    expect(draft.subquestions.map(sub => sub.label)).toEqual(["(a)", "(b)"]);
    expect(meta).toMatchObject({
      sourceName: "Euclid 2025",
      primaryTopic: "Geometry",
      difficulty: 4,
      maximumPoints: 10,
      questionType: "Full solution",
    });
    expect(meta.subquestions[0].sourceSubquestionDraftId).toBe(
      draft.subquestions[0].id
    );
  });

  it("returns null for an empty problem statement; tags and topic fall back to the fallback", () => {
    expect(
      normalizeAiQuestion(
        { text: "   " },
        { pageId: "p", labelPrefix: "v", sourceName: "S" },
        0
      )
    ).toBeNull();
    const fallback = normalizeAiQuestion(
      { prompt_text: "Problem statement" },
      { pageId: "p", labelPrefix: "v", sourceName: "S" },
      2
    );
    expect(fallback!.draft.label).toBe("v3");
    expect(fallback!.draft.title).toBe("Question 3");
    expect(fallback!.meta.primaryTopic).toBe("Uncategorized");
    expect(fallback!.meta.tags).toEqual([
      {
        category: "Source",
        value: "AI automatic review",
        source: "ai_suggestion",
      },
    ]);
  });
});

describe("fallbackSelection", () => {
  it("picks exactly 10 by rotating across topics, without duplicates", () => {
    const bank = [
      question("a1", "Algebra", 1),
      question("a2", "Algebra", 2),
      question("a3", "Algebra", 3),
      question("a4", "Algebra", 4),
      question("g1", "Geometry", 1),
      question("g2", "Geometry", 2),
      question("g3", "Geometry", 3),
      question("c1", "Counting", 1),
      question("c2", "Counting", 2),
      question("n1", "Number theory", 5),
    ];
    const picked = fallbackSelection(bank);
    expect(picked).toHaveLength(10);
    expect(new Set(picked).size).toBe(10);
    expect(picked).toContain("n1");
  });

  it("returns all available questions when the bank has fewer than 10", () => {
    const bank = [question("x1", "Algebra", 1), question("x2", "Geometry", 2)];
    expect(fallbackSelection(bank)).toHaveLength(2);
  });
});
