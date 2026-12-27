/** The Settings window (⌘, or the gear in the sidebar): general choices first, then AI services. */
import { useState } from "react";
import { Settings, Sparkles } from "lucide-react";
import { AiProvidersWorkspace } from "@/components/AiProvidersWorkspace";
import { t } from "@/lib/i18n";
import { GeneralSettings } from "./GeneralSettings";

const panes = [
  { id: "general", label: "General", icon: Settings, view: GeneralSettings },
  {
    id: "ai",
    label: "AI services",
    icon: Sparkles,
    view: AiProvidersWorkspace,
  },
] as const;

export function SettingsWindow() {
  const [active, setActive] = useState<(typeof panes)[number]["id"]>("general");
  const Pane = panes.find(pane => pane.id === active)!.view;
  return (
    <div className="archive-app settings-window">
      <aside className="sidebar">
        <nav aria-label={t("Settings")} className="primary-nav">
          {panes.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`nav-item ${active === id ? "is-active" : ""}`}
              aria-current={active === id ? "page" : undefined}
              onClick={() => setActive(id)}
            >
              <Icon size={16} strokeWidth={1.8} />
              <span>{t(label)}</span>
            </button>
          ))}
        </nav>
      </aside>
      <main className="workbench">
        <Pane />
      </main>
    </div>
  );
}
