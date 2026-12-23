"use client";

import { Link } from "@/i18n/navigation";
import AdminNavBadge from "@/shared/admin/AdminNavBadge";
import {
  badgeCountFor,
  groupBadgeCount,
  isAdminLinkActive,
  type AdminNavBadges,
  type AdminNavGroup,
} from "@/shared/admin/adminNavConfig";

interface AdminNavSectionProps {
  group: AdminNavGroup;
  pathname: string;
  badges: AdminNavBadges;
  open: boolean;
  onToggle: () => void;
}

const BADGE_LABEL = "unread";

// One sidebar group. Collapsible groups render their heading as a toggle button
// (full-width tap target for mobile); a closed group shows the sum of its
// links' badges on the heading so nothing unread is hidden.
export default function AdminNavSection({
  group,
  pathname,
  badges,
  open,
  onToggle,
}: AdminNavSectionProps) {
  const slug = group.heading.toLowerCase();
  const headingId = `admin-nav-${slug}`;
  const listId = `admin-nav-${slug}-links`;
  const headingClass =
    "text-xs font-semibold uppercase tracking-[0.2em] text-brand-spa";

  return (
    <div>
      {group.collapsible ? (
        <button
          type="button"
          id={headingId}
          aria-expanded={open}
          aria-controls={listId}
          onClick={onToggle}
          className="flex w-full items-center gap-2 rounded-md px-2 py-2.5 text-start transition-colors hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            width={14}
            height={14}
            className={`h-3.5 w-3.5 shrink-0 text-brand-spa transition-transform duration-200 rtl:-scale-x-100 ${open ? "rotate-90" : ""}`}
          >
            <path d="M7 5l6 5-6 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className={headingClass}>{group.heading}</span>
          {open ? null : (
            <AdminNavBadge count={groupBadgeCount(group, badges)} label={BADGE_LABEL} />
          )}
        </button>
      ) : (
        <p id={headingId} className={`px-2 pb-3 ${headingClass}`}>
          {group.heading}
        </p>
      )}

      <ul
        id={listId}
        aria-labelledby={headingId}
        hidden={!open}
        className={`space-y-1 ${group.collapsible ? "mt-1" : ""}`}
      >
        {group.links.map((link) => {
          const active = isAdminLinkActive(link.href, pathname);
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-brand-100 text-brand-700"
                    : "text-stone-600 hover:bg-stone-50 hover:text-stone-900"
                }`}
              >
                <span>{link.label}</span>
                <AdminNavBadge count={badgeCountFor(link.href, badges)} label={BADGE_LABEL} />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
