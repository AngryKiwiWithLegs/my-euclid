/**
 * Euclid Archive: AI service settings organize config into reviewable provider cards.
 * Users maintain providers, models and keys themselves; the interface only receives redacted state, and real requests still need authorization each time.
 */
import { t, translateMessage } from "@/lib/i18n";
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
import { api, isDesktop, toUserMessage } from "@/lib/api";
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
      notify(toUserMessage(error, t("AI service settings weren't saved.")));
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
        ? t(
            "AI service config updated; the key stays in the system's secure storage."
          )
        : t(
            "AI service saved securely; no training material has been sent yet."
          )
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
          ? t(
              "{0} connected successfully: {1}",
              provider.providerLabel,
              translateMessage(result.message)
            )
          : t(
              "{0} test failed: {1}",
              provider.providerLabel,
              translateMessage(result.message)
            )
      );
    } catch (error) {
      notify(toUserMessage(error, t("Service connection test failed.")));
    } finally {
      setTestingId(null);
    }
  };
  return (
    <>
      <Toolbar
        title={t("AI services")}
        subtitle={t("Your own providers, models and keys")}
      />
      <div className="view-shell ai-services-view">
        <section className="ai-services-intro">
          <div className="ai-intro-icon">
            <ShieldCheck size={22} />
          </div>
          <div>
            <h4>{t("A secure multi-provider workbench")}</h4>
            <p>
              {t(
                "Add any OpenAI-compatible HTTPS service, choose a default provider, and confirm each real grading separately. Keys are never shown, never written to SQLite and never included in local backup packages."
              )}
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
                <LockKeyhole size={14} /> {t("macOS Keychain")}
              </>
            ) : (
              <>
                <CircleAlert size={14} /> {t("Keychain unavailable")}
              </>
            )}
          </span>
        </section>
        {!registry?.secureStorageAvailable ? (
          <section className="ai-services-unavailable">
            <CircleAlert size={20} />
            <div>
              <strong>{t("This device can't save AI service keys")}</strong>
              <p>
                {t(
                  "This feature is enabled only on macOS, when the system Keychain is available. It never falls back to plaintext config."
                )}
              </p>
            </div>
          </section>
        ) : (
          <>
            <section className="ai-provider-toolbar">
              <div>
                <h4>
                  {t("{0} saved services", registry?.providers.length ?? 0)}
                </h4>
              </div>
              <button
                className="primary-button"
                disabled={saving}
                onClick={() => setDraft(emptyDraft())}
              >
                <Plus size={15} /> {t("Add service")}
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
                          <Star size={12} /> {t("Default")}
                        </span>
                      )}
                    </div>
                    <dl>
                      <div>
                        <dt>{t("Endpoint")}</dt>
                        <dd>{provider.baseUrl}</dd>
                      </div>
                      <div>
                        <dt>{t("Status")}</dt>
                        <dd>
                          {provider.enabled ? t("Enabled") : t("Disabled")}
                        </dd>
                      </div>
                      <div>
                        <dt>{t("Key")}</dt>
                        <dd>{t("Only in the Keychain")}</dd>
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
                          ? t("Testing…")
                          : t("Test connection")}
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
                              ? t(
                                  "Service disabled; it won't be set as default."
                                )
                              : t("Service enabled.")
                          )
                        }
                      >
                        <Power size={14} />{" "}
                        {provider.enabled ? t("Disable") : t("Enable")}
                      </button>
                      <button
                        type="button"
                        className="text-action"
                        disabled={saving}
                        onClick={() => edit(provider)}
                      >
                        <Pencil size={14} /> {t("Edit")}
                      </button>
                      {!provider.isDefault && (
                        <button
                          type="button"
                          className="text-action"
                          disabled={!provider.enabled || saving}
                          onClick={() =>
                            void mutate(
                              () => api().ai.setDefaultProvider(provider.id),
                              t("Default AI service switched.")
                            )
                          }
                        >
                          <Star size={14} /> {t("Set as default")}
                        </button>
                      )}
                      <button
                        type="button"
                        className="text-action destructive"
                        disabled={saving}
                        onClick={() => {
                          if (
                            window.confirm(
                              t(
                                "Remove “{0}” and its key in the system's secure storage?",
                                provider.providerLabel
                              )
                            )
                          )
                            void mutate(
                              () => api().ai.removeProvider(provider.id),
                              t("AI service and its key removed.")
                            );
                        }}
                      >
                        <Trash2 size={14} /> {t("Delete")}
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
                              ? t("Connected · {0} ms", result.latencyMs)
                              : t("Connection failed")}
                          </strong>
                          <p>{translateMessage(result.message)}</p>
                        </div>
                        {result.ok && result.models.length > 0 && (
                          <>
                            <small>
                              <ListChecks size={13} />{" "}
                              {t(
                                "Choose a discovered model to open the edit form"
                              )}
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
                  <h4>{t("No AI services added yet")}</h4>
                  <p>
                    {t(
                      "After adding an OpenAI-compatible service, you can choose a model and set it as the default grading service."
                    )}
                  </p>
                  <button
                    className="secondary-button"
                    onClick={() => setDraft(emptyDraft())}
                  >
                    <Plus size={14} /> {t("Add your first service")}
                  </button>
                </div>
              )}
            </div>
            {draft && (
              <section className="ai-provider-editor">
                <div className="provider-editor-head">
                  <div>
                    <h4>
                      {draft.id ? t("Edit AI service") : t("Add AI service")}
                    </h4>
                  </div>
                  <button
                    className="text-action"
                    onClick={() => setDraft(null)}
                    disabled={saving}
                  >
                    {t("Cancel")}
                  </button>
                </div>
                <div className="provider-security-note">
                  <LockKeyhole size={15} />
                  <span>
                    {t(
                      "The key is written only to the macOS Keychain. When editing, leave it blank to keep the existing key; a new service must have a key."
                    )}
                  </span>
                </div>
                <div className="provider-form-grid">
                  <label>
                    {t("Service name")}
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
                      placeholder={t(
                        "For example: my OpenAI-compatible service"
                      )}
                    />
                  </label>
                  <label>
                    {t("Model identifier")}
                    <input
                      value={draft.model}
                      onChange={event =>
                        setDraft(
                          current =>
                            current && { ...current, model: event.target.value }
                        )
                      }
                      placeholder={t(
                        "The model identifier from the provider; can be chosen from the connection test results"
                      )}
                    />
                  </label>
                  <label className="span-two">
                    {t("HTTPS API base address")}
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
                    {draft.id ? t("Update API key (optional)") : t("API key")}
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
                          ? t("Leave blank to keep the existing key")
                          : t(
                              "Only this input is used to write to the Keychain"
                            )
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
                    <span>
                      {t("Enable this service for selection when grading")}
                    </span>
                  </label>
                </div>
                <div className="provider-editor-actions">
                  <button
                    className="secondary-button"
                    onClick={() => setDraft(null)}
                    disabled={saving}
                  >
                    {t("Cancel")}
                  </button>
                  <button
                    className="primary-button"
                    onClick={() => void save()}
                    disabled={saving}
                  >
                    <CheckCircle2 size={15} />{" "}
                    {saving
                      ? t("Saving securely…")
                      : t("Save service securely")}
                  </button>
                </div>
              </section>
            )}
            <section className="per-request-boundary">
              <LockKeyhole size={16} />
              <div>
                <strong>{t("Per-use authorization still applies")}</strong>
                <p>
                  {t(
                    "{0} Saving or setting as default never uploads questions, answers, handwriting or attachments; real AI grading first shows what will be sent this time and asks you to click confirm.",
                    translateMessage(registry?.message ?? "")
                  )}
                </p>
              </div>
            </section>
          </>
        )}
      </div>
    </>
  );
}
