import { describe, it, expect } from "vitest";
import {
  ADMIN_NAV_GROUPS,
  badgeCountFor,
  findActiveGroupHeading,
  groupBadgeCount,
  isAdminLinkActive,
} from "@/shared/admin/adminNavConfig";

const academy = ADMIN_NAV_GROUPS.find((group) => group.heading === "Academy");
const services = ADMIN_NAV_GROUPS.find((group) => group.heading === "Services");

describe("admin sidebar", () => {
  it("makes Academy and Services collapsible and keeps Overview fixed", () => {
    expect(academy?.collapsible).toBe(true);
    expect(services?.collapsible).toBe(true);
    expect(ADMIN_NAV_GROUPS.find((group) => group.heading === "Overview")?.collapsible).toBe(false);
  });

  it("puts Messages at the top level, right under Dashboard and in no group", () => {
    const overview = ADMIN_NAV_GROUPS.find((group) => group.heading === "Overview");
    expect(overview?.collapsible).toBe(false);
    expect(overview?.links.map((link) => link.label)).toEqual(["Dashboard", "Messages"]);
    const collapsibleHrefs = ADMIN_NAV_GROUPS.filter((group) => group.collapsible).flatMap((group) =>
      group.links.map((link) => link.href)
    );
    expect(collapsibleHrefs).not.toContain("/admin/messages");
  });

  it("opens the section of the current page", () => {
    expect(findActiveGroupHeading("/admin/messages")).toBeNull();
    expect(findActiveGroupHeading("/admin/messages/m1")).toBeNull();
    expect(findActiveGroupHeading("/admin/waitlist")).toBe("Academy");
    expect(findActiveGroupHeading("/admin/courses/c1/intakes")).toBe("Academy");
    expect(findActiveGroupHeading("/admin/clinic/practitioners/p1")).toBe("Services");
    expect(findActiveGroupHeading("/admin/health-forms/qr")).toBe("Services");
    expect(findActiveGroupHeading("/admin")).toBeNull();
  });

  it("marks the dashboard active only on /admin itself", () => {
    expect(isAdminLinkActive("/admin", "/admin")).toBe(true);
    expect(isAdminLinkActive("/admin", "/admin/messages")).toBe(false);
    expect(isAdminLinkActive("/admin/payments", "/admin/payments-export")).toBe(false);
  });

  it("hides zero or invalid badge counts", () => {
    expect(badgeCountFor("/admin/messages", { "/admin/messages": 0 })).toBe(0);
    expect(badgeCountFor("/admin/messages", { "/admin/messages": -2 })).toBe(0);
    expect(badgeCountFor("/admin/messages", {})).toBe(0);
    expect(badgeCountFor("/admin/messages", { "/admin/messages": 3 })).toBe(3);
  });

  it("keeps the unread badge off the collapsible group headings", () => {
    // Messages is always visible, so its count is never folded into a group.
    const badges = { "/admin/messages": 4 };
    expect(academy && groupBadgeCount(academy, badges)).toBe(0);
    expect(services && groupBadgeCount(services, badges)).toBe(0);
  });

  it("still sums badges inside a group for its collapsed heading", () => {
    const badges = { "/admin/waitlist": 2, "/admin/courses": 1 };
    expect(academy && groupBadgeCount(academy, badges)).toBe(3);
  });
});
