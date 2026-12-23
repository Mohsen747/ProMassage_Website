import { describe, it, expect, vi, afterEach } from "vitest";
import { EMAIL_LOGO_PATH, renderEmailLayout } from "@/modules/marketing/templates/emailLayout";

// Every email shares the branded shell: absolute logo URL, wordmark, brand colors.

const ARGS = { locale: "en" as const, eyebrow: "ProMassage Clinic", heading: "Hello", blocks: [], footer: "Footer" };

afterEach(() => vi.unstubAllEnvs());

describe("branded email layout", () => {
  it("shows the logo from an absolute URL on the site", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://www.promassages.ca/");
    const html = renderEmailLayout(ARGS);
    expect(html).toContain(`src="https://www.promassages.ca${EMAIL_LOGO_PATH}"`);
    expect(html).toContain('alt="ProMassage"');
  });

  it("uses the brand colors", () => {
    const html = renderEmailLayout({ ...ARGS, button: { label: "Open", url: "https://x.test" } });
    expect(html).toContain("#06B13D");
    expect(html).toContain("background:#4E6F5C");
    expect(html).toContain("#EEF4EB");
  });

  it("keeps the wordmark left-to-right inside a Persian email", () => {
    const html = renderEmailLayout({ ...ARGS, locale: "fa" });
    expect(html).toContain('dir="rtl"');
    expect(html).toMatch(/dir="ltr">ProMassage</);
  });
});
