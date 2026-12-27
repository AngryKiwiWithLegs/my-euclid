/** Interface preferences. The desktop app saves them and tells every window about a change; the browser preview keeps the language only. */
import { useSyncExternalStore } from "react";
import { STORAGE_KEYS } from "./constants";
import { setLanguage } from "./i18n";

export type Preferences = MyEuclidPreferences;
export type Appearance = Preferences["appearance"];

function browserLanguage(): Preferences["language"] {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEYS.language);
    if (saved === "en" || saved === "zh") return saved;
  } catch {
    /* Storage is unavailable: use the browser's language */
  }
  return navigator.language.startsWith("zh") ? "zh" : "en";
}

let preferences: Preferences = { language: "en", appearance: "system" };
const listeners = new Set<() => void>();

function apply(next: Preferences) {
  preferences = next;
  setLanguage(next.language);
  listeners.forEach(listener => listener());
}

/** Runs once, before the first render. */
export function loadPreferences(): void {
  const desktop = window.myEuclid?.app;
  apply(
    desktop?.getPreferences() ?? {
      language: browserLanguage(),
      appearance: "system",
    }
  );
  desktop?.onPreferencesChanged(apply);
}

function change(next: Partial<Preferences>): void {
  if (window.myEuclid) {
    void window.myEuclid.app.savePreferences(next);
    return;
  }
  apply({ ...preferences, ...next });
  try {
    window.localStorage.setItem(STORAGE_KEYS.language, preferences.language);
  } catch {
    /* The choice lasts until the page closes */
  }
}

export function usePreferences() {
  const current = useSyncExternalStore(
    listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => preferences
  );
  return { preferences: current, change };
}
