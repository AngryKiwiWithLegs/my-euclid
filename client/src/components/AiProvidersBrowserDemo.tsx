/**
 * Euclid Archive: the browser preview only demonstrates the AI service management interactions.
 * All state stays in the current page's memory; no keys are collected, no network is called, and it doesn't represent the real desktop config.
 */
import {
  CircleAlert,
  Edit3,
  KeyRound,
  LockKeyhole,
  Plus,
  Power,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  WifiOff,
} from "lucide-react";
import { useState } from "react";
import "./AiProvidersBrowserDemo.css";
import { useNotify } from "@/lib/toast";
import { Toolbar } from "./Toolbar";

type DemoProvider = {
  id: string;
  label: string;
  baseUrl: string;
  model: string;
  enabled: boolean;
  isDefault: boolean;
};
const emptyProvider = (): Omit<DemoProvider, "id" | "isDefault"> => ({
  label: "",
  baseUrl: "",
  model: "",
  enabled: true,
});

export function AiProvidersBrowserDemo() {
  const notify = useNotify();
  const [providers, setProviders] = useState<DemoProvider[]>([
    {
      id: "browser-demo",
      label: "Browser demo service",
      baseUrl: "https://api.example.com/v1",
      model: "example-judge-model",
      enabled: true,
      isDefault: true,
    },
  ]);
  const [draft, setDraft] = useState<
    (Omit<DemoProvider, "id" | "isDefault"> & { id?: string }) | null
  >(null);
  const save = () => {
    if (!draft?.label.trim() || !draft.baseUrl.trim() || !draft.model.trim()) {
      notify(
        "Fill in the service name, HTTPS address and model identifier. Demo mode never asks for or saves keys."
      );
      return;
    }
    try {
      const parsed = new URL(draft.baseUrl);
      if (parsed.protocol !== "https:") throw new Error();
    } catch {
      notify("Enter a valid HTTPS API base address.");
      return;
    }
    setProviders(current =>
      draft.id
        ? current.map(item =>
            item.id === draft.id
              ? {
                  ...item,
                  ...draft,
                  label: draft.label.trim(),
                  baseUrl: draft.baseUrl.trim().replace(/\/$/, ""),
                  model: draft.model.trim(),
                }
              : item
          )
        : [
            ...current,
            {
              id: `demo-${Date.now()}`,
              label: draft.label.trim(),
              baseUrl: draft.baseUrl.trim().replace(/\/$/, ""),
              model: draft.model.trim(),
              enabled: draft.enabled,
              isDefault: !current.some(item => item.isDefault && item.enabled),
            },
          ]
    );
    setDraft(null);
    notify(
      "Browser demo state updated; it resets on page refresh and never saves any keys."
    );
  };
  const setDefault = (id: string) => {
    setProviders(current =>
      current.map(item => ({ ...item, isDefault: item.id === id }))
    );
    notify(
      "Demo default service switched; the real default service is saved only in the desktop app."
    );
  };
  const toggle = (id: string) =>
    setProviders(current => {
      const target = current.find(item => item.id === id);
      const enabled = !target?.enabled;
      const fallback =
        !enabled && target?.isDefault
          ? current.find(item => item.id !== id && item.enabled)?.id
          : undefined;
      return current.map(item =>
        item.id === id
          ? { ...item, enabled, isDefault: enabled ? item.isDefault : false }
          : {
              ...item,
              isDefault: fallback ? item.id === fallback : item.isDefault,
            }
      );
    });
  const remove = (id: string) => {
    setProviders(current => {
      const next = current.filter(item => item.id !== id);
      const fallback = next.find(item => item.enabled)?.id;
      return next.map(item => ({
        ...item,
        isDefault:
          item.isDefault ||
          (item.id === fallback && !next.some(row => row.isDefault)),
      }));
    });
    notify("Demo service removed; the real Keychain config is unaffected.");
  };
  return (
    <>
      <Toolbar
        title="AI services"
        subtitle="Interactive demo · not connected to real services"
      />
      <div className="view-shell ai-browser-demo">
        <section className="browser-demo-banner">
          <WifiOff size={21} />
          <div>
            <strong>Browser demo mode</strong>
            <p>
              You can add, edit, enable/disable, set as default or delete demo
              services. All state lives only in the current page's memory; real
              API keys, model discovery, connection tests and AI grading are all
              disabled.
            </p>
          </div>
          <span>
            <LockKeyhole size={13} /> Zero keys
          </span>
        </section>
        <section className="browser-demo-actions">
          <div>
            <h4>{providers.length} demo services</h4>
          </div>
          <button
            className="primary-button"
            onClick={() => setDraft(emptyProvider())}
          >
            <Plus size={15} /> Add demo service
          </button>
        </section>
        <div className="browser-provider-grid">
          {providers.map(provider => (
            <article
              className={`browser-provider-card ${provider.isDefault ? "is-default" : ""} ${provider.enabled ? "" : "is-disabled"}`}
              key={provider.id}
            >
              <div className="browser-provider-top">
                <span>
                  <Sparkles size={17} />
                </span>
                <div>
                  <h4>{provider.label}</h4>
                  <p>{provider.model}</p>
                </div>
                {provider.isDefault && (
                  <b>
                    <Star size={12} /> Default
                  </b>
                )}
              </div>
              <dl>
                <div>
                  <dt>Endpoint</dt>
                  <dd>{provider.baseUrl}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>{provider.enabled ? "Enabled" : "Disabled"}</dd>
                </div>
                <div>
                  <dt>Key</dt>
                  <dd>Not saved by the browser</dd>
                </div>
              </dl>
              <div className="browser-provider-controls">
                <button
                  className="text-action"
                  onClick={() => {
                    toggle(provider.id);
                    notify(
                      provider.enabled
                        ? "Demo service disabled."
                        : "Demo service enabled."
                    );
                  }}
                >
                  <Power size={14} /> {provider.enabled ? "Disable" : "Enable"}
                </button>
                <button
                  className="text-action"
                  onClick={() =>
                    setDraft({
                      id: provider.id,
                      label: provider.label,
                      baseUrl: provider.baseUrl,
                      model: provider.model,
                      enabled: provider.enabled,
                    })
                  }
                >
                  <Edit3 size={14} /> Edit
                </button>
                {!provider.isDefault && (
                  <button
                    className="text-action"
                    disabled={!provider.enabled}
                    onClick={() => setDefault(provider.id)}
                  >
                    <Star size={14} /> Set as default
                  </button>
                )}
                <button
                  className="text-action destructive"
                  onClick={() => remove(provider.id)}
                >
                  <Trash2 size={14} /> Delete
                </button>
              </div>
              <div className="browser-provider-unavailable">
                <CircleAlert size={13} />
                <span>
                  Connection tests and model discovery are only available in the
                  desktop app.
                </span>
              </div>
            </article>
          ))}
          {!providers.length && (
            <div className="browser-demo-empty">
              <KeyRound size={24} />
              <h4>No demo services</h4>
              <p>
                Add a temporary service to try the management interactions.
                Nothing here is kept after refreshing the page.
              </p>
              <button
                className="secondary-button"
                onClick={() => setDraft(emptyProvider())}
              >
                <Plus size={14} /> Add service
              </button>
            </div>
          )}
        </div>
        {draft && (
          <section className="browser-provider-editor">
            <div className="browser-editor-head">
              <div>
                <h4>{draft.id ? "Edit demo service" : "Add demo service"}</h4>
              </div>
              <button className="text-action" onClick={() => setDraft(null)}>
                Cancel
              </button>
            </div>
            <div className="browser-editor-note">
              <ShieldCheck size={15} />
              <span>
                This is an in-memory browser demo. Don't enter a real API key;
                this page never saves or sends keys.
              </span>
            </div>
            <div className="browser-form-grid">
              <label>
                Service name
                <input
                  value={draft.label}
                  onChange={event =>
                    setDraft(
                      current =>
                        current && { ...current, label: event.target.value }
                    )
                  }
                  placeholder="For example: my demo grading service"
                />
              </label>
              <label>
                Model identifier
                <input
                  value={draft.model}
                  onChange={event =>
                    setDraft(
                      current =>
                        current && { ...current, model: event.target.value }
                    )
                  }
                  placeholder="For example: judge-model"
                />
              </label>
              <label className="span-two">
                HTTPS API base address
                <input
                  value={draft.baseUrl}
                  onChange={event =>
                    setDraft(
                      current =>
                        current && { ...current, baseUrl: event.target.value }
                    )
                  }
                  placeholder="https://api.example.com/v1"
                />
              </label>
              <label className="browser-key-disabled span-two">
                API key
                <input
                  disabled
                  value="Browser demo mode doesn't accept or save keys"
                />
              </label>
              <label className="browser-enabled">
                <input
                  type="checkbox"
                  checked={draft.enabled}
                  onChange={event =>
                    setDraft(
                      current =>
                        current && { ...current, enabled: event.target.checked }
                    )
                  }
                />{" "}
                <span>Enable this demo service</span>
              </label>
            </div>
            <div className="browser-editor-actions">
              <button
                className="secondary-button"
                onClick={() => setDraft(null)}
              >
                Cancel
              </button>
              <button className="primary-button" onClick={save}>
                <ShieldCheck size={15} /> Update demo state
              </button>
            </div>
          </section>
        )}
        <section className="browser-real-note">
          <LockKeyhole size={16} />
          <div>
            <strong>The real config is still in the desktop app</strong>
            <p>
              Only after starting <code>pnpm dev:desktop</code> does the AI
              services page access the macOS Keychain, test connections and
              discover models, asking for your explicit authorization before
              every grading.
            </p>
          </div>
        </section>
      </div>
    </>
  );
}
