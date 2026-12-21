"use client";

import { useRef, useState, type ChangeEvent } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import {
  compressMenuImageToWebp,
  generateImageId,
  MENU_IMAGES_BUCKET,
} from "@/lib/image";

interface ImageUploaderProps {
  restaurantId: string;
  itemName: string;
  imageUrl: string | null;
  onChange: (url: string | null) => void;
  disabled?: boolean;
  error?: string;
}

export function ImageUploader({
  restaurantId,
  itemName,
  imageUrl,
  onChange,
  disabled = false,
  error,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadError(null);
    setUploading(true);

    try {
      const webpBlob = await compressMenuImageToWebp(file);
      const filePath = `${restaurantId}/items/${generateImageId()}.webp`;

      const supabase = createSupabaseBrowserClient();
      const { error: uploadErr } = await supabase.storage
        .from(MENU_IMAGES_BUCKET)
        .upload(filePath, webpBlob, {
          contentType: "image/webp",
          upsert: false,
        });

      if (uploadErr) {
        console.error("Dish photo upload failed:", uploadErr.message);
        setUploadError("Could not upload photo. Please try again.");
        return;
      }

      const { data } = supabase.storage
        .from(MENU_IMAGES_BUCKET)
        .getPublicUrl(filePath);

      onChange(data.publicUrl);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : "Could not process this photo. Please try another file."
      );
    } finally {
      setUploading(false);
    }
  }

  const displayedError = uploadError ?? error;

  return (
    <div className="flex flex-col gap-2">
      <span className="text-label-md font-semibold text-on-surface">
        Dish Photo{" "}
        <span className="font-normal text-on-surface-variant">(optional)</span>
      </span>

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleFileSelect}
        disabled={disabled || uploading}
        className="sr-only"
        aria-label="Upload dish photo"
      />

      {imageUrl ? (
        <div className="flex items-center gap-3 rounded-md border border-outline-variant bg-surface-admin p-3">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-md border border-outline-variant bg-surface-container">
            <Image
              src={imageUrl}
              alt={itemName ? `${itemName} photo` : "Dish photo preview"}
              fill
              sizes="80px"
              className="object-cover"
              loading="lazy"
            />
          </div>

          <div className="flex flex-1 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={disabled || uploading}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-md border border-outline-admin bg-surface-card px-4 text-label-md font-semibold text-on-surface hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Uploading…</span>
                </>
              ) : (
                <>
                  <ImagePlus className="h-4 w-4" aria-hidden="true" />
                  <span>Change</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setUploadError(null);
                onChange(null);
              }}
              disabled={disabled || uploading}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-md bg-error-container px-3.5 text-label-md font-semibold text-on-error-container hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Remove</span>
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={disabled || uploading}
          className="flex min-h-[76px] w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-outline-admin bg-surface-admin px-4 text-body-md font-medium text-on-surface-variant transition-colors hover:border-primary hover:bg-primary-container/30 hover:text-on-surface disabled:cursor-not-allowed disabled:opacity-60"
        >
          {uploading ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
              <span>Optimizing and uploading photo…</span>
            </>
          ) : (
            <>
              <ImagePlus className="h-6 w-6" aria-hidden="true" />
              <span>Tap to upload dish photo</span>
            </>
          )}
        </button>
      )}

      <p className="text-body-sm text-on-surface-variant">
        PNG, JPEG, or WebP. Automatically compressed to WebP for fast 4G loading.
      </p>

      {displayedError ? (
        <p role="alert" className="text-body-sm font-medium text-error">
          {displayedError}
        </p>
      ) : null}
    </div>
  );
}
