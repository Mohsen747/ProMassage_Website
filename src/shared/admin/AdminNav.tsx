"use client";

import { Link, usePathname } from "@/i18n/navigation";
import SignOutButton from "@/shared/auth/SignOutButton";

// Shared sidebar navigation for every /admin/* page. Lives in `shared/` because
// the /admin shell spans every module; it holds hrefs and labels only and imports
// nothing from `modules/` (CONTRIBUTING.md §15). Client component solely for
// usePathname, which next-intl returns locale-stripped so it compares cleanly
// against the bare hrefs below.

interface AdminNavLink {
  href: string;
  label: string;
}

interface AdminNavGroup {
  heading: string;
  links: readonly AdminNavLink[];
}

const NAV_GROUPS: readonly AdminNavGroup[] = [
  {
    heading: "Overview",
    links: [{ href: "/admin", label: "Dashboard" }],
  },
  {
    heading: "Academy",
    links: [
      { href: "/admin/courses", label: "Courses" },
      { href: "/admin/students", label: "Students" },
      { href: "/admin/enrollments", label: "Enrollments" },
      { href: "/admin/payments", label: "Payments" },
      { href: "/admin/waitlist", label: "Waitlist" },
      { href: "/admin/messages", label: "Messages" },
    ],
  },
  {
    heading: "Services",
    links: [
      { href: "/admin/clinic/appointments", label: "Day sheet" },
      { href: "/admin/clinic/payments", label: "Clinic payments" },
      { href: "/admin/clinic/practitioners", label: "Therapists" },
      { href: "/admin/health-forms", label: "Health forms" },
    ],
  },
];

export default function AdminNav() {
  const pathname = usePathname();

  const isActive = (href: string): boolean =>
    href === "/admin"
      ? pathname === "/admin"
      : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <div className="space-y-5">
        {NAV_GROUPS.map((group) => {
          const headingId = `admin-nav-${group.heading.toLowerCase()}`;
          return (
            <div key={group.heading}>
              <p
                id={headingId}
                className="px-2 pb-3 text-xs font-semibold uppercase tracking-[0.2em] text-brand-spa"
              >
                {group.heading}
              </p>
              <ul aria-labelledby={headingId} className="space-y-1">
                {group.links.map((link) => {
                  const active = isActive(link.href);
                  return (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        aria-current={active ? "page" : undefined}
                        className={`block rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                          active
                            ? "bg-brand-100 text-brand-700"
                            : "text-stone-600 hover:bg-stone-50 hover:text-stone-900"
                        }`}
                      >
                        {link.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
      <div className="mt-4 border-t border-stone-100 pt-4">
        <SignOutButton className="w-full rounded-md px-3 py-2 text-left text-sm font-medium text-stone-500 transition-colors hover:bg-stone-50 hover:text-stone-900" />
      </div>
    </nav>
  );
}
