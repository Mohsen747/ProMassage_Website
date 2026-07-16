import { revalidatePath } from "next/cache";

// Re-render the public academy pages that read course data from the DB, so admin
// changes surface instantly without a redeploy (item 5). The app-route patterns
// with type "page" cover every [locale] value (en/fr/fa) and every [slug].
export function revalidateAcademy(): void {
  revalidatePath("/[locale]/academy", "page");
  revalidatePath("/[locale]/academy/programs", "page");
  revalidatePath("/[locale]/academy/[slug]", "page");
  revalidatePath("/[locale]/enroll", "page");
}
