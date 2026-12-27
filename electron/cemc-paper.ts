/**
 * Parser for the official web version of Euclid papers published by the CEMC.
 * Those pages are self-contained HTML: ten questions as nested lists, formulas as LaTeX, diagrams as data URIs.
 * So questions can be split by rules alone, with no OCR and no AI. Pure functions only: no files, network or database.
 */
import { parse, type DefaultTreeAdapterMap } from "parse5";

type Node = DefaultTreeAdapterMap["node"];
type Element = DefaultTreeAdapterMap["element"];

export type CemcPaperKind = "contest" | "solution";
export type CemcPartKind = "short" | "full";

export interface CemcFigure {
  /** Position of the figure in the paper; the text refers to it as [[figure:key|alt]] */
  key: string;
  mimeType: string;
  base64: string;
  alt: string;
}
export interface CemcPart {
  label: string;
  kind?: CemcPartKind;
  text: string;
}
export interface CemcQuestion {
  number: number;
  /** Text shared by all parts, or the whole question when it has no parts */
  intro: string;
  kind?: CemcPartKind;
  parts: CemcPart[];
}
export interface CemcPaper {
  year: number;
  kind: CemcPaperKind;
  questions: CemcQuestion[];
  figures: CemcFigure[];
}

const QUESTION_COUNT = 10;
const BLOCK_TAGS = new Set(["p", "div", "blockquote", "section", "center"]);

const isElement = (node: Node): node is Element => "tagName" in node;
const childrenOf = (node: Node): Node[] =>
  "childNodes" in node ? node.childNodes : [];
const attr = (element: Element, name: string) =>
  element.attrs.find(item => item.name === name)?.value ?? "";
const elementsIn = (node: Node, tag: string): Element[] =>
  childrenOf(node).filter(
    (child): child is Element => isElement(child) && child.tagName === tag
  );

function findAll(node: Node, tag: string, found: Element[] = []): Element[] {
  for (const child of childrenOf(node)) {
    if (isElement(child) && child.tagName === tag) found.push(child);
    findAll(child, tag, found);
  }
  return found;
}

function rawText(node: Node): string {
  if ("value" in node && node.nodeName === "#text") return node.value;
  return childrenOf(node).map(rawText).join("");
}

const isMath = (element: Element) =>
  /(^|\s)math(\s|$)/.test(attr(element, "class"));
const mathSource = (element: Element) =>
  rawText(element).replace(/\s+/g, " ").trim();

/** Turns an official paper list item into text that keeps LaTeX, line breaks, lists, tables and figure positions. */
class TextBuilder {
  kind?: CemcPartKind;
  private output = "";

  constructor(private readonly figures: CemcFigure[]) {}

  toString() {
    return this.output
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n[ \t]+/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  add(node: Node): void {
    if ("value" in node && node.nodeName === "#text") {
      // Dollar signs outside formulas are money; escaping keeps them from being read as LaTeX delimiters
      const text = node.value.replace(/\s+/g, " ").replace(/\$/g, "\\$");
      this.output +=
        /\s$/.test(this.output) || !this.output ? text.trimStart() : text;
      return;
    }
    if (!isElement(node)) return;
    const tag = node.tagName;
    if (tag === "script" || tag === "style" || tag === "button") return;
    if (isMath(node)) this.output += mathSource(node);
    else if (tag === "br") this.output += "\n";
    else if (tag === "img") this.addImage(node);
    else if (tag === "table") this.addTable(node);
    else if (tag === "ul" || tag === "ol") this.addList(node);
    else if (BLOCK_TAGS.has(tag)) {
      this.breakBlock();
      this.addChildren(node);
      this.breakBlock();
    } else this.addChildren(node);
  }

  private addChildren(node: Node) {
    for (const child of childrenOf(node)) this.add(child);
  }

  private breakBlock() {
    if (this.output) this.output += "\n\n";
  }

  private addImage(element: Element) {
    const alt = attr(element, "alt").replace(/\s+/g, " ").trim();
    if (/^(lightbulb|short answer)$/i.test(alt)) {
      this.kind = "short";
      return;
    }
    if (/^full solution$/i.test(alt)) {
      this.kind = "full";
      return;
    }
    const data = attr(element, "src").match(
      /^data:(image\/(?:png|jpeg|gif|webp|svg\+xml));base64,([\s\S]+)$/
    );
    if (!data) {
      this.output += alt ? ` [${alt}] ` : " [diagram missing] ";
      return;
    }
    const key = `f${this.figures.length + 1}`;
    this.figures.push({
      key,
      mimeType: data[1]!,
      base64: data[2]!.replace(/\s+/g, ""),
      alt,
    });
    this.output += `[[figure:${key}|${alt.replace(/[[\]|]/g, " ").trim()}]]`;
  }

  /** Tables become a LaTeX array, so they go through the same formula renderer as the rest of the text. */
  private addTable(table: Element) {
    const rows = findAll(table, "tr").map(row =>
      childrenOf(row)
        .filter(
          (cell): cell is Element =>
            isElement(cell) && (cell.tagName === "td" || cell.tagName === "th")
        )
        .map(cell => {
          const math = findAll(cell, "span").filter(isMath);
          return math.length
            ? math
                .map(item => mathSource(item).replace(/^\\[([]|\\[)\]]$/g, ""))
                .join(" ")
            : `\\text{${rawText(cell).replace(/\s+/g, " ").trim()}}`;
        })
    );
    if (!rows.length) return;
    const columns = Math.max(...rows.map(row => row.length));
    const [head, ...body] = rows.map(row => row.join(" & "));
    this.breakBlock();
    this.output += `\\[\\begin{array}{${Array(columns).fill("c").join("|")}} ${head} \\\\ \\hline ${body.join(" \\\\ ")} \\end{array}\\]`;
    this.breakBlock();
  }

  private addList(list: Element) {
    const type = attr(list, "type");
    this.breakBlock();
    elementsIn(list, "li").forEach((item, index) => {
      const inner = new TextBuilder(this.figures);
      inner.addChildren(item);
      this.kind ??= inner.kind;
      const marker = list.tagName === "ul" ? "•" : `${listMarker(type, index)}`;
      this.output += `${marker} ${inner.toString()}\n`;
    });
    this.breakBlock();
  }
}

const ROMAN = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"];
function listMarker(type: string, index: number) {
  if (type === "i") return `(${ROMAN[index] ?? index + 1})`;
  if (type === "a") return `(${String.fromCharCode(97 + index)})`;
  return `${index + 1}.`;
}

function parseQuestion(
  item: Element,
  number: number,
  figures: CemcFigure[]
): CemcQuestion {
  const intro = new TextBuilder(figures);
  const parts: CemcPart[] = [];
  for (const child of childrenOf(item)) {
    if (
      !parts.length &&
      isElement(child) &&
      child.tagName === "ol" &&
      attr(child, "type") === "a"
    ) {
      elementsIn(child, "li").forEach((partItem, index) => {
        const text = new TextBuilder(figures);
        childrenOf(partItem).forEach(node => text.add(node));
        parts.push({
          label: listMarker("a", index),
          kind: text.kind,
          text: text.toString(),
        });
      });
    } else intro.add(child);
  }
  return { number, intro: intro.toString(), kind: intro.kind, parts };
}

/** Returns null when the page isn't an official Euclid paper; throws when it is one but its layout isn't the known one. */
export function parseCemcPaper(html: string): CemcPaper | null {
  const document = parse(html);
  // The visible heading comes first: the title of the 2012 page says 2021
  const heading = [...findAll(document, "h1"), ...findAll(document, "title")]
    .map(item => rawText(item).replace(/\s+/g, " ").trim())
    .find(text => /\bEuclid\b/i.test(text) && /\b(19|20)\d{2}\b/.test(text));
  if (!heading) return null;
  const year = Number(heading.match(/\b((?:19|20)\d{2})\b/)![1]);
  const kind: CemcPaperKind = /solution/i.test(heading)
    ? "solution"
    : "contest";
  const list = findAll(document, "ol").find(
    item => elementsIn(item, "li").length === QUESTION_COUNT
  );
  if (!list)
    throw new Error(
      `The ${year} Euclid page doesn't have the expected list of ${QUESTION_COUNT} questions.`
    );
  const figures: CemcFigure[] = [];
  const questions = elementsIn(list, "li").map((item, index) =>
    parseQuestion(item, index + 1, figures)
  );
  const empty = questions.find(
    question =>
      (!question.intro && !question.parts.length) ||
      question.parts.some(part => !part.text)
  );
  if (empty)
    throw new Error(
      `Question ${empty.number} on the ${year} Euclid page couldn't be read completely.`
    );
  return { year, kind, questions, figures };
}
