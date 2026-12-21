export const MENU_IMAGES_BUCKET = "menu-images";

const PUBLIC_OBJECT_PREFIX = `/storage/v1/object/public/${MENU_IMAGES_BUCKET}/`;

/**
 * Extracts the bucket-relative object path from a Supabase public Storage URL
 * belonging to the configured Supabase project, or returns null otherwise.
 */
export function extractLogoStoragePath(
  url: string,
  supabaseUrl: string
): string | null {
  try {
    const target = new URL(url);
    const base = new URL(supabaseUrl);

    if (target.origin !== base.origin) {
      return null;
    }

    if (!target.pathname.startsWith(PUBLIC_OBJECT_PREFIX)) {
      return null;
    }

    const rawPath = target.pathname.slice(PUBLIC_OBJECT_PREFIX.length);
    const decoded = decodeURIComponent(rawPath);

    if (!decoded || decoded.includes("..")) {
      return null;
    }

    return decoded;
  } catch {
    return null;
  }
}
