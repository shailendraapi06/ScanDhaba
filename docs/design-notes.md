# ScanDhaba — UI Design Notes

Source of truth for visual implementation, extracted from the Google Stitch exports in `user_ui/` (customer) and `admin_ui/` (admin).

> **Rule:** Never copy raw exported HTML blindly. Rebuild each screen as clean, reusable React + Tailwind components that match these designs. When design files conflict with generic defaults, the design files win for visual style; when they conflict with `docs/ScanDhaba V2 TRD Technical Requirements Document.md` on **behavior, data model, auth, or security**, the TRD wins (flag and confirm before deviating).

---

## 1. Design Folders Found

| Side | Folder | Contents |
| --- | --- | --- |
| Customer | `user_ui/` | 3 screens (`screen_1_menu/code.html`, `screen_2_review_place_order/code.html`, `screen_3_order_status_bill_payment/code.html`) + 6 food photo assets in `screen_1_menu/images/` (`image_1.png`–`image_6.png`). |
| Admin | `admin_ui/` | 5 sections × 2 viewports = 10 HTML files (`login`, `orders`, `menu`, `qr_codes`, `settings`, each with `_phone/code.html` and `_desktop/code.html`) + food photo assets in `menu_desktop/images/` (`image_1.png`–`image_6.png`) and `menu_phone/images/` (`image_1.png`–`image_5.png`). |

*Note: All PNG files inside the design folders are dish photographs used inside menu cards — not full-screen UI screenshots. Full layouts, styles, and tokens are defined in the `code.html` files.*

---

## 2. Screen-to-Route Mapping

### Customer App (Mobile-first, max-w-390px feel on desktop, public via `?t=[qr_token]`)

| Design File | Screen Name | App Route | Notes |
| --- | --- | --- | --- |
| `user_ui/screen_1_menu/code.html` | Menu (with Item Detail & Cart bottom sheets) | `/r/[slug]` | Sticky header (restaurant name, Table pill, search, category chips), dish cards with veg/non-veg indicator + ADD/stepper, skeleton loader, sticky cart bar, in-screen Item Detail bottom sheet, in-screen Cart bottom sheet. |
| `user_ui/screen_2_review_place_order/code.html` | Review & Place Order | `/r/[slug]/review` | Back button + Table pill, dine-in confirmation banner, editable item list with steppers, cooking instructions, optional name/phone, bill summary card, empty cart state, sticky `Place Order ₹X` button. |
| `user_ui/screen_3_order_status_bill_payment/code.html` | Order Status, Bill & Payment | `/r/[slug]/status` | Order header + Table pill, success confirmation banner, 3-step progress stepper (Received / Preparing / Served), running bill with payment badge, inline Pay Now with UPI (GPay / PhonePe / Paytm chips) & Pay Later at Counter options, reassurance note, Paid banner, sticky `Add more items` button. |

### Admin App (Phone-first bottom nav, Desktop 240px left sidebar, Supabase Auth)

| Design Files (Phone & Desktop) | Section | App Route | Notes |
| --- | --- | --- | --- |
| `admin_ui/login_phone/code.html`, `admin_ui/login_desktop/code.html` | Login | `/admin/login` | Centered card with orange icon badge, brand title, sign-in subtitle, credential inputs, full-width primary Login button. |
| `admin_ui/orders_phone/code.html`, `admin_ui/orders_desktop/code.html` | Orders (Home) | `/admin` | Sound alert toggle, 3-stat summary strip (Active Tables, Unpaid Amount, Today's Total), filter chips (`All`, `Unpaid`, `Preparing`, `Served`), 1-col (phone) / 3-col (desktop) table order cards with NEW amber highlight & pulse, payment badge, status stepper, action buttons (`Start Preparing`, `Mark Served`, `Mark as Paid`, `Close Table`), Mark Paid bottom sheet (phone) / modal (desktop), empty state. |
| `admin_ui/menu_phone/code.html`, `admin_ui/menu_desktop/code.html` | Menu | `/admin/menu` | Manage categories action, Add Item button (FAB on phone, header button on desktop), search, category chips, 1-col (phone) / 3-col (desktop) item cards with photo, veg dot, inline tap-to-edit price, edit button, In stock toggle switch; Add/Edit bottom sheet (phone) / side drawer (desktop), delete confirmation dialog. |
| `admin_ui/qr_codes_phone/code.html`, `admin_ui/qr_codes_desktop/code.html` | QR Codes | `/admin/qr` | Table count stepper (`-` / count / `+`) + `Generate QR Codes`, bulk `Download PDF` & `Print All`, printable Tent-Card preview, 1-col (phone) / 4-col (desktop) QR cards with Rename, Download, Print. |
| `admin_ui/settings_phone/code.html`, `admin_ui/settings_desktop/code.html` | Settings | `/admin/settings` | 4 cards (1-col phone / 2-col desktop): Restaurant Profile, Payment Settings, Billing, Ordering & Alerts, plus Account section (Change Password, Logout), Save Changes button, Saved toast. |

---

## 3. Extracted Design Tokens

Tokens are configured in `src/app/globals.css` (Tailwind v4 `@theme inline` + CSS variables).

### Colors

| Token | Customer (`user_ui`) | Admin (`admin_ui`) | Usage |
| --- | --- | --- | --- |
| `primary` | `#F97316` | `#F97316` | Brand orange, primary CTAs, active chips (customer), switches |
| `on-primary` | `#1F2937` | `#1F2937` | Dark charcoal text/icons on `#F97316` for high contrast |
| `primary-text` | `#C25500` | *(not defined)* | Accessible orange text for prices & accents on white |
| `primary-container` | `#FFEDE6` | `#FFEDE6` | Soft orange tint (Table pill, ADD button, active nav item) |
| `on-primary-container` | `#552100` | `#783200` | Text on `primary-container` (unified note below) |
| `secondary` / `charcoal` | `#1F2937` | `#1F2937` | Dark buttons (`Close Table`, `Download PDF`), active filter chips (admin), toast bg |
| `on-secondary` / `on-charcoal` | `#FFFFFF` | `#FFFFFF` | White text on charcoal |
| `surface` | `#FAFAF9` | `#F9FAFB` | Page background (`surface-customer` vs `surface-admin`) |
| `on-surface` | `#1F2937` | `#1F2937` | Primary body/heading text |
| `surface-card` | `#FFFFFF` | `#FFFFFF` | Cards, inputs, sheets, sidebars, bottom nav |
| `surface-container` | `#F3F4F6` | `#F3F4F6` | Subtle wells, steppers, secondary buttons, skeletons |
| `on-surface-variant` | `#6B7280` | `#6B7280` | Muted/secondary text, placeholders, inactive icons |
| `outline` | `#E5E7EB` | `#D1D5DB` | Borders on inputs/buttons (note diff below) |
| `outline-subtle` / `outline-variant` | `#F3F4F6` | `#E5E7EB` | Hairline dividers & card borders |
| `success` / `on-success` | `#16A34A` / `#052E16` | `#16A34A` / `#052E16` | In-stock switch, veg dot, confirmation icon |
| `success-container` / `on-success-container` | `#DCFCE7` / `#14532D` | `#DCFCE7` / `#14532D` | Paid badge, Sound On pill, Order Placed banner |
| `warning` / `on-warning` | `#F59E0B` / `#451A03` | `#F59E0B` / `#1F2937` | NEW border & pulsing badge |
| `warning-container` / `on-warning-container` | `#FEF3C7` / `#78350F` | `#FEF3C7` / `#78350F` | Unpaid badge, cooking note callout |
| `error` / `on-error` | `#DC2626` / `#FFFFFF` | `#DC2626` / `#FFFFFF` | Non-veg dot, Delete confirm button |
| `error-container` / `on-error-container` | `#FEE2E2` / `#7F1D1D` | `#FEE2E2` / `#7F1D1D` | Delete item & Logout buttons |

### Typography

- **Customer fonts:** `Poppins` (`600`, `700`) for `headline` & `title`; `Inter` (`400`, `600`) for `body` & `label`.
- **Admin font:** `Inter` (`400`, `500`, `600`, `700`) for all roles (`display`, `headline`, `title`, `body`, `label`).
- Both fonts are loaded with `next/font/google` in `src/app/layout.tsx` using CSS variables `--font-inter` and `--font-poppins`.
- **Prices and numeric counts** always use `tabular-nums`.

| Role | Customer Scale | Admin Scale |
| --- | --- | --- |
| `display-lg` | — | `28px / 34px`, `-0.5px`, `700` |
| `display-lg-mobile` | — | `24px / 30px`, `-0.25px`, `700` |
| `headline-lg` | `24px / 32px`, `-0.3px`, `700` | `24px / 32px`, `-0.25px`, `700` |
| `headline-md` | `20px / 28px`, `-0.2px`, `700` | `20px / 28px`, `-0.15px`, `700` |
| `title-lg` | — | `18px / 24px`, `0px`, `600` |
| `title-md` | `16px / 22px`, `0px`, `600` | — |
| `body-lg` | — | `16px / 24px`, `0px`, `400` |
| `body-md` | `14px / 20px`, `0px`, `400` | `16px / 24px`, `0px`, `500` |
| `body-sm` | — | `14px / 20px`, `0px`, `400` |
| `label-lg` | `16px / 22px`, `0px`, `600` | `16px / 22px`, `0px`, `600` |
| `label-md` | `14px / 20px`, `0px`, `600` | `14px / 20px`, `0px`, `600` |
| `label-sm` | — | `12px / 16px`, `0.2px`, `600` |

### Border Radius

| Token | Customer | Admin | Usage |
| --- | --- | --- | --- |
| `sm` | `8px` | `8px` | Veg/non-veg icon box, skeleton lines |
| `DEFAULT` / `md` | `12px` | `12px` | Buttons, inputs, search bar, thumbnails, nav items |
| `lg` | `16px` | `16px` | Cards, sheet top corners (customer), banners |
| `xl` | `24px` | `20px` | Bottom sheet top corners (admin) |
| `full` | `9999px` | `9999px` | Chips, pills, toggles, icon buttons |

### Spacing Scale

- **Customer:** `gutter-xs: 4px`, `gutter-sm: 8px`, `gutter-md: 12px`, `gutter-lg: 16px`, `gutter-xl: 24px`, `section: 24px`, `page-margin: 16px`.
- **Admin:** `xs: 4px`, `sm: 8px`, `md: 16px`, `lg: 24px`, `xl: 32px`, `2xl: 48px`.
- **Touch targets:** Minimum `48px` height (`min-h-[48px]`) across buttons, inputs, chips, and steppers; primary sticky CTAs are `52px–56px`. Bottom nav items are `64px` tall.

### Shadows

- **Input / Search:** `0 2px 10px rgba(31, 41, 55, 0.04)`
- **Card (Customer):** `0 2px 10px rgba(31, 41, 55, 0.06)`
- **Card (Admin):** Tailwind `shadow-sm` paired with `1px` border (`#E5E7EB`)
- **Sticky Cart Bar:** `0 -4px 20px rgba(31, 41, 55, 0.14)`
- **Bottom Sheet:** `0 -4px 24px rgba(31, 41, 55, 0.16)`
- **Modals / Drawers / Toast:** Tailwind `shadow-lg` / `shadow-xl` / `shadow-2xl`

### Motion / Transitions

- **Customer:** `state-change` `120ms ease-out`; `surface-enter` `240ms cubic-bezier(0.2, 0, 0, 1)`; `surface-exit` `160ms cubic-bezier(0.3, 0, 1, 1)`. Sheet slide-up animation & checkmark pop-in (respects `prefers-reduced-motion`).
- **Admin:** `tap-feedback` `100ms ease-out`; `drawer-enter` `220ms cubic-bezier(0.2, 0, 0, 1)`; `drawer-exit` `150ms cubic-bezier(0.3, 0, 1, 1)`. Gentle pulse animation on the `NEW` order badge.

### Icons

- Both design sets use **Material Symbols Outlined** (`FILL` `0` default, `1` for active nav icon). Keep the icon style consistent when implementing components in later modules (either self-hosted/linked Material Symbols Outlined or matching crisp rounded icons — decide in M3/M6).

---

## 4. Reusable Components Spotted (for future modules — NOT built in M1)

**Shared**
- `BrandLogoMark` (40px rounded-md orange square with icon + title/subtitle)
- `VegIndicator` (16px green/red bordered square with inner dot)
- `CategoryChipBar` (horizontally scrollable pill chips with active state)
- `SearchInput` (48px input with leading magnifying glass icon)
- `StatusBadge` (payment: Unpaid / Part Paid / Paid / Verify Claim; order: New / Preparing / Served / Pending Approval / Cancelled)
- `ToggleSwitch` (32×56px pill switch with white thumb)
- `BottomSheet` / `SideDrawer` (mobile bottom sheet, desktop side drawer)
- `ConfirmDialog` (centered modal for delete/force-close confirmations)
- `Toast` (charcoal floating confirmation banner)
- `EmptyState` (icon + heading + plain message)

**Customer App**
- `TablePill` (`Table 5` pill with table icon on `primary-container`)
- `MenuItemCard` (1fr + 100px photo grid, veg dot, title, truncated desc, orange price, `ADD` / inline `QuantityStepper`)
- `MenuItemSkeleton` (animated pulse matching `MenuItemCard`)
- `QuantityStepper` (compact `− / qty / +` control, orange on menu card, neutral container on sheets/review)
- `StickyCartBar` (`X items | ₹Y` + `View Order ^`)
- `ItemDetailSheet` (photo, name, price, description, optional note, stepper, `Add ₹X`)
- `CartSheet` (editable item rows, cooking instructions, subtotal/tax/total summary, `Continue`)
- `BillSummaryCard` (subtotal, tax, service charge if applicable, bold total)
- `OrderProgressStepper` (3-node icon stepper: Received → Preparing → Served)
- `PaymentOptionCard` (Pay Now with UPI w/ GPay/PhonePe/Paytm chips; Pay Later at Counter)

**Admin App**
- `AdminSidebar` (240px fixed desktop sidebar: 4 nav links + `Accepting Orders` footer badge)
- `AdminBottomNav` (64px fixed mobile 4-tab bar: Orders, Menu, QR Codes, Settings)
- `SummaryStatCard` (Active Tables, Unpaid Amount, Today's Total)
- `SoundAlertToggle` (pill toggle: `Sound On` / `Sound Off`)
- `TableOrderCard` (header with table label + `NEW` pulse + payment badge, order status stepper, item list + notes, total bill, action buttons)
- `MarkPaidSheet` / `MarkPaidModal` (Cash / UPI at Counter choice)
- `AdminMenuCard` (80px photo, veg dot, category tag, title, inline tap-to-edit price, edit icon button, bottom row with stock label + toggle)
- `MenuItemFormSheet` / `MenuItemFormDrawer` (photo upload box, name, category select, price, description, Veg/Non-Veg toggle buttons, Popular switch, Save/Delete)
- `TableCountStepper` (`-` / big tabular count / `+` + Generate CTA)
- `TentCardPreview` (printable branded QR tent-card preview)
- `TableQrCard` (label, Rename action, QR code, restaurant name, Download / Print buttons)

---

## 5. Inconsistencies & Unclear Details to Resolve Later

1. **Product Name (`TableTap` vs `ScanDhaba`):** All Stitch HTML files (and the filenames in `docs/`) still say `TableTap` and `Order #TT-104`, while the PRD/TRD text and project prompt use **ScanDhaba**. Use **ScanDhaba** in all app code.
2. **Design folder path in TRD:** TRD §13 mentions `/design`, while the actual folders in the repo root are `user_ui/` and `admin_ui/`.
3. **Token differences between Customer and Admin configs:**
   - Background `surface`: `#FAFAF9` (customer) vs `#F9FAFB` (admin). Kept as separate `--color-surface` and `--color-surface-admin` tokens (matching the prompt too).
   - `on-primary-container`: `#552100` (customer) vs `#783200` (admin).
   - `on-warning`: `#451A03` (customer) vs `#1F2937` (admin).
   - `outline`: `#E5E7EB` (customer) vs `#D1D5DB` (admin); `border-radius.xl`: `24px` (customer) vs `20px` (admin).
   - `body-md` means `14px/400` in customer vs `16px/500` in admin.
   - Customer uses `Poppins` for headings + `Inter` for body; Admin uses `Inter` everywhere. Both fonts are loaded so each side can match its design faithfully.
   - `primary-text` (`#C25500`) is defined only in customer; safe to use in admin too if orange text is placed on white.
4. **Admin Login fields mismatch (Design vs PRD/TRD):** Mockups show *"Phone or Email"* and *"Password or 4-Digit PIN"* pre-filled with sample credentials. PRD §7.5 & TRD §2 require **email and password only** (Supabase Auth). Follow TRD in M3.
5. **Admin Orders card gaps (Design vs PRD/TRD):**
   - Mockup shows a single flat list of items and one status stepper per card, whereas PRD/TRD allow **multiple orders per table session**, each with its own status and next-step button (`Start Preparing` / `Mark Served`).
   - Mockup omits the `pending_approval` state (approval mode), `part_paid` badge (with balance due), and the amber *"Customer says paid, please verify"* Confirm/Reject chip.
   - `Mark as Paid` sheet omits an editable amount field (defaulting to balance due) for partial payments.
6. **Customer Screen 1 & 3 gaps (Design vs PRD/TRD):**
   - Screen 1 has no visual mockup for **out-of-stock** greyed-out items or **ordering paused** banner.
   - Screen 3 has no visual mockup for **`pending_approval`**, **`part_paid`**, the **UPI fallback (UPI ID + Copy button)**, **`I have paid`** button, or **closed table thank-you** state.
   - Screen 1–3 hardcode `5% GST` and round rupee math (e.g., ₹450 × 5% = ₹23); real app computes integer paise on the server using restaurant settings (`prices_include_tax`, `tax_percent`, `service_charge_percent`).
7. **Admin QR Codes & Settings gaps:**
   - QR Codes design shows Rename + Generate + Download/Print/PDF, but omits per-table **Regenerate QR** and **Add/Remove table** controls specified in PRD §7.3 / TRD §9.
   - Settings design omits **restaurant logo upload** and the **prices include tax** toggle specified in PRD §7.4 / TRD §6.
8. **Broken relative links in mockups:** Customer `screen_1_menu/code.html` has leftover `data-img="../../images/..."` and `href="../cart/Cart.html"` strings; ignore them when building React components.
9. **Sample prices differ across folders:** e.g., Paneer Butter Masala is `₹280` in `user_ui` vs `₹320` in `admin_ui`. Irrelevant for production (prices come from DB), just noted here.
10. **Icons loading:** Stitch HTML pulls `Material Symbols Outlined` from Google Fonts CDN; confirm in M3/M6 whether to load Google Material Symbols Outlined or install an icon package.

---

## 6. M3 Implementation Notes (Admin Auth, Shell & Settings)

- **Icons:** Using `lucide-react` (already installed via shadcn) instead of Google Material Symbols CDN so icons bundle locally with zero extra network font requests.
- **Session & Route Protection:** Implemented in `src/proxy.ts` (Next.js 16 replacement for `middleware.ts`), verifying sessions with `supabase.auth.getUser()` and refreshing cookies on `/admin/*`.
- **Cache Components:** With `cacheComponents: true` in `next.config.ts`, auth-reading Server Components (`LoginGate`, `AdminPanelShell`, `SettingsContent`) sit behind `<Suspense>` boundaries.
- **Admin Shell:**
  - Desktop (`lg+`): sticky 240px left sidebar (`w-60`) with logo/name header, 4 links, dynamic `Accepting Orders` / `Orders Paused` status badge, and `Logout` action at the bottom. Content sits in a centered `max-w-4xl` container.
  - Phone: sticky top bar with logo + restaurant name, fixed 4-tab bottom nav (`min-h-[64px]`) with `pb-[env(safe-area-inset-bottom)]` paired with `viewportFit: "cover"` in `src/app/layout.tsx`.
- **Settings Enhancements vs. Mockup:** Added restaurant logo upload (client canvas resize to max 512px WebP under 300 KB -> `menu-images/{restaurant_id}/logo-{timestamp}.webp`), read-only `slug`, `Menu prices already include tax` toggle, dynamic ₹100 billing example, unsaved-changes pill, sticky phone `Save Changes` button positioned above the bottom nav, and inline expandable Change Password form inside the Account card.
- **Toasts:** Custom lightweight `ToastProvider` (`src/components/ui/toast.tsx`) styled with the Stitch charcoal toast tokens (`bg-charcoal text-on-charcoal`, positioned above bottom nav on phone and top-right on desktop).

---

## 7. M4 Implementation Notes (Admin Menu Management)

- **Shell Container Width:** Widened `src/app/admin/(panel)/layout.tsx` content container from `max-w-4xl` to `max-w-7xl` so desktop Menu cards render cleanly in 2–4 columns (`grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4`). Kept `max-w-4xl` inside `src/app/admin/(panel)/settings/page.tsx` so Settings layout stays unchanged.
- **Responsive Overlays:** Added reusable `ResponsiveSheet` (`src/components/ui/responsive-sheet.tsx` — bottom sheet with `rounded-t-[20px]` on phone, `max-w-md` right-side drawer on `lg+`) and `ConfirmDialog` (`src/components/ui/confirm-dialog.tsx`).
- **Menu Cards:** Out-of-stock cards use muted surface (`bg-surface-container/50 opacity-75`) with slightly desaturated thumbnail (`grayscale-[35%]`). Items without a photo display a soft-orange initial badge (`bg-primary-container/60`).
- **Popular Indicator:** Shown as an orange pill badge (`Popular`) alongside the veg/non-veg indicator and category name for clearer scannability than plain dot text.
- **Inline Price Edit:** Displays `₹X` pill with pencil icon; tapping opens a rupee input with `Save` and `Cancel` buttons (`Enter` saves, `Escape` cancels).
- **Phone FAB:** Positioned at `bottom-[calc(80px+env(safe-area-inset-bottom))]` above the bottom nav bar, with extra bottom padding (`pb-16`) on mobile so the final card's toggle is never obscured.
- **Dish Photos:** Displayed via `next/image` with `fill`, `sizes="80px"`, and `loading="lazy"`; allowed dynamically by `next.config.ts` `remotePatterns`.

---

## 8. M5 Implementation Notes (Admin QR Codes & Tables)

- **QR Card Actions:** Added `Copy link` button (full-width outline button below `Download` and `Print`) and a `More` (`⋮`) menu containing `Rename`, `Regenerate QR`, and `Remove` (per TRD §9 / prompt §3–4). Raw `qr_token` text is never rendered on screen.
- **Tent-Card Preview & Print:** Shared `TentCard` component used for the on-page preview and `@media print` sheet (A4 portrait, 2×2 grid with dashed cut guides, `height: 274mm` to prevent trailing blank pages). PNG downloads and `jspdf` PDF exports share a matching `1200×1680px` canvas renderer (`src/lib/qr/exportCard.ts`).
- **Active Order Tag:** Cards whose table has an open `table_sessions` row display an amber `Active order` pill next to the label; removing such a table is blocked with a clear dialog.
- **Localhost Warning:** Displays an amber banner at the top of `/admin/qr` whenever `NEXT_PUBLIC_APP_URL` points to `localhost`, `127.0.0.1`, `::1`, or `0.0.0.0`.
- **Print Hiding:** Added `print:hidden` to `AdminNav`, screen content wrapper, and `ToastProvider` notifications so printing outputs only the tent-card(s).

---

## 9. M6 Implementation Notes (Customer Menu — Screen 1)

- **Layout Width:** Centered column capped at `max-w-[480px]` on tablet/desktop (design mockup used `390px`), `min-h-[100dvh]`, safe-area padding on sticky header, cart bar, and bottom sheets.
- **Category Navigation:** Grouped sections with category headings and `IntersectionObserver` scroll-spy; tapping a chip scrolls smoothly to its section while the active orange pill tracks scroll position.
- **Out-of-stock & Paused States:** Unavailable items render muted with a grey `"Out of stock"` pill and grayscale photo (no ADD button). Paused ordering renders an amber banner, hides ADD/stepper controls, and hides the cart bar.
- **Cart Bottom Sheet (TRD/prompt over mockup):** Shows **subtotal only** (no tax/total calculation and no order-level cooking instructions field — those belong to Screen 2 in M7). Conditionally shows `"Taxes are added at checkout"` when `tax_enabled && !prices_include_tax`. Added inline per-item note editing and a delete button per row.
- **Item Card Details:** Shows `Popular` pill when `is_popular` is true, veg/non-veg indicator (`VegIndicator`), `next/image` lazy-loaded `100×100` photo or first-letter placeholder, and a `Max 20` hint when quantity hits 20.
- **Bottom Sheets:** Custom `BottomSheet` component with slide-up animation (`prefers-reduced-motion` safe), drag handle, swipe-down to close, tap-outside/Escape close, body scroll lock, `overscroll-behavior: contain`, and focus trap.

---

## 10. M7 Implementation Notes (Customer Review & Place Order — Screen 2)

- **Layout Width & Chrome:** Centered `max-w-[480px]` column, sticky header with circular Back button, `"Your order"` title, and `Table X` pill, matching Screen 1.
- **Editable Lines:** Each row shows veg indicator, name, `₹price × qty = ₹lineTotal`, inline `"Add a note"` / `"Note: ..."` toggle (`max 120`), `- qty +` stepper (`max 20`), and explicit trash/remove button.
- **Cooking Instructions & Contact:** Whole-order cooking instructions uses a 2-row `<textarea>` with `0/300` counter. Optional name/phone sits inside a collapsible card (collapsed by default) matching prompt §4 (mockup showed a single always-visible text input).
- **Bill Summary:** Uses exact integer-paise `computePricing()` preview matching `public.place_order()`: Subtotal, optional Service charge (`> 0`), optional Tax (`Tax (X%)` or `Includes tax (X%)`), Total, helper note `"Final bill is confirmed when you place the order."`, and `"This will be added to your table's bill"` pill when a table session is already open.
- **Status Stub (`/r/[slug]/status`):** Temporarily reads the `sessionStorage` snapshot saved on successful order placement to show `"Order #X placed"` + total + approval notice when `status === "pending_approval"`. Replaced by live polling/payment in M9.

---

## 11. M8 Implementation Notes (Admin Orders)

- **Multi-order cards (TRD/prompt over mockup):** Each table card groups multiple chronological `OrderBlock`s with per-order status chips, line notes, order notes, next-step buttons (`Approve`/`Reject`, `Start Preparing`, `Mark Served`), and a `Cancel` action with confirmation. Cancelled orders render struck-through and muted.
- **Pending UPI Claim:** Added `PendingPaymentChip` amber verification block with `Confirm` and `Reject` buttons right above orders whenever `has_pending_payment` is true.
- **Mark as Paid Sheet:** Bottom sheet on phone (`rounded-t-[20px]`), centered modal on desktop (`lg+`). Includes method choice (`Cash` / `UPI at counter`) and editable rupee amount input prefilled with `balance_paise` (supports partial payments up to balance due).
- **Close Table Dialog:** Always available in card footer. When blockers exist, explains them in plain language and provides a destructive `Close anyway` action with an optional reason field.
- **Grid & Header:** `grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4`, live `ConnectionDot` (`Live` / `Reconnecting...`), `SoundControl` (`Enable sound` → mute/unmute bell), `Open for 4h+` badge for long-open tables, and `FilterChips` with counts.

---

## 12. M9 Implementation Notes (Customer Status, Bill & Pay — Screen 3)

- **Layout Width & Chrome:** Centered `max-w-[480px]` column matching Screens 1–2, sticky header with circular Back button, `"Order #X"` title (newest non-cancelled order), restaurant name, subtle `"Reconnecting…"` pill on poll backoff, and `Table X` badge.
- **Progress Stepper:** Shows 3 steps (`Received` / `Preparing` / `Served`) normally, expands to 4 steps when `pending_approval` (`Waiting approval` first), and shows a calm `"Cancelled by the restaurant"` card if all orders are cancelled.
- **Running Bill & Orders List:** `BillCard` derives subtotal/service/tax from counted orders (excluding `cancelled` and `pending_approval`) and displays the authoritative `bill_paise`, `paid_paise` (if `> 0`), `balance_paise`, and `PaymentBadge`. `OrderList` displays all orders oldest-first with `"Not added to your bill yet"` for `pending_approval` and muted/strikethrough styling for `cancelled`.
- **Payment Section (TRD/prompt over mockup):** Shows `All paid. Thank you!` when `payment_status === "paid"`. Otherwise handles `pending` claim verification notice, `rejected` gentle retry notice, primary `Pay ₹X with UPI` deep link button with GPay/PhonePe/Paytm chips, fallback `upi_id` + **Copy UPI ID** box, secondary `I have paid ₹X` button with confirm dialog, counter payment info card, and `"Please ask the staff to pay."` fallback when neither method is active.
- **Empty, Closed & Polling States:** Separate `EmptyScreen` (`session = null` on first load) and `ClosedScreen` (`session` existed earlier in this visit and is now `null`, clearing the local cart). Polling runs every 5s while visible (15s backoff on error) with gentle highlight rings on status changes (`motion-reduce:transition-none`).
