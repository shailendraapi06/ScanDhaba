# ScanDhaba Version 2: Product Requirements Document (PRD)

Version 2.0 | Single-restaurant edition | Source of truth for WHAT Version 2 does. The V2 TRD says HOW. These two documents fully replace the Version 1 PRD and TRD.

## 0. Reading rules (for people and AI coding tools)

- This PRD says WHAT; the TRD says HOW. If they seem to disagree, or something is missing, stop and ask the owner. Do not guess.
- Anything not written in these two documents is out of scope: no extra features, screens, routes, tables, columns or libraries.
- Section 4 describes Version 1. It is built and tested and must keep working. Version 2 changes it only where Section 5 says so.
- Words in the Glossary (Section 3) have one meaning everywhere. Use them exactly.
- A feature is done only when every acceptance criterion of that feature passes.
- Screen designs come from the Stitch screenshots in the design folders. If a design is missing for a V2 screen, ask before inventing one.

## 1. Product overview

ScanDhaba is a QR table-ordering system for one restaurant. A QR code sits on each table. The customer scans it, the menu opens in the phone browser (no app install), the customer orders and pays by UPI or at the counter. The owner or one staff member manages orders, menu, QR codes and settings from a simple admin app that works on a phone and on a laptop.

Version 1 (modules M1 to M10a) is complete. Version 2 adds: a public website for the restaurant, an admin editor for that website, a public read-only menu, printable and downloadable bills, a history of all bills and orders with money totals, CSV export, and a much faster menu on customer phones.

The system stays ready for many restaurants (every business row has a restaurant id), but Version 2 serves exactly ONE restaurant. Selling to many restaurants is a later project and is out of scope.

## 2. Goals and non-goals

**Goals of V2**

1. Customers see the menu quickly on slow phones and mobile data.
2. The restaurant has a proper public page (landing page and public menu) that the owner edits without a developer.
3. Every bill can be printed or saved as PDF or JPG.
4. The owner can review all past bills and orders, filter them, see cash and UPI totals, and export them to CSV.

**Not in V2 (planned for later versions, do not build now)**

- Forgot password and custom email, daily email reports.
- Payment gateway and automatic payment confirmation (V1 manual verification stays).
- Staff roles, audit log, push notifications and PWA, kitchen screen.
- Order editing by staff, staff-created orders, discounts, table transfer.
- Item variants and add-ons, Hindi menu, takeaway, feedback, analytics dashboards, GST filing features.
- Multiple restaurants, subscriptions, a platform admin panel.

## 3. Glossary

| Term | Meaning |
| --- | --- |
| Restaurant | The one restaurant using this installation |
| Default restaurant | The restaurant shown on the public website, chosen by the setting DEFAULT\_RESTAURANT\_SLUG |
| Table | A physical table with a label (Table 5) and a secret QR token |
| Table session | One visit at a table, from the first order until staff closes the table. It holds one running bill. A table has at most one open session |
| Order | One batch of items sent with one Place Order tap. A session has many orders |
| Counted order | An order that is not cancelled and not waiting for approval. Only counted orders are in the bill |
| Bill | The final account of ONE table session: all its counted orders, service charge, tax, total and payments. One session equals one bill |
| Bill number | The running number of a bill, shown like SD-000123 |
| Confirmed payment | A payment with status confirmed. Pending or rejected payments are never money received |
| Cash amount | Sum of confirmed payments with method cash |
| UPI amount | Sum of confirmed payments with method upi\_counter or upi\_online |
| Business day | The trading day, starting at the Business day start time (default 00:00) in Asia/Kolkata. A bill belongs to the business day in which its table session was opened |
| Public site | Pages anyone can open without login or QR: the landing page (/) and the public menu (/menu) |
| Restaurant page | The admin screen where the owner edits what the public site shows |

## 4. Version 1 baseline (already built, must keep working)

### 4.1 Customer app (opened from the table QR: /r/{slug}?t={token})

- Screen 1 Menu: search, category chips, item cards with ADD and quantity stepper, item bottom sheet, cart bar and cart sheet. Cart is saved on the phone.
- Screen 2 Review: editable lines, cooking note, optional name and phone, bill preview, Place Order.
- Screen 3 Status and Pay: order progress, running bill, payment status, Pay with UPI, I have paid, pay at counter note, Add more items. It refreshes every 5 seconds while visible.
- Friendly states for missing or invalid QR, ordering paused, closed table.

### 4.2 Admin app (login required)

- Orders: table-wise live cards with items, notes, total, payment status, per-order status buttons, Mark as Paid, confirm or reject customer UPI claims, Close Table, sound alert, filters.
- Menu: categories and items, photos, price edit, stock toggle, archive rule for items used in past orders.
- QR Codes: generate tables, QR cards, download, print, PDF, rename, regenerate, remove.
- Settings: profile, UPI, tax, service charge, accept orders, approval mode, sound, password, logout.

### 4.3 Business rules that stay unchanged

- R1 The first order at a table creates a session; later orders join the open session.
- R2 Order status moves only forward: pending\_approval, new, preparing, served; cancelled is allowed before served.
- R3 Prices are copied into the order at order time; later price changes never change past orders.
- R4 Prices, tax, totals and payment status are calculated only on the server or in the database.
- R5 Payment status of a session is derived: unpaid when confirmed payments are 0, part\_paid when below the bill, paid when equal or above.
- R6 If an item is ordered after a bill was fully paid, the session becomes part\_paid with the new balance.
- R7 Counter payments are recorded by staff (Cash or UPI at counter). Customer online UPI creates a pending claim that staff confirms or rejects.
- R8 The QR contains a secret token. Staff can regenerate it, which kills the old link.
- R9 A table cannot be removed while it has an open session.
- R10 Close Table needs all orders served or cancelled, no pending payment and zero balance, unless staff force closes with confirmation.
- R11 Out-of-stock items cannot be ordered.
- R12 Restaurants cannot see each other’s data.

## 5. Version 2 features

### F1. Fast menu loading on customer phones

Most customers are first-time visitors on mobile data, so the first load decides everything.

- F1.1 Menu content arrives with the first page response when the QR link is opened, with no extra waiting round trip.
- F1.2 Menu data comes from a server cache that refreshes by itself when admin changes menu, prices, stock, settings or profile. Normal delay under 5 seconds, worst case 60 seconds.
- F1.3 Ordering never depends on the cache: the server re-checks price and availability when an order is placed.
- F1.4 Images are delivered at the size shown and lazy loaded below the first screen.
- F1.5 Less code on first load: bottom sheets and rarely used parts load only when opened.
- F1.6 Look, behaviour and flow of the customer app stay the same.

**Acceptance**

- On the production site, mobile Lighthouse with simulated slow 4G and a menu of about 100 items: customer menu Largest Contentful Paint at or below 2.5 seconds and performance score at or above 85; landing page and public menu score at or above 90. Before and after numbers are MEASURED and written in docs/performance-notes.md, never estimated.
- A price or stock change in admin shows on a customer phone within 5 seconds of reloading.
- An order for an item made unavailable moments earlier is still refused by the server.
- All V1 customer tests in Section 8 still pass.

### F2. Restaurant page editor (admin)

Location: Admin, Settings, Restaurant Page (a card inside Settings). The bottom navigation stays at 5 items (Orders, History, Menu, QR Codes, Settings).

| Group | Fields and rules |
| --- | --- |
| Basics | Tagline (max 120 characters), About (max 1500, plain text with line breaks), Features (up to 12 short tags, each max 30 characters, such as Pure Veg or Parking) |
| Contact | Phone and Address (these are the SAME fields as in Settings, edited in either place), WhatsApp number (digits with country code, 8 to 15), Google Maps link (https only), Instagram link and Facebook link (https only) |
| Timings | For each weekday: Closed, or open and close time. Close earlier than open means it closes after midnight. A Copy to all days button |
| Gallery | Up to 10 photos, reorder, delete. Photos are compressed in the browser before upload |
| Public menu | Switch: public menu on or off; show prices; hide out-of-stock items |
| Landing page | Switch: landing page on or off |
| Bill details | Bill prefix (1 to 6 capital letters or digits, default SD), GSTIN (optional, 15 characters, format checked), FSSAI number (optional, 14 digits), Tax label (Tax or GST), Show CGST and SGST split (yes or no), Bill footer message (max 120) |
| Business day | Business day start time (default 00:00) |

A View page button opens the public site in a new tab. One Save button; plain language messages.

**Acceptance**

- Every field saves, survives a refresh, and shows on the public site within 5 seconds of reload.
- Invalid values (http link, bad GSTIN, 11th gallery photo, 13th feature) are refused with a clear message.
- Phone and Address edited here match Settings and the other way round.
- The slug cannot be edited.

### F3. Landing page (/)

A public page for the Default restaurant, mobile first and also good on desktop. Sections appear only if they have data:

1. Hero: logo, name, tagline, buttons View Menu, Call, WhatsApp, Directions.
2. Open now or Closed chip with the next opening time (from Timings).
3. About and Features tags.
4. Popular dishes: items marked popular, available, up to 8, with photo and price (price hidden if the public menu hides prices).
5. Gallery.
6. Location: address and Directions link.
7. Timings (7 days) and Contact.
8. Footer: Privacy link, FSSAI number if set.

- A short note: To order from your table, scan the QR code on your table.
- If the landing page is switched off, / redirects to /menu (or to a short Scan the QR code page if the public menu is also off).
- Search engines may index it (title, description, structured data, sharing image).

**Acceptance**

- Opens without login or QR, no order controls, no table token anywhere.
- Empty sections are hidden; a restaurant with only a name and phone still looks complete.
- Open now is right for the current time in Asia/Kolkata, including after-midnight timings.
- Passes F1 speed targets.

### F4. Public read-only menu (/menu)

- Search, sticky category chips, veg-only filter, item cards with photo, veg dot, name, description, price, Popular tag, Out of stock label.
- No cart, no ADD button, no order. A line explains how to order from the table.
- Obeys the editor switches: menu off shows a friendly Menu not available online page; prices hidden when show prices is off; out-of-stock items removed when hide is on.
- Shows only public information: never ids, tokens, sessions or payment information.

**Acceptance**

- Matches the admin menu (items, prices, stock, categories) within 5 seconds of a change.
- Archived items and empty categories never appear.
- Passes F1 speed targets.

### F5. Bills: print, PDF, JPG

One bill per table session (Decision D1).

- Bill content: restaurant name, address, phone, logo if set, GSTIN and FSSAI if set; bill number; date and time; table label; items (name, quantity, rate, amount); subtotal; service charge if above 0; tax; total; payment lines (method and amount, balance due if any); payment status stamp (PAID, PART PAID, UNPAID); footer message.
- Items from counted orders only. The same item at the same price in different orders is merged into one line.
- Tax display: if the total equals subtotal plus service plus tax, tax is shown as added; if the total equals subtotal plus service, tax is shown as Includes tax (information only). With the GST split switch on, tax is shown as CGST and SGST halves.
- While the table is still open the bill carries the line Provisional bill. It is final when the table is closed.
- Sizes: Thermal 80mm (default), Thermal 58mm, A4. The chosen size is remembered on that device.
- Actions: Print, Download PDF, Download JPG. File name is the bill number, for example SD-000123.pdf.
- Where available: admin Orders card (Bill button), History bill detail, and the customer Status screen after the bill is fully paid (Download bill). On the customer side the bill stays downloadable in the Thank you screen of the same visit.

**Acceptance**

- Print, PDF and JPG look the same on Android Chrome, iPhone Safari and desktop Chrome, with the rupee symbol and Hindi item names shown correctly.
- Bill numbers are unique, sequential and never change.
- Totals on the bill equal the admin card and the History row for the same bill.
- A cancelled or unapproved order never appears on a bill.

### F6. History (admin, new top-level section)

Two tabs: Bills (default) and Orders.

**Bills tab**

- Row: bill number, date and time, table, order numbers (for example #12 #13), items count, bill total, cash amount, UPI amount, balance, payment badge (Paid, Part paid, Unpaid, No charge) and status (Open or Closed). Tap a row for the detail drawer: orders with items and notes, payments with method, amount and time, and the Print, PDF, JPG buttons.
- Filters: date range (default today), status (All, Open, Closed), payment (All, Paid, Unpaid where Unpaid means balance above 0 including part paid), method (All, Cash, UPI where the bill has at least one confirmed payment of that method), table.
- Totals row at the bottom (also a summary card on phones) for ALL bills matching the filters, not only the current page: Bills count, Bills total, Paid total, Cash total, UPI total, Unpaid total.
- Pagination of 25 rows per page.

**Orders tab**

- Row: order number, bill number, table, time, status, items summary, order total. Filters: date range, status, table. Footer: orders count and total of counted orders.

**Rules**

- Bills with a total of 0 (for example all orders cancelled) show the badge No charge and add nothing to Unpaid.
- Cash total plus UPI total always equals Paid total.
- Date filtering uses business days (Glossary).
- Phone numbers of customers are not shown in History.

**Acceptance example** (one business day): Bill A Rs 500 paid in cash; Bill B Rs 300 paid by UPI; Bill C Rs 200 unpaid. The totals row shows Bills total Rs 1000, Cash Rs 500, UPI Rs 300, Unpaid Rs 200. Filtering Unpaid shows only C with totals Rs 200 and Unpaid Rs 200. Filtering Cash shows only A.

- The same example holds for a range of many days and across pages.
- History opens in under 2 seconds for 5000 bills in range.

### F7. CSV export

On the History page: Export buttons Today, Yesterday, Pick a date, Custom range. The Bills CSV uses the same filters as the Bills tab; the Daily summary CSV uses the date range only.

- Two files: Bills CSV (one row per bill) and Daily summary CSV (one row per business day, so every day is available on its own).
- Maximum range 366 days; a clear message if exceeded.
- Files open correctly in Excel and Google Sheets (rupee amounts as plain numbers, Hindi text readable). File names include the dates.
- Customer phone numbers are not exported.

**Acceptance**

- Sum of the Bills CSV totals equals the History totals row for the same filters.
- Daily summary rows add up to the same totals.
- A name starting with = + - or @ cannot run as a formula in Excel.

## 6. Business rules added in V2

- D1 One bill equals one table session. Per-order slips (kitchen tickets) are a later feature.
- D2 Money in History, bills and CSV is calculated from confirmed payments and counted orders only.
- D3 Business day start defaults to 00:00 and is editable in the Restaurant page. Time zone is fixed to Asia/Kolkata.
- D4 Bill number is given when a table session is created, never reused, and keeps the prefix that was set at that time.
- D5 Public pages read only data that the owner chose to publish. Public data never contains ids of tables, sessions, orders or payments.
- D6 Only one restaurant is shown on the public site: the Default restaurant.

## 7. Non-functional requirements

| Area | Requirement |
| --- | --- |
| Speed | Targets in F1; History under 2 seconds for 5000 bills |
| Mobile | Customer and public pages work well on 360px phones; admin works one-handed on a phone and well on a laptop |
| Security | Public pages and APIs expose only allowed public data; every admin screen and export needs login; V1 rate limits stay |
| Accuracy | List totals, bill totals and CSV totals always agree |
| Reliability | If the cache fails, pages fall back to the database; nothing breaks the ordering flow |
| Accessibility | Contrast AA, labels on controls, status never shown by colour alone |
| Privacy | Public site shows no customer data; History and exports hide customer phone numbers |

## 8. Release acceptance checklist

- All F1 to F7 acceptance criteria pass.
- V1 flow still works end to end: scan QR, order, status updates, UPI claim and confirm, Mark as Paid, Close Table, new session at the same table.
- Real phone tests: low-end Android and iPhone Safari for the menu, landing page, bill PDF and JPG; a printed bill on a thermal printer or the closest available test; CSV opened in Excel and Google Sheets.
- Production Lighthouse numbers recorded.
- SQL checks for every V2 migration show 0 failures.

## 9. Design assets needed before building

New Stitch designs (phone and desktop where noted), saved in design/public and design/admin:

- Landing page (phone and desktop) and public menu (phone and desktop).
- Admin: Restaurant Page editor, History (Bills tab with filters and totals row, Orders tab, detail drawer, export menu), bill preview dialog with size selector, admin bottom navigation and sidebar with the new History item.
- Receipt layout for 80mm width; customer Status screen with the Download bill button. Build modules only after their designs exist.

## 10. Decisions and assumptions (already resolved)

| Id | Decision |
| --- | --- |
| D1 | Bill equals table session |
| D2 | Totals come from confirmed payments and counted orders |
| D3 | Business day start is configurable, default 00:00, Asia/Kolkata |
| D4 | Bill numbers are assigned at session creation and keep their prefix |
| D5 | Public pages expose only public fields |
| D6 | One Default restaurant on the public site, set by DEFAULT\_RESTAURANT\_SLUG |
| D7 | Forgot password, gateway payments, roles and the other items in Section 2 are NOT in V2 |
| D8 | Version 2 starts from the repository state after V1 modules M1 to M10a. If the repository differs, report it before building |

## 11. Module map (details in the TRD)

| Module | Content | Features |
| --- | --- | --- |
| M11 | Fast menu foundation | F1 |
| M12 | Restaurant profile and page editor | F2 |
| M13 | Public website (landing page and public menu) | F3, F4 |
| M14 | Bills | F5 |
| M15 | History | F6 |
| M16 | CSV export | F7 |
| M17 | V2 release and verification | All |
