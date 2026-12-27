/** Global constants: localStorage keys, mock exam specs and demo data identifiers, avoiding scattered magic values. */

export const STORAGE_KEYS = {
  autoReview: "my-euclid.auto-review",
  language: "my-euclid.language",
  localUserName: "my-euclid.local-user-name",
} as const;

export const MOCK_EXAM = {
  questionCount: 10,
  durationSeconds: 150 * 60,
} as const;

/** Opens the mock exam view instead of a question; ":<exam ID>" may follow to open one exam. */
export const MOCK_EXAM_VIEW = "__mock_exam__";

export const DEMO_QUESTION_ID = "E-2025-07b";

export function readLocalFlag(key: string, defaultValue: boolean): boolean {
  try {
    const stored = window.localStorage.getItem(key);
    return stored === null ? defaultValue : stored === "on";
  } catch {
    return defaultValue;
  }
}

export function writeLocalFlag(key: string, value: boolean): void {
  try {
    window.localStorage.setItem(key, value ? "on" : "off");
  } catch {
    /* Keep in-session state when storage is unavailable */
  }
}
