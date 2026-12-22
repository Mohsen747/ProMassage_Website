"use client";

import type { ReactNode } from "react";
import { usePathname } from "@/i18n/navigation";
import { isAdminPath } from "@/lib/adminPath";

interface SiteHeaderShellProps {
  header: ReactNode;
  children: ReactNode;
}

// Wraps every page in the public site header (fixed Navbar + top bar) and the
// matching top padding. /admin pages have their own sidebar, so they get
// neither. `usePathname` from next-intl is locale-stripped (/fr/admin → /admin).
export default function SiteHeaderShell({ header, children }: SiteHeaderShellProps) {
  const pathname = usePathname();

  if (isAdminPath(pathname)) {
    return <main>{children}</main>;
  }

  return (
    <>
      {header}
      <main className="pt-[7.25rem] md:pt-[8rem]">{children}</main>
    </>
  );
}
