// Sidebar structure and pure helpers for the /admin navigation. Kept free of
// React so the open/active/badge rules can be unit-tested. Holds hrefs and
// labels only and imports nothing from `modules/` (CONTRIBUTING.md §15).

export interface AdminNavLink {
  href: string;
  label: string;
}

export interface AdminNavGroup {
  heading: string;
  /** Collapsible groups get a toggle button; the rest are always open. */
  collapsible: boolean;
  links: readonly AdminNavLink[];
}

/** Counts shown as a red badge next to a link, keyed by the link's href. */
export type AdminNavBadges = Readonly<Record<string, number>>;

export const ADMIN_NAV_GROUPS: readonly AdminNavGroup[] = [
  {
    heading: "Overview",
    collapsible: false,
    // Messages serves both the academy and the clinic, so it sits at the top
    // level and its unread badge stays visible when both groups are collapsed.
    links: [
      { href: "/admin", label: "Dashboard" },
      { href: "/admin/messages", label: "Messages" },
    ],
  },
  {
    heading: "Academy",
    collapsible: true,
    links: [
      { href: "/admin/courses", label: "Courses" },
      { href: "/admin/students", label: "Students" },
      { href: "/admin/enrollments", label: "Enrollments" },
      { href: "/admin/payments", label: "Payments" },
      { href: "/admin/waitlist", label: "Waitlist" },
    ],
  },
  {
    heading: "Services",
    collapsible: true,
    links: [
      { href: "/admin/clinic/appointments", label: "Day sheet" },
      { href: "/admin/clinic/payments", label: "Clinic payments" },
      { href: "/admin/clinic/practitioners", label: "Therapists" },
      { href: "/admin/health-forms", label: "Health forms" },
    ],
  },
];

/** `pathname` must be locale-stripped (next-intl's usePathname already is). */
export function isAdminLinkActive(href: string, pathname: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Heading of the collapsible group holding the current page, if any. */
export function findActiveGroupHeading(
  pathname: string,
  groups: readonly AdminNavGroup[] = ADMIN_NAV_GROUPS
): string | null {
  const group = groups.find(
    (candidate) =>
      candidate.collapsible && candidate.links.some((link) => isAdminLinkActive(link.href, pathname))
  );
  return group?.heading ?? null;
}

/** A link's badge count; negatives and non-numbers count as zero. */
export function badgeCountFor(href: string, badges: AdminNavBadges): number {
  const count = badges[href];
  return typeof count === "number" && count > 0 ? Math.floor(count) : 0;
}

/** Sum of the badges inside a group (shown on its heading while collapsed). */
export function groupBadgeCount(group: AdminNavGroup, badges: AdminNavBadges): number {
  return group.links.reduce((total, link) => total + badgeCountFor(link.href, badges), 0);
}
