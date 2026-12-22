"use client";

import { useEffect, useState } from "react";
import { usePathname } from "@/i18n/navigation";
import SignOutButton from "@/shared/auth/SignOutButton";
import AdminNavSection from "@/shared/admin/AdminNavSection";
import {
  ADMIN_NAV_GROUPS,
  findActiveGroupHeading,
  type AdminNavBadges,
} from "@/shared/admin/adminNavConfig";

interface AdminNavProps {
  /** Badge counts by href, computed by the admin layout on the server. */
  badges?: AdminNavBadges;
}

const NO_BADGES: AdminNavBadges = {};

// Shared sidebar for every /admin/* page. Lives in `shared/` because the admin
// shell spans every module; counts arrive as props so nothing here imports a
// module (CONTRIBUTING.md §15). "Academy" and "Services" collapse; the group of
// the current page starts open and re-opens when navigating into it.
export default function AdminNav({ badges = NO_BADGES }: AdminNavProps) {
  const pathname = usePathname();
  const activeHeading = findActiveGroupHeading(pathname);
  const [openGroups, setOpenGroups] = useState<ReadonlySet<string>>(
    () => new Set(activeHeading ? [activeHeading] : [])
  );

  useEffect(() => {
    if (!activeHeading) return;
    setOpenGroups((current) =>
      current.has(activeHeading) ? current : new Set(Array.from(current).concat(activeHeading))
    );
  }, [activeHeading]);

  function toggle(heading: string): void {
    setOpenGroups((current) => {
      const next = new Set(current);
      if (next.has(heading)) next.delete(heading);
      else next.add(heading);
      return next;
    });
  }

  return (
    <nav aria-label="Admin" className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <div className="space-y-4">
        {ADMIN_NAV_GROUPS.map((group) => (
          <AdminNavSection
            key={group.heading}
            group={group}
            pathname={pathname}
            badges={badges}
            open={!group.collapsible || openGroups.has(group.heading)}
            onToggle={() => toggle(group.heading)}
          />
        ))}
      </div>
      <div className="mt-4 border-t border-stone-100 pt-4">
        <SignOutButton className="w-full rounded-md px-3 py-2 text-left text-sm font-medium text-stone-500 transition-colors hover:bg-stone-50 hover:text-stone-900" />
      </div>
    </nav>
  );
}
