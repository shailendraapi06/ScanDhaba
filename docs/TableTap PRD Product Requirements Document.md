# ScanDhaba: Product Requirements Document (PRD)

Version 1.0 | QR table-ordering system for restaurants | Source of truth for WHAT we build (the TRD covers HOW)

## 1. Overview

ScanDhaba lets a restaurant customer scan a QR code on their table, see the menu on their phone browser, place an order, and pay. The restaurant owner or one staff member manages everything from a simple admin app on a phone, tablet or laptop. No app install, no training, no extra hardware.

The product will be built first for one local restaurant, then sold to many restaurants. So it must be multi-restaurant (multi-tenant) from day one, even if only one restaurant uses it at launch.

## 2. Problem and goals

**Problems today**

- Staff spend time taking orders and carrying menus; orders get written wrongly.
- Owners do not have one clear view of which table ordered what and who has paid.
- Many customers pay after eating, so a payment flow that needs the customer to keep one screen open does not work.

**Goals**

1. Customer can order in 4 taps or fewer from scanning the QR.
2. Owner sees every table, its items, bill and payment status on one screen.
3. Payment status is always correct, whether the customer pays online or at the counter.
4. A non-technical shopkeeper can run the system alone with no training.
5. The product is simple enough to sell and onboard a new restaurant in under one hour.

**Non-goals (not in MVP)**

- Delivery, takeaway, loyalty points, coupons, inventory, staff roles, kitchen printers, multi-language menu, reports and analytics.

## 3. Users

| User | Description | Needs |
| --- | --- | --- |
| Customer | Dine-in guest on their own phone, usually one hand, may be on slow mobile data | Fast menu, easy cart, clear bill, can pay now or later |
| Owner / Staff (Admin) | One person managing orders, menu and payments, often on a phone | Big buttons, table-wise cards, almost no menus to learn |
| Platform owner (you) | Sells and onboards restaurants | Easy setup of a new restaurant, QR codes, basic support access |

## 4. Key concepts (read this first, it prevents conflicts)

Every screen, API and table in this project must use these terms in exactly this meaning.

- **Restaurant**: one customer of the product. All data belongs to a restaurant.
- **Table**: a physical table with a label (Table 5) and a secret QR token.
- **Table session**: one visit at a table, from the first order until staff closes the table. It holds the running bill. Only one open session per table at a time.
- **Order**: one batch of items sent to the kitchen in one tap of Place Order. A session can have many orders (customer adds more items later).
- **Bill**: the total of all orders in a session that are not cancelled and not waiting for approval.
- **Payment**: a record of money received against a session (cash, UPI at counter, or online UPI).
- **Admin card**: the table-wise card in the admin Orders screen. One card equals one open table session.

## 5. Product scope by phase

**MVP (Phase 1)**

- Customer app (3 screens), admin app (4 sections), QR generation, live orders, manual Mark as Paid, UPI pay button with staff verification.

**Phase 2**

- Admin alerts that work when the screen is off (PWA + push), approval mode polish, order history page.

**Phase 3**

- Payment gateway so online UPI payments become Paid automatically, daily summary, restaurant self-signup.

## 6. Customer app requirements

Only 3 screens. Cart, item details and payment choices are bottom sheets or sections inside these screens, never separate pages.

### Screen 1: Menu

- Entry only through the table QR link. Shows restaurant name and a visible Table label.
- Search, sticky category chips, item cards with photo, veg or non-veg dot, name, short description, price, and an ADD button that becomes a quantity stepper.
- Items marked Out of stock are shown greyed with no ADD button. Hidden categories with no available item are not shown.
- Tapping an item opens a bottom sheet with larger photo, description, an optional note, quantity and Add button.
- A sticky cart bar appears once the cart has items: item count, subtotal and View Order. It opens a cart bottom sheet to edit quantity, remove items and continue.
- The cart is saved on the device so a refresh does not lose it.
- If the restaurant has paused ordering, the menu is viewable but ordering is disabled with a clear message.

### Screen 2: Review and place order

- Editable item list, cooking instructions, bill summary (subtotal, tax, total), table label.
- Optional name or phone field (not mandatory).
- One primary button: Place Order with the total. Back returns to the menu with the cart intact.
- On success, goes to Screen 3. On failure (item out of stock, price changed, ordering paused), shows a clear message and lets the customer fix the cart.

### Screen 3: Order status, bill and payment

- Shows all orders of the current table session with a status per order: Received, Preparing, Served.
- Running bill with payment status: Unpaid, Part paid (shows balance due), or Paid.
- Payment section: Pay Now with UPI, and Pay Later at Counter (just an information message, no action needed).
- Add more items button goes back to Screen 1; the new order joins the same session and bill.
- Scanning the same table QR again later opens this screen if the table has an open session, so the customer can come back and pay any time.
- When the table is closed by staff, the screen shows a thank you message and the customer starts fresh next time.

## 7. Admin app requirements

Only 4 sections: Orders, Menu, QR Codes, Settings. Phone first, desktop friendly. Plain language, big buttons, maximum 2 taps for common jobs.

### 7.1 Orders (home)

- Summary strip: Active Tables, Unpaid Amount, Today’s Total.
- Grid of table cards, one per open table session. Each card shows everything without opening anything: table label, time since first order, all items with quantity and notes (grouped by order), total bill, payment status badge with method, and order status.
- Actions on the card: move each order block to its next status with its own button (Start Preparing, Mark Served), Mark as Paid (Cash or UPI at counter, with amount defaulting to balance due), Close Table.
- Close Table is allowed when the bill is fully paid and all orders are served or cancelled. Staff can force close with a confirmation (for walkouts or special cases).
- New orders get a NEW tag, highlight, and a sound alert if enabled.
- Filters: All, Unpaid, Preparing, Served.
- If a customer taps I have paid on the UPI flow, the card shows an amber chip: Customer says paid, please verify, with Confirm and Reject buttons.

### 7.2 Menu

- Search, category chips, add item button.
- Item card shows photo, veg dot, name, category, price, and an In stock toggle on the card.
- Tap price to edit inline; Add or Edit item opens a bottom sheet or side drawer with photo, name, category, price, description, veg or non-veg, popular toggle.
- Delete asks for confirmation. Items already used in past orders are archived instead of permanently deleted so history stays correct.
- Manage categories: add, rename, reorder, delete (a category with items cannot be deleted until empty or moved).

### 7.3 QR Codes

- Enter number of tables and Generate. Creates tables with labels Table 1..N and a unique QR for each.
- Each QR card: QR image, table label, restaurant name, Download and Print. Also Download All as PDF.
- Rename a table, add a table, remove a table. Removing a table that has an open session is blocked.
- Regenerate QR for a table (invalidates the old one) in case a QR is misused.

### 7.4 Settings

- Restaurant profile: name, logo, phone, address.
- Payments: owner UPI ID, toggle Online payment (UPI), toggle Pay at counter.
- Billing: tax percentage and on or off, optional service charge, whether menu prices already include tax.
- Ordering: Accept orders on or off, Staff approves new orders on or off (default off).
- Notifications: sound alert on or off.
- Account: change password, logout.

### 7.5 Login

- Email and password. One screen, nothing else.

## 8. Business rules

**Orders and sessions**

1. The first order at a table with no open session creates a session. Later orders join the open session.
2. Order statuses: Pending approval (only when approval mode is on), New, Preparing, Served, Cancelled. They only move forward, except Cancelled which staff can set before Served.
3. Customers cannot cancel orders themselves in MVP. They ask staff.
4. Prices are taken from the menu at the moment of order and saved with the order; later price changes never alter past orders.
5. Out-of-stock items cannot be ordered. If an item becomes unavailable while a customer has it in the cart, order placement shows which item to remove.

**Payments**

6. Payment status of a session is calculated, never typed by hand: Unpaid when confirmed payments are zero, Part paid when they are below the bill, Paid when they equal or exceed the bill.
7. If a customer adds an item after the bill was fully paid, the session becomes Part paid with the new balance due. This is expected and must be shown clearly.
8. Counter payments are recorded by staff using Mark as Paid with method Cash or UPI at counter.
9. In MVP, online UPI uses the owner’s UPI ID. The customer pays in their UPI app and taps I have paid. This creates a pending payment that staff must confirm. It is never marked Paid automatically until Phase 3.
10. In Phase 3, gateway confirmation updates the payment automatically, and the manual confirm step is only a fallback.

**Tables and QR**

11. The QR contains a secret token, not just the table number, so people cannot order for other tables from home by guessing the URL.
12. Staff can regenerate a table QR at any time.

## 9. Non-functional requirements

| Area | Requirement |
| --- | --- |
| Performance | Menu loads in under 3 seconds on 4G; images are compressed and lazy-loaded |
| Mobile | Customer app works well on small Android phones (360px wide) and iPhones; touch targets at least 48px |
| Reliability | A failed network call never loses the cart; errors show plain messages and a retry button |
| Security | Customers cannot read or change other tables’ data; prices and totals are calculated on the server only |
| Usability | A shopkeeper can use every admin screen without instructions |
| Accessibility | Text contrast meets WCAG AA; status never shown by color alone |
| Data | Restaurants cannot see each other’s data (strict separation) |
| Browser | Latest Chrome and Safari on Android and iOS; desktop Chrome and Edge |

## 10. Success metrics

- A customer places an order in under 90 seconds from scan.
- At least 80 percent of orders at the pilot restaurant come through the system within two weeks.
- Staff can mark a payment in 2 taps; zero wrong payment statuses reported in the pilot.
- Onboarding a new restaurant (menu, QR, settings) takes under one hour.

## 11. Assumptions and open questions

- Assumption: pilot restaurant is in India; currency is Rs and payment is UPI, cash and optionally cards at the counter.
- Assumption: customers are not asked to log in; the table QR is the only identity.
- Open: does the restaurant need GST invoice printing? (Not in MVP; plan for a printable bill later.)
- Open: should staff approval of orders be on by default for walk-in heavy restaurants? Default is off for simplicity.
- Open: which payment gateway to use in Phase 3 (Razorpay or Cashfree), to be decided after checking current fees.
