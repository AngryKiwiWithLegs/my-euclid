import { describe, expect, it } from "vitest";
import { renderMathHtml } from "../client/src/lib/math";

const source = (text: string) =>
  renderMathHtml(text)
    .replace(/<[^>]+>/g, "")
    .replace(/\s|\u200b/g, "");

describe("renderMathHtml", () => {
  it.each(["$x+1$", "\\(x+1\\)", "$$x+1$$", "\\[x+1\\]"])(
    "keeps the whole formula in %s",
    text => expect(source(text)).toBe("x+1")
  );

  it("renders display environments written inline, and \\mbox", () => {
    const html = renderMathHtml(
      "\\(\\begin{align*} x &= 3\\mbox{ cm} \\end{align*}\\)"
    );
    expect(html).not.toContain("katex-error");
    expect(html).toContain("katex-display");
  });

  it("shows escaped dollar amounts as text and escapes HTML", () => {
    expect(renderMathHtml("Pay \\$5 or \\$6 <b>")).toBe(
      "Pay $5 or $6 &lt;b&gt;"
    );
  });
});
