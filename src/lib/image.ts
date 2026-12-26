export const MENU_IMAGES_BUCKET = "menu-images";

const PUBLIC_OBJECT_PREFIX = `/storage/v1/object/public/${MENU_IMAGES_BUCKET}/`;

const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const MAX_LONG_SIDE_PX = 800;
const TARGET_BYTES = 150 * 1024; // 150 KB target
const HARD_MAX_BYTES = 1024 * 1024; // 1 MB hard limit
const MAX_INPUT_BYTES = 15 * 1024 * 1024; // 15 MB sanity guard before decoding

/**
 * Extracts the bucket-relative object path from a Supabase public Storage URL
 * belonging to the configured Supabase project, or returns null otherwise.
 */
export function extractMenuImageStoragePath(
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

function canvasToWebpBlob(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/webp", quality);
  });
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read this image. Please try another file."));
    };
    img.src = objectUrl;
  });
}

export interface CompressImageOptions {
  maxLongSidePx?: number;
  targetBytes?: number;
  hardMaxBytes?: number;
  fallbackLongSidePx?: number;
}

/**
 * Validates, resizes (default max 800px on the longest side, no upscaling), and
 * compresses an image to WebP (default target under 150 KB, hard limit 1 MB)
 * using the browser canvas.
 */
export async function compressMenuImageToWebp(
  file: File,
  options?: CompressImageOptions
): Promise<Blob> {
  const maxLongSidePx = options?.maxLongSidePx ?? MAX_LONG_SIDE_PX;
  const targetBytes = options?.targetBytes ?? TARGET_BYTES;
  const hardMaxBytes = options?.hardMaxBytes ?? HARD_MAX_BYTES;
  const fallbackLongSidePx = options?.fallbackLongSidePx ?? 600;

  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Please choose a PNG, JPEG, or WebP image.");
  }

  if (file.size > MAX_INPUT_BYTES) {
    throw new Error("This image is too large. Please pick a file under 15 MB.");
  }

  const img = await loadImageElement(file);
  const longestSide = Math.max(img.naturalWidth, img.naturalHeight);
  const scale = longestSide > maxLongSidePx ? maxLongSidePx / longestSide : 1;
  const targetWidth = Math.max(1, Math.round(img.naturalWidth * scale));
  const targetHeight = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Image processing is not supported in this browser.");
  }

  ctx.clearRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const qualities = [0.82, 0.72, 0.6, 0.48, 0.38];
  let bestBlob: Blob | null = null;

  for (const quality of qualities) {
    const blob = await canvasToWebpBlob(canvas, quality);
    if (!blob || blob.type !== "image/webp") {
      throw new Error(
        "Your browser could not convert this image to WebP. Please try Chrome, Edge, or Safari."
      );
    }
    bestBlob = blob;
    if (blob.size <= targetBytes) {
      return blob;
    }
  }

  if (bestBlob && bestBlob.size <= hardMaxBytes) {
    return bestBlob;
  }

  // Last resort: shrink slightly further to stay under the hard limit.
  const fallbackScale =
    longestSide > fallbackLongSidePx ? fallbackLongSidePx / longestSide : 0.75;
  const smallCanvas = document.createElement("canvas");
  smallCanvas.width = Math.max(1, Math.round(img.naturalWidth * fallbackScale));
  smallCanvas.height = Math.max(1, Math.round(img.naturalHeight * fallbackScale));
  const smallCtx = smallCanvas.getContext("2d");
  if (smallCtx) {
    smallCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
    const smallBlob = await canvasToWebpBlob(smallCanvas, 0.5);
    if (
      smallBlob &&
      smallBlob.type === "image/webp" &&
      smallBlob.size <= hardMaxBytes
    ) {
      return smallBlob;
    }
  }

  throw new Error(
    "Could not compress this photo under 1 MB. Please choose a smaller image."
  );
}

/**
 * Generates a random UUID suitable for storage filenames in the browser.
 */
export function generateImageId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
