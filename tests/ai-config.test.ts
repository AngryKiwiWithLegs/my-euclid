import { describe, expect, it } from "vitest";
import { validateConfig } from "../electron/ai-config.js";
import type { AiProviderConfigInput } from "../electron/types.js";

const config = (
  overrides: Partial<AiProviderConfigInput> = {}
): AiProviderConfigInput => ({
  providerLabel: "My service",
  baseUrl: "https://api.example.com/v1/",
  model: "test-model",
  apiKey: "sk-test",
  enabled: true,
  ...overrides,
});

describe("validateConfig", () => {
  it("normalizes HTTPS addresses and strips the trailing slash", () => {
    const result = validateConfig(config(), true);
    expect(result.baseUrl).toBe("https://api.example.com/v1");
    expect(result.apiKey).toBe("sk-test");
    expect(result.enabled).toBe(true);
  });

  it("rejects non-HTTPS addresses", () => {
    expect(() =>
      validateConfig(config({ baseUrl: "http://api.example.com" }), true)
    ).toThrow("HTTPS");
  });

  it("rejects invalid addresses and addresses carrying account information", () => {
    expect(() =>
      validateConfig(config({ baseUrl: "not-a-url" }), true)
    ).toThrow();
    expect(() =>
      validateConfig(
        config({ baseUrl: "https://user:pass@api.example.com" }),
        true
      )
    ).toThrow("account information");
  });

  it("requires a key for a new service; when editing, leaving it blank keeps the old key", () => {
    expect(() => validateConfig(config({ apiKey: "  " }), true)).toThrow();
    const kept = validateConfig(config({ apiKey: "" }), false);
    expect(kept.apiKey).toBe("");
  });

  it("rejects an empty name or model, and accepts an omittable key", () => {
    expect(() =>
      validateConfig(config({ providerLabel: "  " }), true)
    ).toThrow();
    expect(() => validateConfig(config({ model: "" }), true)).toThrow();
    const noKey = validateConfig(config({ apiKey: undefined }), false);
    expect(noKey.apiKey).toBe("");
  });
});
