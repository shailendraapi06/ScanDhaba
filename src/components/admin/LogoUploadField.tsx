"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { compressLogoToWebp } from "@/lib/admin/compressLogo";
import { MENU_IMAGES_BUCKET } from "@/lib/admin/storage";

interface LogoUploadFieldProps {
  restaurantId: string;
  restaurantName: string;
  logoUrl: string | null;
  onChange: (url: string | null) => void;
  disabled?: boolean;
  error?: string;
}

export function LogoUploadField({
  restaurantId,
  restaurantName,
  logoUrl,
  onChange,
  disabled = false,
  error,
}: LogoUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Reset input so selecting the same file again still triggers onChange.
    event.target.value = "";
    if (!file) return;

    setUploadError(null);
    setUploading(true);

    try {
      const webpBlob = await compressLogoToWebp(file);
      const filePath = `${restaurantId}/logo-${Date.now()}.webp`;

      const supabase = createSupabaseBrowserClient();
      const { error: uploadErr } = await supabase.storage
        .from(MENU_IMAGES_BUCKET)
        .upload(filePath, webpBlob, {
          contentType: "image/webp",
          upsert: false,
        });

      if (uploadErr) {
        console.error("Logo upload failed:", uploadErr.message);
        setUploadError("Could not upload logo. Please try again.");
        return;
      }

      const { data: publicData } = supabase.storage
        .from(MENU_IMAGES_BUCKET)
        .getPublicUrl(filePath);

      onChange(publicData.publicUrl);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : "Could not process this image. Please try another file."
      );
    } finally {
      setUploading(false);
    }
  }

  function handleRemove() {
    setUploadError(null);
    onChange(null);
  }

  const displayedError = uploadError ?? error;

  return (
    <div className="flex flex-col gap-2">
      <span className="text-label-md font-semibold text-on-surface">
        Restaurant Logo
      </span>

      <div className="flex items-center gap-4">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-outline-variant bg-surface-container">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl}
              alt={`${restaurantName} logo preview`}
              className="h-full w-full object-cover"
            />
          ) : (
            <ImagePlus
              className="h-7 w-7 text-on-surface-variant"
              aria-hidden="true"
            />
          )}
        </div>

        <div className="flex flex-1 flex-col gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileSelect}
            disabled={disabled || uploading}
            className="sr-only"
            aria-label="Upload restaurant logo"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={disabled || uploading}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-md border border-outline-admin bg-surface-card px-4 text-label-md font-semibold text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Uploading…</span>
                </>
              ) : (
                <>
                  <ImagePlus className="h-4 w-4" aria-hidden="true" />
                  <span>{logoUrl ? "Change logo" : "Upload logo"}</span>
                </>
              )}
            </button>

            {logoUrl ? (
              <button
                type="button"
                onClick={handleRemove}
                disabled={disabled || uploading}
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-md bg-error-container px-3.5 text-label-md font-semibold text-on-error-container transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Remove</span>
              </button>
            ) : null}
          </div>

          <p className="text-body-sm text-on-surface-variant">
            PNG, JPEG, or WebP. Automatically resized for fast loading.
          </p>
        </div>
      </div>

      {displayedError ? (
        <p role="alert" className="text-body-sm font-medium text-error">
          {displayedError}
        </p>
      ) : null}
    </div>
  );
}
