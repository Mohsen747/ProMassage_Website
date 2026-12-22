import { describe, it, expect } from "vitest";
import { buildAnswerSections, pickText } from "@/modules/health/services/healthFormDisplay";
import { renderQrSvg } from "@/modules/health/server/qr/qrCode";

// Admin display of stored answers, label selection, and the QR wrapper.

describe("pickText", () => {
  it("uses Persian only on fa pages", () => {
    const text = { en: "Neck", fa: "گردن" };
    expect(pickText(text, "fa")).toBe("گردن");
    expect(pickText(text, "fr")).toBe("Neck");
    expect(pickText(text, "en")).toBe("Neck");
  });
});

describe("buildAnswerSections", () => {
  it("resolves option values to English labels and skips identity fields", () => {
    const sections = buildAnswerSections({
      firstName: "Ada",
      painAreas: ["neck", "lowerBack"],
      pressurePreference: "firm",
      pregnant: "no",
    });
    const rows = sections.flatMap((section) => section.rows);
    expect(rows.find((row) => row.fieldId === "painAreas")?.value).toBe("Neck, Lower back");
    expect(rows.find((row) => row.fieldId === "pressurePreference")?.value).toBe("Firm");
    expect(rows.find((row) => row.fieldId === "firstName")).toBeUndefined();
    expect(rows.find((row) => row.fieldId === "medications")?.value).toBe("—");
    expect(rows.find((row) => row.fieldId === "pregnancyWeeks")).toBeUndefined();
  });

  it("keeps answers from an older form version visible", () => {
    const sections = buildAnswerSections({ retiredQuestion: "old answer" });
    const other = sections.find((section) => section.title.startsWith("Other answers"));
    expect(other?.rows).toEqual([{ fieldId: "retiredQuestion", label: "retiredQuestion", value: "old answer" }]);
  });
});

describe("renderQrSvg", () => {
  it("returns an SVG for the form URL", async () => {
    const svg = await renderQrSvg("https://www.example.test/fa/health-form");
    expect(svg).toContain("<svg");
    expect(svg).toContain("</svg>");
  });
});
