/** Settings > General: interface language and window appearance. Both take effect at once in every window. */
import { usePreferences, type Appearance } from "@/lib/preferences";
import { isDesktop } from "@/lib/api";
import { t, type Language } from "@/lib/i18n";
import { Segmented } from "./Segmented";
import { Toolbar } from "./Toolbar";

// Each language is named in itself, so it can be found from the other one
const languages: { id: Language; label: string }[] = [
  { id: "zh", label: "中文" },
  { id: "en", label: "English" },
];
const appearances: { id: Appearance; label: string }[] = [
  { id: "system", label: "Match system" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

export function GeneralSettings() {
  const { preferences, change } = usePreferences();
  return (
    <>
      <Toolbar title={t("General")} />
      <div className="view-shell settings-list">
        <div className="group setting-row">
          <div>
            <strong>{t("Language")}</strong>
            <small>
              {t("Contest questions stay in their original English.")}
            </small>
          </div>
          <Segmented
            label={t("Language")}
            value={preferences.language}
            options={languages}
            onChange={language => change({ language })}
          />
        </div>
        {/* A browser page can only follow the system */}
        {isDesktop && (
          <label className="group setting-row">
            <strong>{t("Appearance")}</strong>
            <select
              value={preferences.appearance}
              onChange={event =>
                change({ appearance: event.target.value as Appearance })
              }
            >
              {appearances.map(({ id, label }) => (
                <option value={id} key={id}>
                  {t(label)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </>
  );
}
