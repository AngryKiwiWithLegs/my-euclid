/**
 * Euclid Archive: AI service settings organize config into reviewable provider cards.
 * Users maintain providers, models and keys themselves; the interface only receives redacted state, and real requests still need authorization each time.
 */
import {
  CheckCircle2,
  CircleAlert,
  KeyRound,
  ListChecks,
  LockKeyhole,
  Pencil,
  Plus,
  Power,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Wifi,
} from "lucide-react";
import { useEffect, useState } from "react";
import { api, isDesktop } from "@/lib/api";
import { AiProvidersBrowserDemo } from "./AiProvidersBrowserDemo";
import "./AiProvidersWorkspace.css";
import { useNotify } from "@/lib/toast";
import { Toolbar } from "./Toolbar";

type ProviderDraft = {
  id?: string;
  providerLabel: string;
  baseUrl: string;
  model: string;
  apiKey: string;
  enabled: boolean;
};
const emptyDraft = (): ProviderDraft => ({
  providerLabel: "",
  baseUrl: "",
  model: "",
  apiKey: "",
  enabled: true,
});

export function AiProvidersWorkspace() {
  const notify = useNotify();
  const [registry, setRegistry] = useState<MyEuclidAiProviderRegistry | null>(
    null
  );
  const [draft, setDraft] = useState<ProviderDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<
    Record<string, MyEuclidAiConnectionResult>
  >({});
  const refresh = async () => {
    setRegistry(await api().ai.getProviderRegistry());
  };
  useEffect(() => {
    void refresh();
  }, []);
  if (!isDesktop) return <AiProvidersBrowserDemo />;
  const mutate = async (
    work: () => Promise<MyEuclidAiProviderRegistry>,
    success: string
  ) => {
    try {
      setSaving(true);
      setRegistry(await work());
      notify(success);
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "AI service settings weren't saved."
      );
    } finally {
      setSaving(false);
    }
  };
  const save = async () => {
    if (!draft) return;
    const apiKey = draft.apiKey.trim();
    await mutate(
      () =>
        api().ai.saveProvider({
          id: draft.id,
          providerLabel: draft.providerLabel,
          baseUrl: draft.baseUrl,
          model: draft.model,
          ...(apiKey ? { apiKey } : {}),
          enabled: draft.enabled,
        }),
      draft.id
        ? "AI service config updated; the key stays in the system's secure storage."
        : "AI service saved securely; no training material has been sent yet."
    );
    setDraft(null);
  };
  const edit = (provider: MyEuclidAiProviderSummary) =>
    setDraft({
      id: provider.id,
      providerLabel: provider.providerLabel,
      baseUrl: provider.baseUrl,
      model: provider.model,
      apiKey: "",
      enabled: provider.enabled,
    });
  const testProvider = async (provider: MyEuclidAiProviderSummary) => {
    try {
      setTestingId(provider.id);
      const result = await api().ai.testProvider(provider.id);
      setTestResults(current => ({ ...current, [provider.id]: result }));
      notify(
        result.ok
          ? `${provider.providerLabel} connected successfully: ${result.message}`
          : `${provider.providerLabel} test failed: ${result.message}`
      );
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Service connection test failed."
      );
    } finally {
      setTestingId(null);
    }
  };
  return (
    <>
      <Toolbar
        title="AI services"
        subtitle="Your own providers, models and keys"
      />
      <div className="view-shell ai-services-view">
        <section className="ai-services-intro">
          <div className="ai-intro-icon">
            <ShieldCheck size={22} />
          </div>
          <div>
            <h4>A secure multi-provider workbench</h4>
            <p>
              Add any OpenAI-compatible HTTPS service, choose a default
              provider, and confirm each real grading separately. Keys are never
              shown, never written to SQLite and never included in local backup
              packages.
            </p>
          </div>
          <span
            className={
              registry?.secureStorageAvailable
                ? "keychain-state ready"
                : "keychain-state unavailable"
            }
          >
            {registry?.secureStorageAvailable ? (
              <>
                <LockKeyhole size={14} /> macOS Keychain
              </>
            ) : (
              <>
                <CircleAlert size={14} /> Keychain unavailable
              </>
            )}
          </span>
        </section>
        {!registry?.secureStorageAvailable ? (
          <section className="ai-services-unavailable">
            <CircleAlert size={20} />
            <div>
              <strong>This device can't save AI service keys</strong>
              <p>
                This feature is enabled only on macOS, when the system Keychain
                is available. It never falls back to plaintext config.
              </p>
            </div>
          </section>
        ) : (
          <>
            <section className="ai-provider-toolbar">
              <div>
                <h4>{registry?.providers.length ?? 0} saved services</h4>
              </div>
              <button
                className="primary-button"
                disabled={saving}
                onClick={() => setDraft(emptyDraft())}
              >
                <Plus size={15} /> Add service
              </button>
            </section>
            <div className="ai-provider-grid">
              {registry?.providers.map(provider => {
                const result = testResults[provider.id];
                return (
                  <article
                    className={`ai-provider-card ${provider.isDefault ? "is-default" : ""} ${provider.enabled ? "" : "is-disabled"}`}
                    key={provider.id}
                  >
                    <div className="provider-card-top">
                      <span className="provider-icon">
                        <Sparkles size={17} />
                      </span>
                      <div>
                        <h4>{provider.providerLabel}</h4>
                        <p>{provider.model}</p>
                      </div>
                      {provider.isDefault && (
                        <span className="default-badge">
                          <Star size={12} /> Default
                        </span>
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
                        <dd>Only in the Keychain</dd>
                      </div>
                    </dl>
                    <div className="provider-card-actions">
                      <button
                        type="button"
                        className="text-action"
                        disabled={
                          !provider.enabled ||
                          saving ||
                          testingId === provider.id
                        }
                        onClick={() => void testProvider(provider)}
                      >
                        <Wifi size={14} />{" "}
                        {testingId === provider.id
                          ? "Testing…"
                          : "Test connection"}
                      </button>
                      <button
                        type="button"
                        className="text-action"
                        disabled={saving}
                        onClick={() =>
                          void mutate(
                            () =>
                              api().ai.saveProvider({
                                id: provider.id,
                                providerLabel: provider.providerLabel,
                                baseUrl: provider.baseUrl,
                                model: provider.model,
                                enabled: !provider.enabled,
                              }),
                            provider.enabled
                              ? "Service disabled; it won't be set as default."
                              : "Service enabled."
                          )
                        }
                      >
                        <Power size={14} />{" "}
                        {provider.enabled ? "Disable" : "Enable"}
                      </button>
                      <button
                        type="button"
                        className="text-action"
                        disabled={saving}
                        onClick={() => edit(provider)}
                      >
                        <Pencil size={14} /> Edit
                      </button>
                      {!provider.isDefault && (
                        <button
                          type="button"
                          className="text-action"
                          disabled={!provider.enabled || saving}
                          onClick={() =>
                            void mutate(
                              () => api().ai.setDefaultProvider(provider.id),
                              "Default AI service switched."
                            )
                          }
                        >
                          <Star size={14} /> Set as default
                        </button>
                      )}
                      <button
                        type="button"
                        className="text-action destructive"
                        disabled={saving}
                        onClick={() => {
                          if (
                            window.confirm(
                              `Remove “${provider.providerLabel}” and its key in the system's secure storage?`
                            )
                          )
                            void mutate(
                              () => api().ai.removeProvider(provider.id),
                              "AI service and its key removed."
                            );
                        }}
                      >
                        <Trash2 size={14} /> Delete
                      </button>
                    </div>
                    {result && (
                      <div
                        className={`provider-test-result ${result.ok ? "is-ok" : "is-error"}`}
                      >
                        <div>
                          <span>
                            {result.ok ? (
                              <CheckCircle2 size={14} />
                            ) : (
                              <CircleAlert size={14} />
                            )}
                          </span>
                          <strong>
                            {result.ok
                              ? `Connected · ${result.latencyMs} ms`
                              : "Connection failed"}
                          </strong>
                          <p>{result.message}</p>
                        </div>
                        {result.ok && result.models.length > 0 && (
                          <>
                            <small>
                              <ListChecks size={13} /> Choose a discovered model
                              to open the edit form
                            </small>
                            <div className="model-chip-list">
                              {result.models.slice(0, 16).map(model => (
                                <button
                                  key={model}
                                  type="button"
                                  onClick={() =>
                                    setDraft({
                                      id: provider.id,
                                      providerLabel: provider.providerLabel,
                                      baseUrl: provider.baseUrl,
                                      model,
                                      apiKey: "",
                                      enabled: provider.enabled,
                                    })
                                  }
                                >
                                  {model}
                                </button>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
              {!registry?.providers.length && (
                <div className="ai-provider-empty">
                  <KeyRound size={24} />
                  <h4>No AI services added yet</h4>
                  <p>
                    After adding an OpenAI-compatible service, you can choose a
                    model and set it as the default grading service.
                  </p>
                  <button
                    className="secondary-button"
                    onClick={() => setDraft(emptyDraft())}
                  >
                    <Plus size={14} /> Add your first service
                  </button>
                </div>
              )}
            </div>
            {draft && (
              <section className="ai-provider-editor">
                <div className="provider-editor-head">
                  <div>
                    <h4>{draft.id ? "Edit AI service" : "Add AI service"}</h4>
                  </div>
                  <button
                    className="text-action"
                    onClick={() => setDraft(null)}
                    disabled={saving}
                  >
                    Cancel
                  </button>
                </div>
                <div className="provider-security-note">
                  <LockKeyhole size={15} />
                  <span>
                    The key is written only to the macOS Keychain. When editing,
                    leave it blank to keep the existing key; a new service must
                    have a key.
                  </span>
                </div>
                <div className="provider-form-grid">
                  <label>
                    Service name
                    <input
                      value={draft.providerLabel}
                      onChange={event =>
                        setDraft(
                          current =>
                            current && {
                              ...current,
                              providerLabel: event.target.value,
                            }
                        )
                      }
                      placeholder="For example: my OpenAI-compatible service"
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
                      placeholder="The model identifier from the provider; can be chosen from the connection test results"
                    />
                  </label>
                  <label className="span-two">
                    HTTPS API base address
                    <input
                      value={draft.baseUrl}
                      onChange={event =>
                        setDraft(
                          current =>
                            current && {
                              ...current,
                              baseUrl: event.target.value,
                            }
                        )
                      }
                      placeholder="https://api.example.com/v1"
                    />
                  </label>
                  <label className="span-two">
                    {draft.id ? "Update API key (optional)" : "API key"}
                    <input
                      type="password"
                      value={draft.apiKey}
                      onChange={event =>
                        setDraft(
                          current =>
                            current && {
                              ...current,
                              apiKey: event.target.value,
                            }
                        )
                      }
                      placeholder={
                        draft.id
                          ? "Leave blank to keep the existing key"
                          : "Only this input is used to write to the Keychain"
                      }
                      autoComplete="new-password"
                    />
                  </label>
                  <label className="enabled-check">
                    <input
                      type="checkbox"
                      checked={draft.enabled}
                      onChange={event =>
                        setDraft(
                          current =>
                            current && {
                              ...current,
                              enabled: event.target.checked,
                            }
                        )
                      }
                    />{" "}
                    <span>Enable this service for selection when grading</span>
                  </label>
                </div>
                <div className="provider-editor-actions">
                  <button
                    className="secondary-button"
                    onClick={() => setDraft(null)}
                    disabled={saving}
                  >
                    Cancel
                  </button>
                  <button
                    className="primary-button"
                    onClick={() => void save()}
                    disabled={saving}
                  >
                    <CheckCircle2 size={15} />{" "}
                    {saving ? "Saving securely…" : "Save service securely"}
                  </button>
                </div>
              </section>
            )}
            <section className="per-request-boundary">
              <LockKeyhole size={16} />
              <div>
                <strong>Per-use authorization still applies</strong>
                <p>
                  {registry?.message} Saving or setting as default never uploads
                  questions, answers, handwriting or attachments; real AI
                  grading first shows what will be sent this time and asks you
                  to click confirm.
                </p>
              </div>
            </section>
          </>
        )}
      </div>
    </>
  );
}
