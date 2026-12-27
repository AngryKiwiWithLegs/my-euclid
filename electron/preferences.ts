/** Interface language and appearance, kept in a small JSON file next to the local archive. */
import type { App } from "electron";
import fs from "node:fs";
import path from "node:path";
import type { Appearance, Language, Preferences } from "./types.js";

const languages: Language[] = ["en", "zh"];
const appearances: Appearance[] = ["system", "light", "dark"];

const preferencesPath = (app: App) =>
  path.join(app.getPath("userData"), "preferences.json");

export function getPreferences(app: App): Preferences {
  let saved: Partial<Preferences> = {};
  try {
    saved = JSON.parse(fs.readFileSync(preferencesPath(app), "utf8")) ?? {};
  } catch {
    /* No file yet, or an unreadable one: use the defaults */
  }
  return {
    // Until a language is chosen, follow the Mac's own
    language: languages.includes(saved.language!)
      ? saved.language!
      : app.getPreferredSystemLanguages()[0]?.startsWith("zh")
        ? "zh"
        : "en",
    appearance: appearances.includes(saved.appearance!)
      ? saved.appearance!
      : "system",
  };
}

export function savePreferences(app: App, input: unknown): Preferences {
  const change = (input ?? {}) as Partial<Preferences>;
  if (
    (change.language !== undefined && !languages.includes(change.language)) ||
    (change.appearance !== undefined &&
      !appearances.includes(change.appearance))
  )
    throw new Error("Invalid language or appearance.");
  const next = { ...getPreferences(app), ...change };
  fs.writeFileSync(
    preferencesPath(app),
    JSON.stringify({ language: next.language, appearance: next.appearance })
  );
  return next;
}

/** Added to AI prompts so that explanations come back in the interface language. */
export function aiLanguageNote(app: App): string {
  return getPreferences(app).language === "zh"
    ? "\n\nWrite every explanation and comment in Simplified Chinese. Keep JSON keys, enumerated values, module names, mathematical notation and quotes from the answer exactly as they are, in English where they are English."
    : "";
}
