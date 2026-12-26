# ScanDhaba — Onboarding a New Restaurant (V2)

Plain-language guide for setting up a new paying restaurant on ScanDhaba V2 from start to go-live.

## Step 1: Create the Owner's Login in Supabase

1. Open your **production Supabase project** → **Authentication** → **Users**.
2. Click **Add user** → **Create new user**.
3. Enter the owner's email and a strong password (share it securely with the owner, and ask them to change it inside **Settings → Account** after first login).
4. Keep **Auto Confirm User** switched **ON**.

## Step 2: Run the Onboarding SQL Template

1. Copy `supabase/onboarding/new_restaurant.sql.example` locally (never commit real emails or phone numbers to git).
2. Edit the variables at the top of the `DO $$ DECLARE` block:
   - `v_name`: Restaurant display name (e.g. `Sharma Family Dhaba`)
   - `v_slug`: Short URL name, lowercase letters/numbers/hyphens only (e.g. `sharma-dhaba`)
   - `v_owner_email`: Exact email used in Step 1
   - `v_phone`: Optional contact phone (or `NULL`)
   - `v_table_count`: Number of tables to create (default `10`)
3. Paste into **Supabase SQL Editor** and click **Run**.
4. Confirm the **Messages** tab prints `DONE!` (the script is safe to re-run — it never duplicates rows or deletes data).

This creates:
- The restaurant row (plus automatic `restaurant_settings` **and** automatic `restaurant_profile` rows via triggers)
- Owner membership link
- Tables `Table 1` .. `Table N` with unique 128-bit secret QR tokens
- 6 empty starter categories (`Starters`, `Main Course`, `Breads`, `Rice`, `Drinks`, `Desserts`)

> **Public Website env var (V2):** Confirm `DEFAULT_RESTAURANT_SLUG` in Vercel Production matches `v_slug` above (never `demo-dhaba`), then redeploy if you changed it.

## Step 3: Owner First Login & Settings (`/admin/settings`)

1. Open `https://<your-production-domain>/admin/login` and sign in.
2. Go to **Settings**:
   - Check restaurant name, phone, address, and upload a logo (square PNG/JPEG/WebP looks best).
   - Enter the restaurant's **UPI ID** (e.g. `name@bank`) and test it on a phone.
   - Choose payment toggles (**Online payment (UPI)** and/or **Pay at counter**).
   - Configure **Tax** (on/off, %, and whether menu prices already include tax) and **Service charge**.
   - Confirm **Accept orders** is **ON**.
   - Keep **Staff approves new orders first** **OFF** unless the restaurant experiences prank orders.
   - Tap **Save Changes**.

## Step 4: Set Up the Restaurant Page & Bill Details (`/admin/settings/restaurant-page`)

Open **Settings → Restaurant Page**:
- Fill **Basics**: tagline, about text, and feature tags (e.g. `Pure Veg`, `Family Dining`, `Parking`).
- Fill **Contact & Links**: WhatsApp number (with country code), Google Maps link, Instagram/Facebook links (`https://` only). Phone and Address are shared with Settings.
- Set **Timings** for all 7 days (use **Copy to all days** to save time; closing time earlier than opening time handles after-midnight hours).
- Upload up to **10 Gallery photos** (compressed automatically in the browser).
- Choose **Website switches**: landing page on/off, public menu on/off, show prices, hide out-of-stock items.
- Fill **Bill details**: **Bill prefix** (e.g. `SD`, 1–6 uppercase letters/digits — applies to new bills), optional **GSTIN** (15 chars) and **FSSAI** (14 digits), **Tax label** (`Tax` or `GST`), **Show CGST/SGST split**, and **Bill footer** message.
- Confirm **Business day start time** (default `00:00` IST — e.g. set `04:00` if the restaurant closes after midnight).
- Tap **Save Changes**, then tap **View page** to preview `/` and `/menu`.

> **Accountant reminder:** Have the restaurant's accountant confirm the bill prefix, GSTIN, tax label, and wording before treating bills as formal tax invoices.

## Step 5: Add Menu Items (`/admin/menu`)

1. Use **Manage categories** to rename, reorder, or add categories.
2. Add each dish with: name, category, price in rupees, veg/non-veg, optional short description, and a clear photo (automatically compressed before upload).
3. Mark top sellers as **Popular** (up to 8 available popular dishes appear on `/`).
4. Test the **In stock / Out of stock** toggle once so the owner knows how to hide sold-out items instantly.

## Step 6: Generate & Print QR Codes (`/admin/qr`)

1. **Important:** Open `/admin/qr` from your **live production domain** (never `localhost` or a temporary preview link). Verify the yellow localhost warning banner is **not** showing.
2. Adjust table count or rename tables (e.g. `AC 1`, `Garden 2`) if needed.
3. Click **Download All as PDF** or **Print All**.
4. Print on thick cardstock / laminated tent cards or waterproof acrylic stands so spills don't damage them.
5. **Before sticking them down:** scan at least 2 cards with a real phone camera to confirm they open the right restaurant name and exact table label.

## Step 7: Owner Training on History & CSV Export (`/admin/history`)

Show the owner:
- How **Bills** (default tab) vs **Orders** tabs work, and how the bottom **Totals row** sums *all* matching bills across pages (`Cash + UPI = Paid`).
- How to filter by date preset (`Today`, `Yesterday`, `Last 7 days`, `This month`, `Custom range`), status, payment, method, and table.
- How to tap any bill row to open the drawer and **Print / Download PDF / Download JPG**.
- How to tap **Export** to download **Bills CSV** (uses active filters) or **Daily summary CSV** (all bills in the date range, ignores filters) for Excel or Google Sheets.

---

## One-Page Staff Cheat Sheet (10-Minute Training)

*Print and keep near the counter.*

### Opening the Counter Screen
- Open `/admin` on the restaurant phone/tablet, log in, and keep the screen **on** (plugged into a charger).
- Tap **Enable sound** once at the start of every shift so new orders ring.

### Every Order Moves Through 3 Buttons
1. **NEW (amber border):** Tap **Start Preparing** when the kitchen begins making it.
2. **PREPARING:** Tap **Mark Served** when food reaches the table.
3. **Approval mode (if ON):** Tap **Approve** to accept the order or **Reject** to cancel it.

### Taking Payment
- **Cash / Counter UPI:** Tap **Mark as Paid** → pick **Cash** or **UPI at counter** → check the amount → **Confirm**. Partial payments are supported.
- **Customer tapped "I have paid" (amber verify box):**
  1. **FIRST** check your own GPay / PhonePe / Paytm / bank app for the exact amount.
  2. Money received? Tap **Confirm**.
  3. Money NOT received? Tap **Reject** (the customer gets a gentle message to try again or pay at the counter).

### Printing Bills & Checking Past Sales
- **Need a bill?** Tap the **Bill** button on any table card to pick **80mm**, **58mm**, or **A4** and tap **Print**, **PDF**, or **JPG**.
- **Looking for an old bill or today's total?** Open **History** in the navigation bar to search past bills, check Cash/UPI totals, reprint any bill, or **Export** a CSV.

### Closing a Table
- Once all orders are **Served** (or cancelled) and the bill shows **Paid**, tap **Close Table**.
- The next customer who scans that table starts a fresh bill automatically.
- **Never close a table before checking payment.** Use **Force close** only for mistakes or walk-outs, and write a short reason.

### Quick Fixes
- **Dish finished?** Go to **Menu** → turn off its **In stock** switch.
- **Kitchen slammed?** Go to **Settings** → turn off **Accept orders** temporarily.
- **QR card torn or shared online?** Go to **QR Codes** → `⋮` → **Regenerate QR** → print the new one immediately.

---

## Go-Live Day Checklist

- [ ] `DEFAULT_RESTAURANT_SLUG` verified on Vercel Production (matches the real restaurant slug).
- [ ] Restaurant Page (`/admin/settings/restaurant-page`) filled in: timings, contact, gallery, bill prefix, FSSAI/GSTIN (if applicable), business day start.
- [ ] Restaurant contact placeholder replaced in `src/app/(public)/privacy/page.tsx`.
- [ ] Production QR cards placed on every table and scanned once to verify table numbers.
- [ ] Counter phone/tablet logged into `/admin`, connected to charger, sound enabled, Wi-Fi + mobile data backup ready.
- [ ] One real test order placed from Table 1, marked Preparing → Served, paid, bill printed/downloaded (PDF + JPG), checked in **History**, exported as CSV, and table closed cleanly.
- [ ] Real ₹1–₹10 UPI test payment completed into the owner's bank account via the QR link **and** via Copy UPI ID fallback.
- [ ] Staff knows where the paper bill pad is in case of power or internet outage.
- [ ] Owner has the ScanDhaba support phone number saved.
