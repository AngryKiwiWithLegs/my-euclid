import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { archiveFiles } from "../dist/electron/archive.js";
import {
  downloadOfficialPaper,
  listOfficialPapers,
} from "../dist/electron/official-papers.js";
import {
  closeDatabase,
  createMockExam,
  getDatabase,
  getQuestionFigure,
  getReviewDocument,
  getSessionQuestion,
  listQuestionBank,
  saveQuestionDrafts,
} from "../dist/electron/database.js";

const root = await mkdtemp(path.join(os.tmpdir(), "my-euclid-official-"));
const app = { getPath: name => path.join(root, name) };
const figure = '<img alt="Triangle" src="data:image/png;base64,iVBORw0KGgo="/>';
// Made-up questions in the layout of the official pages; no contest content belongs in this repository
const page = (year, solution) => {
  const text = solution ? "Because it is." : "Find the area of the triangle.";
  const item = `<li><ol type="a"><li><p>${text} \\(x^2\\)</p>${figure}</li><li><p>${text}</p></li></ol></li>`;
  return `<title>${year} Euclid Contest${solution ? " Solutions" : ""}</title><ol type="1">${item.repeat(10)}</ol>`;
};
try {
  await mkdir(app.getPath("userData"), { recursive: true });
  const contest = path.join(root, "2025EuclidContest.html");
  const solution = path.join(root, "2025EuclidSolution.html");
  await writeFile(contest, page(2025, false));
  await writeFile(solution, page(2025, true));

  await assert.rejects(
    archiveFiles(app, [solution], "source_document"),
    /paper first/
  );
  // Files chosen by the user: order doesn't matter
  const jobs = await archiveFiles(app, [solution, contest], "source_document");
  assert.equal(jobs.length, 2);
  const bank = listQuestionBank(app, { competitionYear: 2025 });
  assert.equal(bank.length, 10);
  assert.equal(bank[0].primaryTopic, "Geometry");
  assert.equal(bank[0].subquestions.length, 2);
  assert.match(bank[0].referenceSolution, /^\(a\) Because it is/);
  const figureId = bank[0].subquestions[0].promptText.match(
    /\[\[figure:([\w-]+)\|Triangle\]\]/
  )[1];
  assert.equal(
    getQuestionFigure(app, figureId),
    "data:image/png;base64,iVBORw0KGgo="
  );
  await assert.rejects(
    archiveFiles(app, [contest], "source_document"),
    /already in the question bank/
  );

  // Download: a failed solutions request keeps the paper and can be retried
  const requested = [];
  let solutionsFail = true;
  const fetcher = async url => {
    requested.push(url);
    const isSolution = url.includes("Solution");
    if (isSolution && solutionsFail) return new Response("", { status: 503 });
    return new Response(page(2024, isSolution));
  };
  await assert.rejects(downloadOfficialPaper(app, 2024, fetcher), /503/);
  const partial = listOfficialPapers(app).find(paper => paper.year === 2024);
  assert.deepEqual(
    [partial.questionIds.length, partial.hasSolutions],
    [10, false]
  );
  solutionsFail = false;
  const full = await downloadOfficialPaper(app, 2024, fetcher);
  assert.equal(full.hasSolutions, true);
  assert.equal(requested.length, 3);
  assert(requested.every(url => url.startsWith("https://cemc.uwaterloo.ca/")));
  await assert.rejects(downloadOfficialPaper(app, 2016, fetcher), /available/);
  // A page for another year must not be filed under the requested one
  await assert.rejects(downloadOfficialPaper(app, 2023, fetcher), /instead of/);

  // The mock exam snapshot has the parts, and its sessions lead back to the question
  const exam = createMockExam(app, {
    title: "2024",
    questionIds: full.questionIds,
  });
  assert.match(exam.items[0].promptText, /\(a\)[\s\S]+\(b\)/);
  assert.equal(
    getSessionQuestion(app, exam.items[3].sessionId).questionNumber,
    4
  );

  // Deleting drafts: allowed before publishing, refused afterwards
  const note = path.join(root, "note.txt");
  await writeFile(note, "Two questions");
  const [job] = await archiveFiles(app, [note], "source_document");
  const review = () => getReviewDocument(app, job.sourceDocumentId);
  const pageId = review().pages[0].id;
  const draft = ordinal => ({
    pageId,
    label: `Q${ordinal}`,
    title: "",
    promptText: "x",
    ordinal,
    subquestions: [{ label: "(a)", text: "y", ordinal: 1 }],
  });
  saveQuestionDrafts(app, job.sourceDocumentId, [draft(1), draft(2)]);
  const [kept] = review().questions;
  saveQuestionDrafts(app, job.sourceDocumentId, [
    { ...kept, subquestions: [] },
  ]);
  assert.equal(review().questions.length, 1);
  assert.equal(review().questions[0].subquestions.length, 0);
  assert.throws(
    () => saveQuestionDrafts(app, bank[0].sourceDocumentId, []),
    /already published/
  );
  assert.equal(getDatabase(app).pragma("foreign_key_check").length, 0);
  console.log("official papers: PASS");
} finally {
  closeDatabase();
  await rm(root, { recursive: true, force: true });
}
// Electron keeps running when only the script ends, which is how macOS CI hung
process.exit(0);
