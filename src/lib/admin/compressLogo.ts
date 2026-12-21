const ALLOWED_LOGO_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const MAX_WIDTH_PX = 512;
const MAX_BYTES = 300 * 1024; // 300 KB
const MAX_INPUT_BYTES = 10 * 1024 * 1024; // 10 MB sanity guard before decoding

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

/**
 * Validates, resizes (max 512px wide, no upscaling), and compresses a restaurant
 * logo image to WebP under 300 KB using the browser canvas (no external library).
 */
export async function compressLogoToWebp(file: File): Promise<Blob> {
  if (!ALLOWED_LOGO_TYPES.has(file.type)) {
    throw new Error("Please choose a PNG, JPEG, or WebP image.");
  }

  if (file.size > MAX_INPUT_BYTES) {
    throw new Error("This image is too large. Please pick a file under 10 MB.");
  }

  const img = await loadImageElement(file);
  const scale = img.naturalWidth > MAX_WIDTH_PX ? MAX_WIDTH_PX / img.naturalWidth : 1;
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

  const qualities = [0.85, 0.72, 0.6, 0.48];
  for (const quality of qualities) {
    const blob = await canvasToWebpBlob(canvas, quality);
    if (!blob || blob.type !== "image/webp") {
      throw new Error(
        "Your browser could not convert this image to WebP. Please try Chrome, Edge, or Safari."
      );
    }
    if (blob.size <= MAX_BYTES) {
      return blob;
    }
  }

  // Last resort: shrink slightly further to stay under 300 KB.
  const smallerCanvas = document.createElement("canvas");
  smallerCanvas.width = Math.max(1, Math.round(targetWidth * 0.75));
  smallerCanvas.height = Math.max(1, Math.round(targetHeight * 0.75));
  const smallerCtx = smallerCanvas.getContext("2d");
  if (smallerCtx) {
    smallerCtx.drawImage(canvas, 0, 0, smallerCanvas.width, smallerCanvas.height);
    const smallerBlob = await canvasToWebpBlob(smallerCanvas, 0.6);
    if (smallerBlob && smallerBlob.type === "image/webp" && smallerBlob.size <= MAX_BYTES) {
      return smallerBlob;
    }
  }

  throw new Error(
    "Could not compress this logo under 300 KB. Please choose a simpler image."
  );
}
