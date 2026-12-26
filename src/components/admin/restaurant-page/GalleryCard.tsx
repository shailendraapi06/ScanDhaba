"use client";

import { useRef, useState, type ChangeEvent } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import {
  compressMenuImageToWebp,
  extractMenuImageStoragePath,
  generateImageId,
  MENU_IMAGES_BUCKET,
} from "@/lib/image";
import { GALLERY_MAX_PHOTOS } from "@/lib/validation/restaurantPage";
import {
  addGalleryImage,
  deleteGalleryImage,
  moveGalleryImageDown,
  moveGalleryImageUp,
} from "@/app/admin/(panel)/settings/restaurant-page/actions";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import type { RestaurantGalleryRow } from "@/types/database";

interface GalleryCardProps {
  restaurantId: string;
  initialGallery: RestaurantGalleryRow[];
}

export function GalleryCard({
  restaurantId,
  initialGallery,
}: GalleryCardProps) {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [gallery, setGallery] = useState<RestaurantGalleryRow[]>(initialGallery);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RestaurantGalleryRow | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  const atLimit = gallery.length >= GALLERY_MAX_PHOTOS;

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (gallery.length >= GALLERY_MAX_PHOTOS) {
      setError(`Maximum ${GALLERY_MAX_PHOTOS} photos`);
      return;
    }

    setError(null);
    setUploading(true);
    let uploadedPath: string | null = null;

    try {
      const compressed = await compressMenuImageToWebp(file, {
        maxLongSidePx: 1200,
        targetBytes: 250 * 1024,
        hardMaxBytes: 1024 * 1024,
        fallbackLongSidePx: 900,
      });

      const fileName = `${generateImageId()}.webp`;
      const storagePath = `${restaurantId}/gallery/${fileName}`;

      const supabase = createSupabaseBrowserClient();
      const { error: uploadErr } = await supabase.storage
        .from(MENU_IMAGES_BUCKET)
        .upload(storagePath, compressed, {
          contentType: "image/webp",
          upsert: false,
        });

      if (uploadErr) {
        throw new Error("Could not upload photo. Please try again.");
      }

      uploadedPath = storagePath;

      const {
        data: { publicUrl },
      } = supabase.storage.from(MENU_IMAGES_BUCKET).getPublicUrl(storagePath);

      const saved = await addGalleryImage({ image_url: publicUrl });
      if (!saved.ok) {
        // Best-effort cleanup if DB insert failed (e.g. GALLERY_FULL).
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const verifiedPath = supabaseUrl
          ? extractMenuImageStoragePath(publicUrl, supabaseUrl)
          : storagePath;
        if (verifiedPath) {
          await supabase.storage.from(MENU_IMAGES_BUCKET).remove([verifiedPath]);
        }
        setError(saved.error);
        showToast(saved.error, "error");
        return;
      }

      setGallery((prev) => [...prev, saved.image]);
      showToast("Photo added", "success");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Could not add photo. Please try again.";
      setError(message);
      showToast(message, "error");

      if (uploadedPath) {
        try {
          const supabase = createSupabaseBrowserClient();
          await supabase.storage.from(MENU_IMAGES_BUCKET).remove([uploadedPath]);
        } catch {
          // Ignore cleanup errors.
        }
      }
    } finally {
      setUploading(false);
    }
  }

  async function handleMove(id: string, direction: "up" | "down") {
    if (busyId || uploading) return;
    setError(null);
    setBusyId(id);

    try {
      const result =
        direction === "up"
          ? await moveGalleryImageUp(id)
          : await moveGalleryImageDown(id);
      if (!result.ok) {
        setError(result.error);
        showToast(result.error, "error");
        return;
      }
      setGallery(result.gallery);
    } catch {
      const msg = "Could not reorder photos right now. Please try again.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || busyId) return;
    const target = deleteTarget;
    setError(null);
    setBusyId(target.id);

    try {
      const result = await deleteGalleryImage(target.id);
      if (!result.ok) {
        setError(result.error);
        showToast(result.error, "error");
        return;
      }
      setGallery((prev) => prev.filter((item) => item.id !== target.id));
      setDeleteTarget(null);
      showToast("Photo removed", "success");
    } catch {
      const msg = "Could not remove photo right now. Please try again.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-card p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-headline-md font-bold text-on-surface">
            Photo Gallery
          </h2>
          <p className="text-body-sm text-on-surface-variant">
            Changes save immediately. Up to {GALLERY_MAX_PHOTOS} photos (PNG,
            JPEG, or WebP; resized automatically).
          </p>
        </div>

        <div className="flex flex-col items-end gap-1">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
            disabled={uploading || atLimit}
          />
          <button
            type="button"
            disabled={uploading || atLimit}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-md border border-outline-admin bg-surface-card px-4 text-label-md font-semibold text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-60"
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Uploading…</span>
              </>
            ) : (
              <>
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                <span>
                  {atLimit
                    ? `Maximum ${GALLERY_MAX_PHOTOS} photos`
                    : "Add photo"}
                </span>
              </>
            )}
          </button>
          <span className="text-label-sm tabular-nums text-on-surface-variant">
            {gallery.length}/{GALLERY_MAX_PHOTOS}
          </span>
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-body-sm font-medium text-error">
          {error}
        </p>
      ) : null}

      {gallery.length === 0 ? (
        <div className="rounded-md border border-dashed border-outline-admin bg-surface-admin px-4 py-8 text-center">
          <p className="text-body-sm text-on-surface-variant">
            No gallery photos yet. Add photos of your dining area or signature
            dishes.
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {gallery.map((item, index) => {
            const isBusy = busyId === item.id;
            return (
              <li
                key={item.id}
                className="flex items-center gap-3 rounded-md border border-outline-variant bg-surface-admin p-2.5"
              >
                <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-sm bg-surface-container">
                  <Image
                    src={item.image_url}
                    alt={`Gallery photo ${index + 1}`}
                    fill
                    sizes="96px"
                    loading="lazy"
                    className="object-cover"
                  />
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <span className="text-label-sm font-semibold text-on-surface">
                    Photo #{index + 1}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isBusy || uploading || index === 0}
                      onClick={() => void handleMove(item.id, "up")}
                      aria-label={`Move photo ${index + 1} up`}
                      className="inline-flex h-12 w-12 cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card text-on-surface hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      disabled={
                        isBusy || uploading || index === gallery.length - 1
                      }
                      onClick={() => void handleMove(item.id, "down")}
                      aria-label={`Move photo ${index + 1} down`}
                      className="inline-flex h-12 w-12 cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card text-on-surface hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      disabled={isBusy || uploading}
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Delete photo ${index + 1}`}
                      className="inline-flex h-12 w-12 cursor-pointer items-center justify-center rounded-md border border-error/30 bg-error-container text-on-error-container hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {isBusy ? (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete gallery photo?"
        description="This photo will be removed from your website gallery."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        destructive
        loading={Boolean(deleteTarget && busyId === deleteTarget.id)}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </section>
  );
}
