const ADMIN_PATH = "/admin";

/** True for /admin and anything under it. `pathname` must be locale-stripped. */
export function isAdminPath(pathname: string): boolean {
  return pathname === ADMIN_PATH || pathname.startsWith(`${ADMIN_PATH}/`);
}
