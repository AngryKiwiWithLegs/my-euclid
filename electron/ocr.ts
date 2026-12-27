import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { createWorker } from "tesseract.js";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export interface ExtractedPage {
  pageNumber: number;
  ocrText: string;
  ocrStatus: "pending" | "extracted" | "failed";
}

export async function extractPages(filePath: string): Promise<ExtractedPage[]> {
  const extension = path.extname(filePath).toLowerCase();
  if (extension === ".txt" || extension === ".md")
    return [
      {
        pageNumber: 1,
        ocrText: await readFile(filePath, "utf8"),
        ocrStatus: "extracted",
      },
    ];
  if (extension === ".pdf") return extractPdfText(filePath);
  return extractImageText(filePath);
}

async function extractPdfText(filePath: string): Promise<ExtractedPage[]> {
  const data = new Uint8Array(await readFile(filePath));
  const pdf = await getDocument({ data }).promise;
  const pages: ExtractedPage[] = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items
      .map(item => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    pages.push({
      pageNumber,
      ocrText: text,
      ocrStatus: text ? "extracted" : "pending",
    });
  }
  return pages;
}

async function extractImageText(filePath: string): Promise<ExtractedPage[]> {
  try {
    return [
      {
        pageNumber: 1,
        ocrText: await recognizeImageBuffer(await readFile(filePath)),
        ocrStatus: "extracted",
      },
    ];
  } catch {
    return [{ pageNumber: 1, ocrText: "", ocrStatus: "failed" }];
  }
}

// Singleton Tesseract worker: avoids reinitializing repeatedly during batch recognition; terminated by main's will-quit when the process exits.
let workerPromise: Promise<Awaited<ReturnType<typeof createWorker>>> | null =
  null;

function languageDataDirectory() {
  return path
    .join(
      path.dirname(
        fileURLToPath(
          import.meta.resolve("@tesseract.js-data/eng/package.json")
        )
      ),
      "4.0.0_best_int"
    )
    .replace("app.asar/", "app.asar.unpacked/");
}

async function getWorker() {
  // The language data ships with the app, so recognition also works offline on first use
  workerPromise ??= createWorker("eng", undefined, {
    langPath: languageDataDirectory(),
    cacheMethod: "none",
  });
  return workerPromise;
}

export async function terminateOcrWorker() {
  if (!workerPromise) return;
  const worker = await workerPromise;
  workerPromise = null;
  await worker.terminate();
}

export async function recognizeImageBuffer(image: Buffer): Promise<string> {
  const worker = await getWorker();
  const result = await worker.recognize(image);
  return result.data.text.trim();
}
