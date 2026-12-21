"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, Loader2, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  deleteMenuItemAction,
  saveMenuItemAction,
} from "@/app/admin/(panel)/menu/actions";
import { menuItemSchema } from "@/lib/validation/menu";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { VegIndicator } from "@/components/ui/veg-indicator";
import { useToast } from "@/components/ui/toast";
import { ImageUploader } from "@/components/admin/menu/ImageUploader";
import type { MenuCategoryRow, MenuItemRow } from "@/types/database";

interface ItemSheetProps {
  open: boolean;
  restaurantId: string;
  categories: MenuCategoryRow[];
  item: MenuItemRow | null;
  defaultCategoryId?: string;
  onClose: () => void;
  onSaved: (item: MenuItemRow, mode: "created" | "updated") => void;
  onDeleted: (id: string) => void;
}

function paiseToRupeeString(paise: number): string {
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}

interface ItemFormInnerProps {
  restaurantId: string;
  categories: MenuCategoryRow[];
  item: MenuItemRow | null;
  defaultCategoryId?: string;
  onClose: () => void;
  onSaved: (item: MenuItemRow, mode: "created" | "updated") => void;
  onDeleted: (id: string) => void;
}

function ItemFormInner({
  restaurantId,
  categories,
  item,
  defaultCategoryId,
  onClose,
  onSaved,
  onDeleted,
}: ItemFormInnerProps) {
  const { showToast } = useToast();
  const isEditing = item !== null;

  const initialCategory =
    item?.category_id ??
    (defaultCategoryId && categories.some((c) => c.id === defaultCategoryId)
      ? defaultCategoryId
      : categories[0]?.id ?? "");

  const [name, setName] = useState(item?.name ?? "");
  const [categoryId, setCategoryId] = useState(initialCategory);
  const [price, setPrice] = useState(
    item ? paiseToRupeeString(item.price_paise) : ""
  );
  const [description, setDescription] = useState(item?.description ?? "");
  const [imageUrl, setImageUrl] = useState<string | null>(
    item?.image_url ?? null
  );
  const [isVeg, setIsVeg] = useState(item?.is_veg ?? true);
  const [isPopular, setIsPopular] = useState(item?.is_popular ?? false);
  const [isAvailable, setIsAvailable] = useState(item?.is_available ?? true);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  function clearError(field: string) {
    setFormError(null);
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const payload = {
      id: item?.id,
      name,
      category_id: categoryId,
      price,
      description,
      image_url: imageUrl,
      is_veg: isVeg,
      is_popular: isPopular,
      is_available: isAvailable,
    };

    const parsed = menuItemSchema.safeParse(payload);
    if (!parsed.success) {
      const errors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!errors[key]) errors[key] = issue.message;
      }
      setFieldErrors(errors);
      setFormError(
        parsed.error.issues[0]?.message ?? "Please check the highlighted fields."
      );
      return;
    }

    setSaving(true);
    try {
      const result = await saveMenuItemAction(payload);
      if (!result.ok) {
        if (result.fieldErrors) setFieldErrors(result.fieldErrors);
        setFormError(result.error);
        showToast(result.error, "error");
        return;
      }

      showToast(
        result.mode === "created" ? "Dish added to menu" : "Dish updated",
        "success"
      );
      onSaved(result.item, result.mode);
      onClose();
    } catch {
      const msg =
        "Cannot connect right now. Please check your internet and try again.";
      setFormError(msg);
      showToast(msg, "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!item) return;
    setDeleting(true);
    try {
      const result = await deleteMenuItemAction({ id: item.id });
      if (!result.ok) {
        setConfirmDeleteOpen(false);
        setFormError(result.error);
        showToast(result.error, "error");
        return;
      }

      setConfirmDeleteOpen(false);
      showToast(result.message, "success");
      onDeleted(result.id);
      onClose();
    } catch {
      setConfirmDeleteOpen(false);
      const msg =
        "Cannot connect right now. Please check your internet and try again.";
      setFormError(msg);
      showToast(msg, "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <ResponsiveSheet
        open
        onClose={() => {
          if (!saving && !deleting) onClose();
        }}
        title={isEditing ? "Edit Menu Item" : "Add Menu Item"}
        footer={
          <div className="flex flex-col gap-2">
            <button
              type="submit"
              form="menu-item-form"
              disabled={saving || deleting}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-primary text-label-lg font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  <span>Saving…</span>
                </>
              ) : (
                <span>{isEditing ? "Save Changes" : "Save Item"}</span>
              )}
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving || deleting}
                className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card text-label-md font-semibold text-on-surface transition-colors hover:bg-surface-container disabled:opacity-50"
              >
                Cancel
              </button>

              {isEditing ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  disabled={saving || deleting}
                  className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-error-container text-label-md font-semibold text-on-error-container transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Delete Item</span>
                </button>
              ) : null}
            </div>
          </div>
        }
      >
        <form
          id="menu-item-form"
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-4"
        >
          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md bg-error-container px-3.5 py-2.5 text-body-sm font-medium text-on-error-container"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{formError}</span>
            </div>
          ) : null}

          <ImageUploader
            restaurantId={restaurantId}
            itemName={name}
            imageUrl={imageUrl}
            onChange={(url) => {
              setImageUrl(url);
              clearError("image_url");
            }}
            disabled={saving || deleting}
            error={fieldErrors.image_url}
          />

          <label className="flex flex-col gap-1">
            <span className="text-label-md font-semibold text-on-surface">
              Dish Name
            </span>
            <Input
              type="text"
              maxLength={80}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                clearError("name");
              }}
              disabled={saving || deleting}
              placeholder="e.g. Paneer Butter Masala"
              aria-invalid={Boolean(fieldErrors.name)}
              required
            />
            {fieldErrors.name ? (
              <span className="text-body-sm font-medium text-error">
                {fieldErrors.name}
              </span>
            ) : null}
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-label-md font-semibold text-on-surface">
                Category
              </span>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  clearError("category_id");
                }}
                disabled={saving || deleting}
                aria-invalid={Boolean(fieldErrors.category_id)}
                className="min-h-[48px] w-full rounded-md border border-outline-admin bg-surface-card px-3 text-body-lg text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-surface-container disabled:text-on-surface-variant"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              {fieldErrors.category_id ? (
                <span className="text-body-sm font-medium text-error">
                  {fieldErrors.category_id}
                </span>
              ) : null}
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-label-md font-semibold text-on-surface">
                Price (₹)
              </span>
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                max="100000"
                step="0.01"
                value={price}
                onChange={(e) => {
                  setPrice(e.target.value);
                  clearError("price");
                }}
                disabled={saving || deleting}
                placeholder="e.g. 240"
                className="tabular-nums"
                aria-invalid={Boolean(fieldErrors.price)}
                required
              />
              {fieldErrors.price ? (
                <span className="text-body-sm font-medium text-error">
                  {fieldErrors.price}
                </span>
              ) : null}
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-label-md font-semibold text-on-surface">
              Description{" "}
              <span className="font-normal text-on-surface-variant">
                (optional)
              </span>
            </span>
            <textarea
              rows={2}
              maxLength={200}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                clearError("description");
              }}
              disabled={saving || deleting}
              placeholder="Short description shown on the customer menu"
              className="w-full rounded-md border border-outline-admin bg-surface-card p-3 text-body-lg text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-surface-container"
            />
            <span className="text-right text-label-sm text-on-surface-variant tabular-nums">
              {description.length}/200
            </span>
            {fieldErrors.description ? (
              <span className="text-body-sm font-medium text-error">
                {fieldErrors.description}
              </span>
            ) : null}
          </label>

          <div className="flex flex-col gap-1.5">
            <span className="text-label-md font-semibold text-on-surface">
              Food Type
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsVeg(true)}
                disabled={saving || deleting}
                aria-pressed={isVeg}
                className={cn(
                  "flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-md text-label-md font-semibold transition-colors",
                  isVeg
                    ? "border-2 border-success bg-success-container text-on-success-container"
                    : "border border-outline-admin bg-surface-card text-on-surface hover:bg-surface-container"
                )}
              >
                <VegIndicator isVeg />
                <span>Veg</span>
              </button>

              <button
                type="button"
                onClick={() => setIsVeg(false)}
                disabled={saving || deleting}
                aria-pressed={!isVeg}
                className={cn(
                  "flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-md text-label-md font-semibold transition-colors",
                  !isVeg
                    ? "border-2 border-error bg-error-container text-on-error-container"
                    : "border border-outline-admin bg-surface-card text-on-surface hover:bg-surface-container"
                )}
              >
                <VegIndicator isVeg={false} />
                <span>Non-Veg</span>
              </button>
            </div>
          </div>

          <div className="flex min-h-[48px] items-center justify-between gap-4 border-t border-outline-variant pt-3">
            <label
              htmlFor="item-popular-toggle"
              className="cursor-pointer text-body-md font-medium text-on-surface"
            >
              Mark as popular
            </label>
            <Switch
              id="item-popular-toggle"
              checked={isPopular}
              onCheckedChange={setIsPopular}
              disabled={saving || deleting}
            />
          </div>

          <div className="flex min-h-[48px] items-center justify-between gap-4">
            <label
              htmlFor="item-stock-toggle"
              className="cursor-pointer text-body-md font-medium text-on-surface"
            >
              In stock
            </label>
            <Switch
              id="item-stock-toggle"
              variant="success"
              checked={isAvailable}
              onCheckedChange={setIsAvailable}
              disabled={saving || deleting}
            />
          </div>
        </form>
      </ResponsiveSheet>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete this dish?"
        description={
          item
            ? `"${item.name}" will be removed from your menu. If it appears in past bills, it will be hidden safely so old bills stay correct.`
            : ""
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        destructive
        loading={deleting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </>
  );
}

export function ItemSheet(props: ItemSheetProps) {
  if (!props.open) return null;
  const formKey = props.item ? props.item.id : `new-${props.defaultCategoryId ?? ""}`;
  return <ItemFormInner key={formKey} {...props} />;
}
