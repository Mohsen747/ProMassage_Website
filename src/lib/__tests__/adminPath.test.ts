import { describe, it, expect } from "vitest";
import { isAdminPath } from "@/lib/adminPath";

describe("isAdminPath", () => {
  it("matches the admin root and every page under it", () => {
    expect(isAdminPath("/admin")).toBe(true);
    expect(isAdminPath("/admin/messages")).toBe(true);
    expect(isAdminPath("/admin/clinic/practitioners/abc")).toBe(true);
  });

  it("does not match public pages that merely start with the same letters", () => {
    expect(isAdminPath("/")).toBe(false);
    expect(isAdminPath("/administration")).toBe(false);
    expect(isAdminPath("/contact")).toBe(false);
  });
});
