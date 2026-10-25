import { describe, expect, it } from "vitest";
import {
  normalizeAssessment,
  normalizeTutorPlan,
  parseJson,
} from "../electron/ai-runtime.js";
import type { AuthorizedAssessment } from "../electron/ai-runtime.js";

const preview = (): AuthorizedAssessment => ({
  authorizationToken: "token",
  expiresAt: "2026-01-01T10:00:00.000Z",
  providerId: "p1",
  providerLabel: "Test service",
  model: "test-model",
  sessionTitle: "Session",
  referenceKey: "ref",
  answerFormat: "keyboard",
  questionText: "Problem statement",
  answerText: "Answer",
  scoreMaximum: 10,
  attachments: [],
  disclosure: [],
  responseId: "r1",
  sessionId: "s1",
});

const validPayload = JSON.stringify({
  score_awarded: 7,
  score_maximum: 10,
  summary: "Summary",
  overall_feedback: "Overall feedback",
  evidence: [
    {
      criterion: "Construct an invariant",
      maximum_points: 6,
      awarded_points: 4,
      rationale: "Rationale",
      response_quote: "Excerpt",
    },
    {
      criterion: "Complete the induction",
      maximum_points: 4,
      awarded_points: 3,
      rationale: "Rationale 2",
      response_quote: "",
    },
  ],
  mistakes: [
    {
      category: "conceptual",
      severity: "moderate",
      module: "Sequences",
      note: "Note",
    },
  ],
  modules: [
    { module: "Recurrences", maximum_points: 10, awarded_points: 7, note: "" },
  ],
});

describe("parseJson", () => {
  it("parses bare JSON and ```json fences", () => {
    expect(parseJson(validPayload)).toHaveProperty("score_awarded", 7);
    expect(parseJson("```json\n" + validPayload + "\n```")).toHaveProperty(
      "score_awarded",
      7
    );
  });

  it("extracts the content between the first and last braces from mixed text", () => {
    expect(parseJson(`Explanatory text {"a":1} trailing`)).toEqual({ a: 1 });
  });

  it("throws when there's no JSON content", () => {
    expect(() => parseJson("No structured content")).toThrow();
  });
});

describe("normalizeAssessment", () => {
  it("accepts canonical output with a consistent total score, and forces saving as an AI draft", () => {
    const result = normalizeAssessment(validPayload, preview());
    expect(result).toMatchObject({
      sessionId: "s1",
      responseId: "r1",
      status: "draft",
      scoreAwarded: 7,
      scoreMaximum: 10,
    });
    expect(result.evidence).toHaveLength(2);
    expect(result.evidence[0]).toMatchObject({
      criterion: "Construct an invariant",
      ordinal: 1,
    });
    expect(result.mistakes[0]).toMatchObject({
      category: "conceptual",
      severity: "moderate",
      ordinal: 1,
    });
  });

  it("rejects when the scoring criteria don't add up to the total score", () => {
    const payload = JSON.parse(validPayload);
    payload.score_awarded = 8;
    expect(() =>
      normalizeAssessment(JSON.stringify(payload), preview())
    ).toThrow("scoring criteria don't add up to the total score");
  });

  it("rejects when the total score is out of range or doesn't match full marks", () => {
    const payload = JSON.parse(validPayload);
    payload.score_awarded = -1;
    expect(() =>
      normalizeAssessment(JSON.stringify(payload), preview())
    ).toThrow();
    const overMax = JSON.parse(validPayload);
    overMax.score_maximum = 8;
    expect(() =>
      normalizeAssessment(JSON.stringify(overMax), preview())
    ).toThrow();
  });

  it("rejects unknown error cause categories", () => {
    const payload = JSON.parse(validPayload);
    payload.mistakes[0].category = "surprise";
    expect(() =>
      normalizeAssessment(JSON.stringify(payload), preview())
    ).toThrow("AI error cause categories format is invalid");
  });

  it("rejects when there are no scoring criteria", () => {
    const payload = JSON.parse(validPayload);
    payload.evidence = [];
    expect(() =>
      normalizeAssessment(JSON.stringify(payload), preview())
    ).toThrow("needs at least one entry in its scoring criteria");
  });
});

describe("normalizeTutorPlan", () => {
  const plan = (methods: number, extra: Record<string, unknown> = {}) =>
    JSON.stringify({
      prerequisite_knowledge: ["Recurrences", "Induction"],
      entry_point: "Entry point",
      thought_source: "Source of the idea",
      methods: Array.from({ length: methods }, (_, index) => ({
        name: `Method ${index}`,
        outline: "Outline",
        key_idea: "Key",
        pitfalls: "Pitfalls",
      })),
      similar_type: "Similar problems",
      variants: ["Variant one", "Variant two"],
      socratic_question: "Follow-up",
      ...extra,
    });

  it("accepts a complete three-method plan", () => {
    const result = normalizeTutorPlan(plan(3));
    expect(result.methods).toHaveLength(3);
    expect(result.prerequisiteKnowledge).toEqual(["Recurrences", "Induction"]);
    expect(result.variants).toHaveLength(2);
  });

  it("rejects fewer than three methods", () => {
    expect(() => normalizeTutorPlan(plan(2))).toThrow(
      "at least three complete methods"
    );
  });

  it("rejects a missing entry point or Socratic follow-up", () => {
    expect(() => normalizeTutorPlan(plan(3, { entry_point: "" }))).toThrow(
      "entry point or Socratic follow-ups"
    );
    expect(() =>
      normalizeTutorPlan(plan(3, { socratic_question: "" }))
    ).toThrow("entry point or Socratic follow-ups");
  });
});
