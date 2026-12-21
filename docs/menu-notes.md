# ScanDhaba — Menu Management Notes (M4)

Short reference for the behaviours implemented in Module M4 (`/admin/menu`).

## 1. Security & Data Access

- `/admin/menu` uses **only** the session-bound Supabase clients (`createSupabaseServerClient` in server components/actions, `createSupabaseBrowserClient` for image uploads). `service_role` is never imported.
- Every server action derives `restaurant_id` from `getAdminContext()` (never trusts a `restaurant_id` from the client) and validates inputs with `zod` (`src/lib/validation/menu.ts`).
- Admin enters prices in rupees (0 to 1,00,000, up to 2 decimals); stored as integer paise via `rupeesToPaise()` and displayed with `formatPaise()` from `src/lib/money.ts`.

## 2. Archive Rule (Deleting Menu Items)

- Deleting an item checks `public.order_items` for any row referencing `menu_item_id`.
- **Used in past orders:** the item is **not** deleted. It is archived (`is_archived = true`, `is_available = false`) so historical bills and `order_items` snapshots remain intact. The admin sees: *"This item is used in past orders, so it was hidden instead of deleted. Your old bills stay correct."*
- **No order history:** the row is permanently deleted from `menu_items`, and its stored photo (if any) is removed from `menu-images` as a best effort.
- **Race condition safeguard:** if a PostgreSQL foreign-key error (`23503`) occurs during delete, the server action automatically falls back to archiving.
- Archived items are excluded from `/admin/menu` (`is_archived = false`).

## 3. Category Rules

- Category names are unique per restaurant (`UNIQUE (restaurant_id, name)`). Duplicate error code `23505` returns a plain-language message.
- Reordering uses **Move up / Move down** buttons and rewrites `sort_order` sequentially (`1..N`) for the restaurant's categories.
- **Deleting a category:** blocked if **any** item references it (including archived items — `menu_items.category_id` uses `ON DELETE RESTRICT` / error code `23503`).
  - Active items exist → *"Move or remove its items first."*
  - Only archived (hidden) items exist → explains that it cannot be deleted because of old bills and suggests renaming instead.

## 4. Dish Photo Path & Compression Rule

- Accepted input types: `image/png`, `image/jpeg`, `image/webp`.
- Client-side browser `<canvas>` compression (`src/lib/image.ts`, no extra library):
  - Resized so the longest side is at most `800px` (never upscaled).
  - Converted to `image/webp`, targeting under `150 KB` (hard limit `1 MB`).
- Uploaded to the public Supabase Storage bucket `menu-images` at:
  - `{restaurant_id}/items/{random-uuid}.webp`
  - The first folder **must** be `restaurant_id` to satisfy the `004_storage.sql` RLS policy.
- Public URL is saved in `menu_items.image_url` (server verifies the URL matches the configured Supabase origin and `{restaurant_id}/items/` prefix).
- Replaced or deleted item photos are cleaned up from `menu-images` as a best effort without failing the main action.

## 5. Ordering & Inline Edits

- Items are ordered by `category sort_order`, then `item sort_order`, then `name`.
- New category `sort_order = max + 1`; new item `sort_order = (max in category) + 1`.
- Card stock toggle and inline price editor both apply optimistic UI updates and roll back with an error toast if the server action fails.
- Changing an item's price only updates `menu_items.price_paise`; past `order_items.unit_price_paise` snapshots are untouched.
