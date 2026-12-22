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

  it("opens the section of the current page", () => {
    expect(findActiveGroupHeading("/admin/messages")).toBe("Academy");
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

  it("sums a group's badges for its collapsed heading", () => {
    const badges = { "/admin/messages": 4 };
    expect(academy && groupBadgeCount(academy, badges)).toBe(4);
    expect(services && groupBadgeCount(services, badges)).toBe(0);
  });
});
