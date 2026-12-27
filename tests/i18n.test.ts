import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { zh } from "../client/src/lib/zh";
import { viewLabels } from "../client/src/lib/views";
import { suggestTopics } from "../electron/official-papers";

function sourceFiles(directory: string): string[] {
  return fs
    .readdirSync(directory, { withFileTypes: true })
    .flatMap(entry =>
      entry.isDirectory()
        ? sourceFiles(path.join(directory, entry.name))
        : /\.tsx?$/.test(entry.name)
          ? [path.join(directory, entry.name)]
          : []
    );
}

/** Every string handed to t() directly. */
function translatedSources(): string[] {
  const found = new Set<string>();
  for (const file of sourceFiles("client/src")) {
    const tree = ts.createSourceFile(
      file,
      fs.readFileSync(file, "utf8"),
      ts.ScriptTarget.Latest,
      true
    );
    const visit = (node: ts.Node): void => {
      if (
        ts.isCallExpression(node) &&
        node.expression.getText() === "t" &&
        node.arguments[0]
      ) {
        const collect = (argument: ts.Node): void => {
          if (ts.isStringLiteralLike(argument)) found.add(argument.text);
        };
        collect(node.arguments[0]);
      }
      ts.forEachChild(node, visit);
    };
    visit(tree);
  }
  return [...found];
}

const slots = (text: string) => (text.match(/\{\d\}/g) ?? []).sort();

describe("Chinese copy", () => {
  it("covers every string the pages show", () => {
    const missing = translatedSources().filter(source => !zh[source]);
    expect(missing).toEqual([]);
  });

  it("covers the view names and suggested topics", () => {
    const names = [
      ...Object.values(viewLabels),
      ...suggestTopics("nothing in particular"),
      ...suggestTopics("a triangle, a sequence and a probability"),
    ];
    expect(names.filter(name => !zh[name])).toEqual([]);
  });

  it("keeps every value slot", () => {
    const broken = Object.entries(zh)
      .filter(([source, text]) => `${slots(source)}` !== `${slots(text)}`)
      .map(([source]) => source);
    expect(broken).toEqual([]);
  });
});
