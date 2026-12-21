"use client";

import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  createCategoryAction,
  deleteCategoryAction,
  renameCategoryAction,
  reorderCategoriesAction,
} from "@/app/admin/(panel)/menu/actions";
import { categoryNameSchema } from "@/lib/validation/menu";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import type { MenuCategoryRow } from "@/types/database";

interface CategoryManagerProps {
  open: boolean;
  categories: MenuCategoryRow[];
  itemCountsByCategory: Record<string, number>;
  onClose: () => void;
  onCategoriesChange: (nextCategories: MenuCategoryRow[]) => void;
}

export function CategoryManager({
  open,
  categories,
  itemCountsByCategory,
  onClose,
  onCategoriesChange,
}: CategoryManagerProps) {
  const { showToast } = useToast();

  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState("");
  const [renaming, setRenaming] = useState(false);

  const [reordering, setReordering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<MenuCategoryRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = categoryNameSchema.safeParse(newName);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a category name.");
      return;
    }

    setAdding(true);
    try {
      const result = await createCategoryAction({ name: parsed.data });
      if (!result.ok) {
        setError(result.error);
        showToast(result.error, "error");
        return;
      }

      onCategoriesChange([...categories, result.category]);
      setNewName("");
      showToast(`Added "${result.category.name}"`, "success");
    } catch {
      const msg =
        "Cannot connect right now. Please check your internet and try again.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setAdding(false);
    }
  }

  function startRename(category: MenuCategoryRow) {
    setError(null);
    setEditingId(category.id);
    setEditingDraft(category.name);
  }

  function cancelRename() {
    setEditingId(null);
    setEditingDraft("");
    setError(null);
  }

  async function commitRename(category: MenuCategoryRow) {
    setError(null);
    const parsed = categoryNameSchema.safeParse(editingDraft);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a category name.");
      return;
    }

    if (parsed.data === category.name) {
      cancelRename();
      return;
    }

    setRenaming(true);
    try {
      const result = await renameCategoryAction({
        id: category.id,
        name: parsed.data,
      });
      if (!result.ok) {
        setError(result.error);
        showToast(result.error, "error");
        return;
      }

      onCategoriesChange(
        categories.map((cat) =>
          cat.id === result.category.id ? result.category : cat
        )
      );
      setEditingId(null);
      setEditingDraft("");
      showToast("Category renamed", "success");
    } catch {
      const msg =
        "Cannot connect right now. Please check your internet and try again.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setRenaming(false);
    }
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= categories.length) return;

    setError(null);
    const previous = categories;
    const reordered = [...categories];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    // Optimistic reorder
    const optimistic = reordered.map((cat, idx) => ({
      ...cat,
      sort_order: idx + 1,
    }));
    onCategoriesChange(optimistic);

    setReordering(true);
    try {
      const result = await reorderCategoriesAction({
        orderedIds: reordered.map((cat) => cat.id),
      });
      if (!result.ok) {
        onCategoriesChange(previous);
        setError(result.error);
        showToast(result.error, "error");
        return;
      }
      onCategoriesChange(result.categories);
    } catch {
      onCategoriesChange(previous);
      const msg =
        "Cannot connect right now. Please check your internet and try again.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setReordering(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setError(null);
    setDeleting(true);
    try {
      const result = await deleteCategoryAction({ id: deleteTarget.id });
      if (!result.ok) {
        setDeleteTarget(null);
        setError(result.error);
        showToast(result.error, "error");
        return;
      }

      onCategoriesChange(categories.filter((cat) => cat.id !== result.id));
      setDeleteTarget(null);
      showToast("Category deleted", "success");
    } catch {
      setDeleteTarget(null);
      const msg =
        "Cannot connect right now. Please check your internet and try again.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setDeleting(false);
    }
  }

  const busy = adding || renaming || reordering || deleting;

  return (
    <>
      <ResponsiveSheet
        open={open}
        onClose={() => {
          if (!busy) {
            cancelRename();
            onClose();
          }
        }}
        title="Manage Categories"
        description="Add, rename, reorder, or remove sections on your menu."
      >
        <div className="flex flex-col gap-5">
          {/* Add category form */}
          <form onSubmit={handleAdd} className="flex gap-2" noValidate>
            <Input
              type="text"
              maxLength={40}
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="New category (e.g. Starters)"
              aria-label="New category name"
              disabled={busy}
              className="flex-1"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[48px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-label-md font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {adding ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-5 w-5" aria-hidden="true" />
              )}
              <span>Add</span>
            </button>
          </form>

          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md bg-error-container px-3.5 py-2.5 text-body-sm font-medium text-on-error-container"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          ) : null}

          {/* Category list */}
          {categories.length === 0 ? (
            <div className="rounded-lg border border-dashed border-outline-admin bg-surface-admin p-6 text-center">
              <p className="text-body-md font-medium text-on-surface">
                No categories yet
              </p>
              <p className="mt-1 text-body-sm text-on-surface-variant">
                Add your first category above (for example: Starters, Main
                Course, Breads, Drinks).
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {categories.map((category, index) => {
                const isEditing = editingId === category.id;
                const count = itemCountsByCategory[category.id] ?? 0;

                return (
                  <li
                    key={category.id}
                    className="flex flex-col gap-2 rounded-md border border-outline-variant bg-surface-admin p-3"
                  >
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <Input
                          type="text"
                          maxLength={40}
                          value={editingDraft}
                          autoFocus
                          disabled={renaming}
                          aria-label={`Rename ${category.name}`}
                          onChange={(e) => {
                            setEditingDraft(e.target.value);
                            if (error) setError(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void commitRename(category);
                            } else if (e.key === "Escape") {
                              e.preventDefault();
                              cancelRename();
                            }
                          }}
                          className="flex-1"
                        />
                        <button
                          type="button"
                          onClick={() => void commitRename(category)}
                          disabled={renaming}
                          aria-label="Save category name"
                          className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-md bg-primary text-on-primary disabled:opacity-60"
                        >
                          <Check className="h-5 w-5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={cancelRename}
                          disabled={renaming}
                          aria-label="Cancel rename"
                          className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card text-on-surface-variant"
                        >
                          <X className="h-5 w-5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-body-md font-semibold text-on-surface">
                            {category.name}
                          </p>
                          <p className="text-label-sm text-on-surface-variant tabular-nums">
                            {count === 1 ? "1 dish" : `${count} dishes`}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleMove(index, -1)}
                            disabled={busy || index === 0}
                            aria-label={`Move ${category.name} up`}
                            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card text-on-surface hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <ArrowUp className="h-4 w-4" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleMove(index, 1)}
                            disabled={busy || index === categories.length - 1}
                            aria-label={`Move ${category.name} down`}
                            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card text-on-surface hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <ArrowDown className="h-4 w-4" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => startRename(category)}
                            disabled={busy}
                            aria-label={`Rename ${category.name}`}
                            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card text-on-surface hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setError(null);
                              setDeleteTarget(category);
                            }}
                            disabled={busy}
                            aria-label={`Delete ${category.name}`}
                            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-md bg-error-container text-on-error-container hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </ResponsiveSheet>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete category?"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? Only empty categories with no dishes can be deleted.`
            : ""
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        destructive
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </>
  );
}
