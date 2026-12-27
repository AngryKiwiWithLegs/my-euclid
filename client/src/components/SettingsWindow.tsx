/** The Settings window (⌘,): AI services live here, away from everyday practice. */
import { AiProvidersWorkspace } from "@/components/AiProvidersWorkspace";

export function SettingsWindow() {
  return (
    <main className="workbench settings-window">
      <AiProvidersWorkspace />
    </main>
  );
}
