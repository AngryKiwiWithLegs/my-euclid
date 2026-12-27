/** Interface language: English source strings are the keys, and zh.ts holds the Simplified Chinese copy. */
import { useSyncExternalStore } from "react";
import { zh } from "./zh";

export type Language = "en" | "zh";

const listeners = new Set<() => void>();
let language: Language = "en";

export const getLanguage = () => language;
export const getLocale = () => (language === "zh" ? "zh-CN" : "en-CA");

export function setLanguage(next: Language): void {
  language = next;
  document.documentElement.lang = getLocale();
  listeners.forEach(listener => listener());
}

/** The app shell calls this once; everything below it renders again when the language changes. */
export const useLanguage = () =>
  useSyncExternalStore(listener => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, getLanguage);

type Value = string | number | null | undefined;

const fill = (text: string, values: Value[]) =>
  text.replace(/\{(\d)\}/g, (_match, index) => String(values[index] ?? ""));

/** Translates fixed copy. {0}, {1}… stand for the values that follow. */
export function t(source: string, ...values: Value[]): string {
  return fill((language === "zh" && zh[source]) || source, values);
}

let patterns: { pattern: RegExp; order: number[]; text: string }[] | null =
  null;

/** Translates a finished message, such as an error from the main process, including ones with values already filled in. */
export function translateMessage(message: string): string {
  if (language !== "zh") return message;
  const source = message.trim();
  if (zh[source]) return zh[source];
  patterns ??= Object.entries(zh)
    // Copy that is mostly placeholders would match unrelated messages
    .filter(
      ([key]) => /\{\d\}/.test(key) && /[A-Za-z]{3}.*[A-Za-z]{3}/.test(key)
    )
    .map(([key, text]) => ({
      pattern: new RegExp(
        `^${key
          .replace(/[.*+?^$()|[\]\\]/g, "\\$&")
          .replace(/\{\d\}/g, "([\\s\\S]*?)")}$`
      ),
      order: [...key.matchAll(/\{(\d)\}/g)].map(match => Number(match[1])),
      text,
    }));
  for (const { pattern, order, text } of patterns) {
    const match = pattern.exec(source);
    if (!match) continue;
    const values: string[] = [];
    order.forEach(
      (slot, index) => (values[slot] = translateMessage(match[index + 1]!))
    );
    return fill(text, values);
  }
  return message;
}
