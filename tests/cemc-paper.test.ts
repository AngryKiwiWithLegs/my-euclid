import { describe, expect, it } from "vitest";
import { parseCemcPaper } from "../electron/cemc-paper";
import { suggestTopics } from "../electron/official-papers";
import {
  composeQuestionText,
  describeFigures,
} from "../electron/question-text";

const icon = (alt: string) =>
  `<img alt="${alt}" src="data:image/png;base64,AAAA"/>`;
// Same layout as the official pages, with made-up questions
const page = (title: string, first: string) =>
  `<html><head><title>${title}</title></head><body><ol><li>Rules</li></ol><h2>Questions</h2><ol type="1"><li>${first}</li>${"<li><p>Prove it.</p></li>".repeat(9)}</ol></body></html>`;
const parts = `<ol type="a"><li><p>${icon("Lightbulb")} A pen costs $5 and a pad $3. Is
  <span class="math inline">\\(x &lt;
  3\\)</span>?<br/>Explain.</p></li><li><p>${icon("Full solution")} See the diagram.</p><p><img alt="Triangle ABC" src="data:image/png;base64,QUJD"/></p>
  <ul><li><p>one</p></li><li><p>two</p></li></ul>
  <table><tr><th><span class="math inline">\\(x\\)</span></th><th>name</th></tr><tr><td><span class="math inline">\\(1\\)</span></td><td>a</td></tr></table></li></ol>`;

describe("parseCemcPaper", () => {
  it("splits a paper into questions, parts, formulas, figures and tables", () => {
    const paper = parseCemcPaper(page("2025 Euclid Contest", parts))!;
    expect([paper.year, paper.kind, paper.questions.length]).toEqual([
      2025,
      "contest",
      10,
    ]);
    const [a, b] = paper.questions[0]!.parts;
    expect(a).toEqual({
      label: "(a)",
      kind: "short",
      text: "A pen costs \\$5 and a pad \\$3. Is \\(x < 3\\)?\nExplain.",
    });
    expect(b!.kind).toBe("full");
    expect(b!.text).toContain("[[figure:f1|Triangle ABC]]");
    expect(b!.text).toContain("• one\n• two");
    expect(b!.text).toContain(
      "\\[\\begin{array}{c|c} x & \\text{name} \\\\ \\hline 1 & \\text{a} \\end{array}\\]"
    );
    expect(paper.figures).toEqual([
      { key: "f1", mimeType: "image/png", base64: "QUJD", alt: "Triangle ABC" },
    ]);
    expect(paper.questions[9]).toMatchObject({
      number: 10,
      intro: "Prove it.",
    });
  });

  it("recognises solutions, ignores other pages and rejects broken papers", () => {
    expect(
      parseCemcPaper(page("2025 Euclid Contest Solutions", "<p>x</p>"))!.kind
    ).toBe("solution");
    expect(parseCemcPaper(page("2025 Fermat Contest", "<p>x</p>"))).toBeNull();
    expect(() =>
      parseCemcPaper("<title>2016 Euclid Contest</title><ol><li>1</li></ol>")
    ).toThrow(/expected list of 10/);
    expect(() => parseCemcPaper(page("2025 Euclid Contest", ""))).toThrow(
      /Question 1/
    );
  });
});

describe("question text", () => {
  it("joins the parts and never sends figure markers to AI", () => {
    const text = composeQuestionText({
      promptText: "",
      subquestions: [
        { label: "(a)", promptText: "Look. [[figure:id-1|Triangle ABC]]" },
        { label: "(b)", promptText: "[[figure:id-2|]]" },
      ],
    });
    expect(text).toBe(
      "(a) Look. [[figure:id-1|Triangle ABC]]\n\n(b) [[figure:id-2|]]"
    );
    expect(describeFigures(text)).toBe(
      "(a) Look. [Diagram: Triangle ABC]\n\n(b) [Diagram not included]"
    );
  });

  it("suggests topics from the wording", () => {
    expect(suggestTopics("Find the area of the triangle.")[0]).toBe("Geometry");
    expect(suggestTopics("Solve for x.")).toEqual(["Algebra"]);
  });
});
