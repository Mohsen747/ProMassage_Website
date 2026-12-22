import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Launch guard: the public health form stays closed until HEALTH_FORM_ENABLED
// is "true". While closed, a submission is refused before validation, storage,
// rate limiting or email.

vi.mock("next/headers", () => ({ headers: () => ({ get: () => null }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next-intl/server", () => ({
  getLocale: vi.fn(async () => "en"),
  getTranslations: vi.fn(async () => (key: string) => key),
}));
vi.mock("@/shared/auth/session", () => ({ requireRole: vi.fn() }));
vi.mock("@/modules/health/services/healthFormService", () => ({
  submitHealthForm: vi.fn(),
  markReviewed: vi.fn(),
}));

import * as healthFormService from "@/modules/health/services/healthFormService";
import { isHealthFormEnabled } from "@/modules/health/config/launchFlag";
import { submitHealthFormAction } from "@/modules/health/server/actions/healthFormActions";

describe("isHealthFormEnabled", () => {
  it.each([
    [{ HEALTH_FORM_ENABLED: "true", NODE_ENV: "production" }, true],
    [{ HEALTH_FORM_ENABLED: " TRUE ", NODE_ENV: "production" }, true],
    [{ HEALTH_FORM_ENABLED: "false", NODE_ENV: "development" }, false],
    [{ HEALTH_FORM_ENABLED: "yes", NODE_ENV: "production" }, false],
    [{ HEALTH_FORM_ENABLED: "1", NODE_ENV: "production" }, false],
    [{ NODE_ENV: "production" }, false],
    [{ NODE_ENV: "test" }, false],
    [{ NODE_ENV: "development" }, true],
  ])("%j → %s", (env, expected) => {
    expect(isHealthFormEnabled(env)).toBe(expected);
  });
});

describe("submitHealthFormAction while the form is closed", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("refuses without validating or storing anything when the flag is unset in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("HEALTH_FORM_ENABLED", "");
    const result = await submitHealthFormAction({ firstName: "Ada", hp_website: "", formElapsedMs: 9000 });
    expect(result).toEqual({ ok: false, error: "The health form is not available yet.", code: "HEALTH_FORM_CLOSED" });
    expect(healthFormService.submitHealthForm).not.toHaveBeenCalled();
  });

  it("refuses when the flag is explicitly false", async () => {
    vi.stubEnv("HEALTH_FORM_ENABLED", "false");
    const result = await submitHealthFormAction({});
    expect(result.ok === false && result.code).toBe("HEALTH_FORM_CLOSED");
    expect(healthFormService.submitHealthForm).not.toHaveBeenCalled();
  });
});
