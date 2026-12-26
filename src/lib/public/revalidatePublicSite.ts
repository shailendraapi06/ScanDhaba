import { revalidatePath } from "next/cache";

/**
 * Revalidates the public website routes (/ and /menu) after an admin write.
 * Never throws so an admin save never fails because of revalidation.
 */
export function revalidatePublicSite(): void {
  for (const path of ["/", "/menu", "/sitemap.xml"]) {
    try {
      revalidatePath(path);
    } catch {
      // Never fail an admin save due to revalidation.
    }
  }
}
