"use client";

import type { ReactNode } from "react";
import { usePathname } from "@/i18n/navigation";
import { isAdminPath } from "@/lib/adminPath";

interface SiteChromeProps {
  header: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}

// Wraps every page in the public site chrome: the fixed header (Navbar + top
// bar) with its matching top padding, and the footer. /admin pages have their
// own sidebar shell, so they get neither. `usePathname` from next-intl is
// locale-stripped (/fr/admin → /admin). Header and footer arrive as rendered
// elements, so the server-component footer stays a server component.
export default function SiteChrome({ header, footer, children }: SiteChromeProps) {
  const pathname = usePathname();

  if (isAdminPath(pathname)) {
    return <main>{children}</main>;
  }

  return (
    <>
      {header}
      <main className="pt-[7.25rem] md:pt-[8rem]">{children}</main>
      {footer}
    </>
  );
}
