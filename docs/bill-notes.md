# ScanDhaba — Bill Notes (M14)

Reference for bill numbering, receipt rendering, Print/PDF/JPG exports, and tax/GST display rules across Admin Orders and Customer Status.

## 1. Bill Numbering (Migration `011_bills.sql`)

- Table `public.bill_counters` stores `last_no` per `restaurant_id` (RLS enabled, no policies, accessible only to `service_role` and `SECURITY DEFINER` triggers).
- Columns added to `public.table_sessions`: `bill_no integer not null`, `bill_prefix text not null`, `UNIQUE (restaurant_id, bill_no)`.
- Existing sessions are backfilled `1..n` per restaurant ordered by `(opened_at, id)`.
- `BEFORE INSERT` trigger `assign_bill_no()` atomically increments `bill_counters` and snapshots `restaurant_profile.bill_prefix` (fallback `'SD'`). Changing `bill_prefix` later only affects **new** sessions.
- SQL helper `public.bill_label(p_prefix, p_no)` and TypeScript helper `formatBillLabel(prefix, no)` in `src/lib/bill/format.ts` both format labels identically (e.g. `SD-000123`).
- `place_order` and other V1 functions/views are untouched.

## 2. Worked Calculation & Display Examples

All money values are integer paise (`₹180.50` = `18050`). Total (`bill_paise`) always comes authoritatively from `session_summary` / `orders`.

| Scenario | Inputs (paise) | Computed `taxMode` | Tax Rows Rendered | Payment Rows & Stamp |
| --- | --- | --- | --- | --- |
| Tax added (5%) | `subtotal=10000`, `service=0`, `tax=500`, `bill=10500`, `tax_label="GST"`, `show_gst_split=false`, `paid=0`, `balance=10500` | `added` | `GST`: `₹5` | `Balance due`: `₹105` · Stamp: `UNPAID` |
| Tax included (5%) | `subtotal=10500`, `service=0`, `tax=500`, `bill=10500`, `tax_label="GST"`, `show_gst_split=false`, `paid=10500`, `upi=10500`, `balance=0` | `included` | `Includes GST`: `₹5` (informational) | `UPI`: `₹105` · Stamp: `PAID` |
| Mixed orders (some added, some included) | `subtotal=20500`, `service=0`, `tax=1000`, `bill=21000`, `tax_label="Tax"`, `show_gst_split=false`, `paid=0`, `balance=21000` | `mixed` | `Tax`: `₹10` (Total stays authoritative `₹210`) | `Balance due`: `₹210` · Stamp: `UNPAID` |
| GST split (odd paise, 5%) | `subtotal=10100`, `service=0`, `tax=505`, `bill=10605`, `show_gst_split=true`, `tax_percent=5`, `paid=0`, `balance=10605` | `added` | `CGST 2.5%`: `₹2.52` (`floor(505/2)`)<br>`SGST 2.5%`: `₹2.53` (`505 - 252`) | `Balance due`: `₹106.05` · Stamp: `UNPAID` |
| Part paid (Cash + UPI) | `subtotal=50000`, `service=2500`, `tax=2625`, `bill=55125`, `cash=20000`, `upi=15000`, `paid=35000`, `balance=20125`, `payment_status="part_paid"` | `added` | `GST`: `₹26.25` (plus `Service charge`: `₹25`) | `Cash`: `₹200`, `UPI`: `₹150`, `Balance due`: `₹201.25` · Stamp: `PART PAID` |
| No-charge bill (all cancelled) | `subtotal=0`, `service=0`, `tax=0`, `bill=0`, `cash=0`, `upi=0`, `paid=0`, `balance=0`, `payment_status="no_charge"` | `none` | *(none)* | *(none)* · Stamp: *(none)* · Table shows `No chargeable items` |

Notes:
- **Never** prints `"Tax Invoice"` anywhere on the receipt.
- **Never** prints item notes (`order_items.note`).
- `"Provisional bill"` appears **only** while the session status is `"open"`.
- `customer_name` and `customer_phone` are **never** included in `admin_bill_detail` or `/api/public/session`.

## 3. Paper Sizes, Print & Export

One shared component (`src/components/bill/BillSheet.tsx`) and preview dialog (`src/components/bill/BillDialog.tsx`):

- **Thermal 80mm** (`thermal80`, default): `302px` CSS width (~80mm).
- **Thermal 58mm** (`thermal58`): `219px` CSS width (~58mm).
- **A4** (`a4`): `794px` CSS width (~210mm, printed/exported with `10mm` margins and `190mm` content width).
- Selected size is remembered in `localStorage` under `scandhaba.billSize` (wrapped in `try/catch`).
- The preview scales down smoothly to fit the dialog/phone viewport while exports & print always target the **unscaled** off-screen `#bill-print-root` mounted via `createPortal` into `document.body`.
- **Print**: Injects a temporary `@page` + `@media print` stylesheet hiding `body > *:not(#bill-print-portal)`, triggers `window.print()`, and removes the style on `afterprint` (with a 60s safety fallback).
- **JPG** (`{label}.jpg`): Captured via `html-to-image` `toJpeg` (`pixelRatio` 2–3, white background, `waitForFonts: true`, blank-canvas retry once for Safari, logo CORS fallback that hides `data-bill-logo="true"` and retries if a remote image fails/taints canvas).
- **PDF** (`{label}.pdf`): Image-based PDF built with `jspdf` from the captured receipt JPEG so `₹` and Devanagari/Hindi characters render identically across all devices without embedding custom TTF fonts. Thermal PDFs use exact `80mm` or `58mm` width and dynamic height; A4 PDFs slice tall receipts cleanly across multiple pages with `10mm` white margins.

## 4. Known Limitations & Confirmations

1. **Image-based PDF:** Because `jsPDF` wraps a high-DPI JPEG raster rather than vector PDF text, text inside the PDF is not selectable/searchable — this guarantees reliable rupee symbol (`₹`) and Devanagari rendering.
2. **GST split percentage:** In split mode (`show_gst_split = true`), the displayed half percentage (e.g. `CGST 2.5%` / `SGST 2.5%`) uses the restaurant's **current** `restaurant_settings.tax_percent`. Historic bills keep exact stored `tax_paise` amounts even if `tax_percent` changes later.
3. **Accountant confirmation:** Before issuing bills as formal tax invoices, the restaurant owner's accountant should confirm the bill numbering series (`bill_prefix`), tax label/wording, and GST compliance rules (this receipt intentionally says `"Bill"`, not `"Tax Invoice"`).
4. **Safari / iOS real-device testing:** Capture retry logic and CORS fallback are in place, but printing and PDF/JPG downloads should be smoke-tested on a physical iPhone (Safari) and Android Chrome device.
5. **No dedicated Stitch receipt design:** No dedicated bill receipt, preview dialog, or Download bill button mockup existed in the design folders; components use a clean standard receipt layout and match the existing ScanDhaba visual tokens.
