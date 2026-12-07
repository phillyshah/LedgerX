# LedgerX

A secure, shared expense tracker for households and teams. Log spending, scan receipts, run reports, and stay on the same page — all from one clean interface.

---

## Table of Contents

- [Getting Started](#getting-started)
- [Signing In](#signing-in)
- [Dashboard Overview](#dashboard-overview)
- [Adding a Transaction](#adding-a-transaction)
- [Receipt Scanning & OCR](#receipt-scanning--ocr)
- [Email Inbox (Forward Receipts by Email)](#email-inbox-forward-receipts-by-email)
- [WhatsApp (Text LedgerX)](#whatsapp-text-ledgerx)
- [Viewing Editing & Searching Transactions](#viewing-editing--searching-transactions)
- [Uploading Receipts](#uploading-receipts)
- [Spending Charts](#spending-charts)
- [Exporting Your Data](#exporting-your-data)
- [Reports](#reports)
- [Surgeon NPI Lookup](#surgeon-npi-lookup)
- [Credit Card Reconciliation](#credit-card-reconciliation)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Account Settings](#account-settings)
- [Managing Households](#managing-households)
- [Admin Features](#admin-features)
- [Tax Center](#tax-center)
- [Household Admin Role](#household-admin-role)
- [Contractor Role](#contractor-role)
- [FAQ & Troubleshooting](#faq--troubleshooting)
- [Tech Stack](#tech-stack)
- [Developer Setup](#developer-setup)

---

## Getting Started
<!-- roles: contractor, member, admin -->

LedgerX is built for households and small teams that want a shared, organized way to track expenses. Whether you're splitting costs with roommates, logging business receipts, or managing a family budget, LedgerX keeps everything in one place.

**What you can do:**

- Log expenses with vendor, amount, date, category, and notes
- Scan receipts with OCR — fields fill in automatically
- Attach multiple receipt photos or PDFs to any transaction
- See spending summaries and charts right on your dashboard
- Export data as CSV or PDF with receipt images embedded
- Belong to multiple households and track each one separately
- Admins can manage users, households, and categories

---

## Signing In
<!-- roles: contractor, member, admin -->

1. Open the app at **ledger.90ten.life** in your browser.
2. Enter your **username** and **password**.
3. Click **Sign In**.

> **Note:** LedgerX uses username-based login — no email required to sign in. If you don't have an account yet, ask your admin to create one for you.

### First time here? Take the tour

The login screen has a **Take a quick tour** button that opens a 7-step walkthrough — receipt capture, email forwarding, organization, charts, and settings. The first time you visit the app it opens automatically, but you can launch it again any time, in English or Portuguese.

**Forgot your password?**

If you've added an email to your account (in Settings), click **Forgot password?** on the login screen and a reset link will be emailed to you. If you haven't set an email yet, ask your admin to reset it.

---

## Dashboard Overview
<!-- roles: member, admin -->

After signing in you'll land on your **Dashboard** — your home base.

### Summary Cards

Four cards at the top give you an at-a-glance spending snapshot:

| Card | What it shows |
|---|---|
| **Today** | Total spent today |
| **This Week** | Total spent in the last 7 days |
| **This Month** | Total spent in the current calendar month |
| **Transactions** | Total number of transactions recorded |

### Quick Actions

The **Add Transaction** button is the prominent green card at the top — that's the main thing you'll do every day. **Export Data** and **Reports** sit just below as small text links, since you'll only reach for them now and then.

| Action | What it does |
|---|---|
| **Add Transaction** | Opens the form to log a new expense |
| **Export Data** | Download your transactions as CSV or PDF |
| **Reports** | View filtered spending reports |

If you belong to multiple households, use the **household selector** to switch between them. Everything — transactions, exports, charts — is scoped to the selected household.

### Home button (the logo)

The **LedgerX logo** in the top-left corner is a **Home button** on every screen, desktop and mobile. Wherever you are — several levels deep in a report, a management screen, or an open form — tap the logo to jump straight back to your home screen (it closes any open panel and scrolls to the top). It's the quick way out if you ever feel stuck.

### Account menu (top-right avatar)

The header shows a single **avatar** icon on the right — a dropdown that contains **Settings**, **Help**, and **Sign out**, with the app version at the bottom. Tapping outside the menu (or pressing **Esc**) closes it. (The **What's New** link now lives in the footer at the bottom of the page — see below.)

### Collapsible Sections

The home screen leads with your main actions and your **Transactions** list. Spending summaries and charts are folded into a single **Insights** section that starts collapsed — open it when you want the numbers. Each major area (**Email Inbox**, **Transactions**, **Network Estimates**, **Insights**) has a small chevron (▾) next to its title. Tap the section title to collapse it; tap again to expand. Your choices stick on this device across reloads, so you can hide the parts you don't use day-to-day and keep the page tidy.

The **Estimates** and **Invoices** screens each carry their own **Submit** button, so you can start a new one without returning to the home page.

The **Email Inbox** section only appears when you have at least one forwarded item waiting to be reviewed.

---

## Adding a Transaction
<!-- roles: contractor, member, admin -->

1. Tap **Add Transaction** from the Dashboard.
2. Fill in the details:
   - **Household** — Which household this expense belongs to
   - **Date** — When the purchase was made
   - **Amount** — Total cost
   - **Vendor** — Store name, restaurant, etc.
   - **Category** — Choose from your household's categories
   - **Notes** — Any extra details (optional)
   - **Receipt** — Attach a photo or PDF (optional)
3. Click **Save receipt**.

**Logging several at once?** Tick **"Keep adding receipts after this one"** above the Save button. The form will reset and stay open so you can rip through a stack of receipts without reopening the dialog. Press **Esc** at any point to close.

**Tip:** If you've logged a purchase from the same vendor before, the category may auto-fill based on your history.

---

## Receipt Scanning & OCR
<!-- roles: contractor, member, admin -->

LedgerX can read your receipt and fill in the form automatically.

### How it works

1. When adding a transaction, attach a receipt image (JPG, PNG, or PDF).
2. The app scans the first receipt automatically and extracts:
   - Vendor name
   - Total amount
   - Date
   - Any handwritten notes on the receipt
3. Review the auto-filled fields and adjust anything the scan missed.

The receipt scanner deliberately stays focused on these four fields — it
won't try to itemize what was eaten or break out tax, tip, or payment
method. Category is auto-filled separately based on the vendor (see
**Vendor → Category mapping**), so you don't have to confirm a category
the OCR guessed. Invoices are different — uploading an invoice still
extracts the full set of invoice fields (number, service period, due
date, etc.).

### Tips for best results

- **Good lighting** makes a big difference — avoid glare and shadows.
- **Flat receipts** scan better than crumpled ones.
- **Thermal paper fades** — scan or photograph soon after purchase.
- The scan runs on the **first attached file only**. Add additional receipts after.
- **The scanner is told today's date, so two-digit years read correctly.** Many receipts print the year as two digits — `08/12/26`. The scanner is now given the current date every time and told to expand a short year to the most recent one that isn't in the future, so `26` becomes 2026 rather than a guess.
- **Dates that still come back as 2023 are corrected automatically.** Any scanned date landing in 2023 is moved forward to the most recent year that doesn't put it in the future. This applies to receipts, invoices and card statements, however they arrive — the app, email, or WhatsApp.
  - **If you are filing a genuinely old 2023 receipt**, this will get it wrong. Correct the date by hand before saving; nothing stops you.
  - One thing is deliberately left alone: a card statement whose billing period you entered as 2023 — what you typed wins over what the scanner read. Invoice *due* dates are also allowed to sit in the future, since that's normal.
- **Date check**: if the form still shows a date more than 90 days in the past after scanning, a yellow warning appears. Just correct the year and save.

---

## Templates (Save Once, Reuse Forever)
<!-- roles: contractor, member, admin -->

For recurring entries (rent, utilities, monthly retainers, weekly
cleaning), save a template once and reuse it in one click.

### Saving a template

1. On **Add Transaction** or **Submit Invoice**, fill the form as usual.
2. Tick **Save as template** at the bottom of the form and give it a
   name like "Monthly Rent" or "Comcast Internet".
3. Hit **Save** — the transaction saves *and* the template is stored.

### Using a template

1. Open **Add Transaction** or **Submit Invoice**.
2. The **Use a saved template** panel at the top of the form shows
   your saved templates as chips (only when you have at least one).
3. Tap a template — every applicable field pre-fills. Adjust whatever
   needs adjusting (date, amount drift) and save.

### Notes

- Templates are **private to your account** — they don't leak across
  household members. No "is this the right rent template this month?"
  arguments.
- For invoices, the **invoice number** is intentionally not stored on
  the template — every submission needs a fresh number.
- Delete a template with the trash icon next to its chip.

---

## Possible-Duplicate Warning
<!-- roles: contractor, member, admin -->

If you upload a receipt with the same vendor, total, and date (±1 day)
as one already in this household, an amber banner appears at the top
of the form. Same idea for invoices, matched by invoice number within
the property.

The warning is **non-blocking** — if you really do mean to submit
(say, two identical-amount lunches at the same restaurant on different
days, or a re-issue of an invoice with the same number), just save
anyway. It's a heads-up, not a wall.

---

## Vendor → Category Mapping (Vendor Catalog)
<!-- roles: contractor, member, admin -->

When you type a vendor name on **Add Transaction**, the field
autocompletes from a shared catalog. Two things populate that catalog:

1. **Auto-learned entries** — every time anyone in your household saves
   an expense with a vendor and category, the pair gets memoized for
   that household. Next time someone types the same vendor, the
   category snaps in.
2. **Admin-curated globals** — the platform admin can pre-load common
   vendors (Home Depot → Maintenance, Comcast → Utilities, etc.) that
   apply across every household. Globals fill the gap on day one,
   before a household has any history.

The household-specific entry always wins over the global if both exist.

**Admins** manage the catalog from **Manage Vendors** in the admin nav
— add new mappings, edit categories, delete bad entries, or **promote**
a household-specific entry to a global with one click. The page also
shows a search field and a scope filter (All / Global / Household).

---

## Email Inbox (Forward Receipts by Email)
<!-- roles: contractor, member, admin -->

You can email any receipt or invoice straight into LedgerX — no photo, no upload step. Forward it to **receipts@90ten.life** and it shows up on your Dashboard for review.

### One-time setup: Register your sender address

Before forwarded mail will appear in your inbox, you need to tell LedgerX which email addresses you'll be sending from. This is what links incoming mail to your account.

1. Open **Settings** from the avatar dropdown in the top-right of the Dashboard.
2. Scroll to **Email Forwarding**.
3. Type the email address you'll forward from (e.g. `you@gmail.com`), optionally label it ("Personal", "Work"), and click **Add address**.
4. **Verify it.** The new address shows **Not verified**. Click **Email me a code**, open that mailbox, and type the 6-digit code into the box next to the address, then click **Verify**. The code works for 30 minutes; if it expires, click **Send a new code**.
5. Repeat for any other addresses you might forward from.

Mail from unregistered or unverified addresses is silently ignored — only addresses you've added *and verified* land in your inbox. Verification proves the address is really yours, so nobody can register your address and read mail you forward. An address can only be verified on one account. Addresses that were already set up before verification existed keep working without a code, unless two accounts had registered the same address — in that case each owner sees **Not verified** and needs to verify again.

Forwarded mail is also checked for standard sender authentication (DMARC/DKIM) before it is accepted, so a message that merely *claims* to come from your address is ignored.

### Forwarding a receipt or invoice

1. In your email client, find the receipt or invoice you want to log.
2. Forward it to **receipts@90ten.life**. Most email apps put any attachments through automatically. PDFs and image attachments are supported. **Receipts that come embedded in the email body itself** (Uber, airline confirmations, SaaS bills, and other vendors that don't attach a PDF) are also extracted automatically — the inbox card will show an **EMAIL** thumbnail you can click to view the original message.
3. Within ~5 minutes, a card appears in the **Email Inbox** section. Regular members and contractors see it on their Dashboard; admins and household admins see it on the **Admin home** view (alongside Quick Actions). Full admins also see a small **Inbound activity** diagnostic listing the last 20 forwards across all users — useful for confirming the pipeline is healthy even before your own inbox has rows.

### Reviewing & accepting

Each pending item is shown as a card with:

- The sender address and subject line
- Small pills showing what was auto-extracted (vendor, amount, date) so you can tell items apart at a glance
- Clickable thumbnails of any attachments (image or PDF — opens full-size in a new tab; HEIC files from iPhone forwards show a generic file tile that opens the original)
- A red **Discard** button on the left and a **Review ▾** button on the right

To throw an item away, tap **Discard** — it turns into **"Tap again to confirm"** for three seconds, so a mis-tap costs you nothing. (This replaced a small × in the card's top corner that deleted the item the moment it was touched.)

**PDF receipts read the same as photos.** Most retailers send receipts as a PDF
rather than an image, and those are now scanned automatically just like a phone
photo — vendor, total, and date arrive pre-filled. Behind the scenes the first
page is converted to an image before scanning, since the text-recognition
service only reads images; the original PDF is kept and is still what you open
from the card. HEIC files from iPhone forwards remain the one format that isn't
scanned automatically.

Tap **Review ▾** and pick what kind of item it is:

| Choice | What happens |
|---|---|
| **Review as Receipt** | Opens **Add Transaction**, downloads the attachment, and runs OCR — vendor, amount, and date pre-fill themselves. |
| **Review as Invoice** | Opens **Submit Invoice** with the attachment and OCR'd vendor / amount / invoice number / date pre-filled. |

The form behaves exactly like a fresh upload from there — review the fields, tweak anything that's off, then **Save**. The attachment is re-uploaded under your household's normal path, so it's permanently associated with the resulting transaction or invoice.

After you save, a brief confirmation slides in at the bottom of the screen telling you the item now lives in **Recent Transactions** (or **Invoices**), and the card disappears from the **Email Inbox**. The pending count at the top of the section updates immediately, so you always see exactly how many cards still need attention.

If you don't want to keep something, tap the **×** in the top-right of the inbox card to discard it. The pending count drops by one as soon as you do. If you change your mind later, just forward the same email again — discarded items don't block re-forwards.

> **PDF tip:** OCR works on both images and PDFs (we rasterize the first page of the PDF before extracting). If a PDF can't be read, the form still opens with the file attached — just type the values in by hand.

> **Word document tip:** if the actual receipt/invoice is a Word file (`.docx`) — common with contractor invoices — its text is read directly, no scanning needed, so vendor/amount/date still pre-fill. The file itself stays attached to the card so you can still open the original.

**Matching to a credit card charge, right from the form** (full admins and household admins, on properties with **Credit Card Reconciliation** turned on). When you review a forwarded receipt as a transaction and a household with Reconciliation enabled is selected, a **"Possible card charge"** panel appears showing any statement line items that look like a match — updating live as you correct the vendor, amount, or date. Tap one to select it (nothing happens yet), then hit **Save** as normal: the transaction is created with your edited values, and the selected charge is linked to it in the same step. Nothing selected means nothing changes — the transaction saves exactly like it always has.

---

## WhatsApp (Text LedgerX)
<!-- roles: contractor, member, admin -->

LedgerX has a WhatsApp number you can text like a person. Once your phone is linked, you can file receipts, invoices, and estimates, attach photos to existing ones, and pull quick reports — all from a chat.

### One-time setup

1. **An admin links your phone.** Numbers are managed in **Manage Users → WhatsApp** (admins only) and must be entered in international format exactly as WhatsApp reports it (e.g. `+14155551234`, `+5511998765432`). Messages from unlinked numbers are politely declined.
2. **Pick your notification channel.** In **Settings → WhatsApp**, choose where notifications go: **Email**, **WhatsApp**, or **Both**. (Receipt-related admin emails always go by email — receipts don't generate WhatsApp notices.)
3. **While we're on the Twilio sandbox:** you'll need to join the sandbox first (text the join code the admin gives you), and business-initiated notifications only arrive within 24 hours of your last message to the bot. Texting it occasionally keeps the channel open. A production number removes both limits.
4. **Re-join every 72 hours (sandbox only).** Your sandbox membership expires three days after you join, and it expires *quietly* — no warning, and the bot simply stops replying and stops delivering notifications. Send the join code again to get back in. If the bot has gone silent for no obvious reason, this is almost always why. A production number removes this too.

### What you can text

- **Send a photo of a receipt or invoice** — the bot reads the vendor, amount, and date, asks anything it's missing (like which property), then shows a summary. **Nothing is saved until you reply YES.**
- **Or just describe it**: "add a $120 plumbing invoice for Oak House", "R$45 de mercado no Extra para Casa Lima", "new estimate for the deck repair at Miami House" (estimates need at least one photo or PDF attached).
- **Add photos to something that exists**: "add these photos to my last invoice" (attach the photos). If more than one record matches, the bot lists up to three and you reply with a number.
- **Keyword reports** (same as the email commands): `help`, `estimates`, `invoices`, `pending` (or `todo`), `activity`. Report commands are admin / household-admin only.
- **`cancel`** (or NO) throws away the current draft — staged photos are deleted, nothing is filed.

The bot answers in your preferred language (English or Portuguese), applies exactly the same permission rules as the app (contractors can only file invoices for their own properties, and so on), and every created item lands in the app instantly — with the usual bell notifications and admin emails.

### WhatsApp notifications

With your channel set to **WhatsApp** or **Both**, the notices that today arrive by email/bell — new estimate or invoice in your property, an estimate decision, an invoice marked paid, chat messages and @mentions — also arrive as WhatsApp messages, each with a link that opens LedgerX straight to the right record.

### Recent deliveries (admins)
<!-- roles: admin -->

**Manage Users → WhatsApp** shows the last WhatsApp messages LedgerX tried to send that person, newest first, so "why didn't they get it?" has an answer without digging through logs. Each row shows what the message was about, when it was queued, and one of four states:

- **Sent** — delivered to WhatsApp.
- **Queued** — waiting for the next send, which runs every minute.
- **Not sent** — deliberately skipped, almost always because the person hadn't messaged the bot in the last 24 hours and we have no approved template to reach them outside that window. This is expected behaviour, not a fault. Ask them to text the bot (and, on the sandbox, to re-send the join code).
- **Failed** — WhatsApp or Twilio rejected it. The reason is shown on the row.

Only full admins see this.

---

## Viewing Editing & Searching Transactions
<!-- roles: contractor, member, admin -->

The **Expense List** shows all transactions for your selected household, newest first.

Admins and household admins open this from **Transactions** in the nav. It shows every transaction across your properties. To narrow it to only the ones you filed yourself, tap the **Just mine** chip — LedgerX remembers that choice on this device. (Regular members and contractors always see only their own receipts; there's no chip for them, and the scoping is enforced on the server, not just hidden in the app.)

### Search, sort & filters

For short transaction lists, the **Filter** chip is tucked in the top-right of the section so the page stays clean. Tap it to reveal the full search bar, sort control, and filter controls. If you've logged more than 25 transactions, the toolbar shows up automatically. This applies everywhere the transaction list appears — including a contractor's own **My Receipts** and an admin's **Transactions** — so search, sort, and filters are always available once you have enough to need them.

The toolbar gives you:
- **Search** — vendor, category, notes, or household name (real-time)
- **Sort** — always-visible dropdown next to the search box: date (newest/oldest), amount (highest/lowest), vendor (A→Z), category (A→Z). Re-orders instantly without a reload, and works on top of any active filters.
- **Quick-tap chips** — **Just mine** (admins), one property, or a match status per tap, no need to open the full filter panel. Tap a household name to jump straight to that property; tap it again to go back to all. If Credit Card Reconciliation is on for one of your households, **Matched** and **Unmatched** chips appear too, so you can jump straight to receipts still waiting to be reconciled. The row scrolls sideways on mobile when there isn't room for every chip.
- **Filter panel** (tap the filter icon): household, category, match status (when applicable), date range, amount range. Opens as a bottom sheet on phones and a centered dialog on desktop.

Long lists load 20 transactions at a time — tap **Show N more** at the bottom to bring in the next batch. Filtering, sorting, and searching still work across your whole list, not just what's currently loaded.

### Editing a transaction

1. Click any transaction in the list.
2. Update fields as needed.
3. Click **Save**.

> The raw OCR text is hidden behind a small **"View raw OCR text"** toggle in the edit screen, so you only see it when you actually need it.

### Deleting a transaction

1. Click the transaction.
2. Click **Delete** — the button morphs into a red **"Tap again to confirm"**.
3. Tap it once more within 3 seconds to commit. If you don't tap again, the button reverts to its normal state and nothing happens.

> Deletions are permanent — receipt images are also removed.

**This is how every delete in LedgerX works.** Anything that removes something for good — a transaction, an invoice, an estimate, a category, a household, a user, a saved template, a vendor mapping, a statement, a linked email address or phone number — uses the same red trashcan and the same two-tap confirm. Nothing is destroyed on a single tap, and there are no grey browser pop-ups left anywhere in the app.

> The one exception is dismissing a notification from the bell, which stays instant — that only clears the alert, never the thing it points at.

---

## Uploading Receipts
<!-- roles: contractor, member, admin -->

You can attach receipts when adding or editing any transaction.

- **Supported formats:** JPG, PNG, WebP, **PDF**
- **Multiple files:** Attach as many receipts as you need — useful for itemized orders, multi-page invoices, or corrected receipts.
- **Compression:** Images are automatically compressed before upload so you can use phone photos directly.
- **PDF receipts:** Show as a document icon in the thumbnail grid. Click to open the PDF in a new tab.
- **Image receipts:** Click any thumbnail to open a full-size view with zoom controls (+ / −).
- **Primary receipt:** The first file attached is the primary. It appears in exports and reports.

---

## Spending Charts
<!-- roles: member, admin -->

Your dashboard includes two charts that update automatically as you add transactions:

- **Monthly Spending** — An area chart showing your spending total for each of the last 6 months.
- **Spending by Category** — A pie chart breaking down where your money is going across all categories.

Charts respond to your **household selection** — switch households at the top to see that household's data.

---

## Exporting Your Data
<!-- roles: member, admin -->

Download your expense data in two formats from **Export Data** on the Dashboard.

### CSV Export

- Spreadsheet-compatible file with all transaction fields.
- Great for Excel, Google Sheets, or accounting software.

### PDF Export

- Formatted document with transaction details and embedded receipt images.
- Up to 6 receipt images per transaction are embedded.
- Ideal for printing, archiving, or sharing with an accountant.

**To export:**
1. Click **Export Data** from the Dashboard.
2. Select your household, date range, and optional category filter.
3. Choose CSV or PDF.
4. Your file downloads automatically.

---

## Reports
<!-- roles: member, admin -->

**Reports** let you analyze spending with flexible filters:

- **Household** — Scope to one household
- **Category** — Filter by expense type
- **Date Range** — Set a custom start and end date
- **Submitted by** _(admins only)_ — Tick any combination of people in the selected households. Leave the list empty to include everyone in scope, or click **Just my submissions** to see only your own.
- **Sort by** — Reorder results without re-running the query: by date (oldest or newest first), submitter, amount (high or low), vendor, or category. The sort you pick is also used in the PDF and CSV exports.

The on-screen results table — and the PDF/CSV exports — include a **Submitted by** column for admins, so you can always see whose receipt is whose. Regular users see only their own submissions, and the Submitted by column is hidden for them.

Reports show a breakdown of matching transactions so you can spot trends and stay on budget.

---

## Surgeon NPI Lookup
<!-- roles: contractor, member, admin -->

For medical-device and healthcare households, LedgerX can look up a surgeon's **NPI (National Provider Identifier)** directly from the expense form and drop it into your notes.

### How it works

1. An admin enables **Surgeon NPI Lookup** for your household (Admin → Manage Households → Features).
2. When adding or editing an expense in that household, a **🔍 Lookup NPI** button appears beside the Notes field.
3. Click it, search by name (e.g. "Smith" or "John Smith"), pick a result, and a line like `Surgeon: Dr. John Smith, MD, NPI: 1234567890` is appended to your notes.

Results come from the public CMS NPPES registry. The button is hidden for households that don't have the feature enabled.

---

## Credit Card Reconciliation
<!-- roles: admin -->

Match expense receipts against the line items on a credit card statement, so you can confirm every charge on the card has a matching receipt on file. **Credit Card Reconciliation is only available to full admins and household admins** — regular members and contractors never see it. It's enabled per property, so it only appears once at least one household is opted in.

1. An admin enables **Credit Card Reconciliation** for a household (Admin → Manage Households → Features). Once enabled, **Reconciliation** appears in the main navigation and on the admin home.
2. An admin uploads a card statement — as a CSV export, or as a PDF/photo that LedgerX reads automatically — under **Reconciliation**. A statement isn't tied to one household by default, since one card often covers more than one property — but you can optionally pick which property (or properties) a given statement actually covers, either at upload time or later by tapping the **building icon** on a statement in the list. Doing so narrows matching to just that property's receipts (plus any uncategorized receipt anywhere, and anything in the email inbox), which makes automatic matching noticeably more decisive since it's no longer comparing against every enrolled property's charges at once. Leave none selected and the statement behaves exactly as before. A statement scoped this way shows a small "Scoped to: ..." label wherever it appears.
3. An admin (full admin or household admin) opens the statement and works through its line items, matching each one to a receipt already in LedgerX. Matching looks across **every enrolled property** — for a property's receipts to appear, an admin turns on **Credit Card Reconciliation** for that household under Manage Households → Features. Once enrolled, any admin can match a charge to the right receipt no matter which property it belongs to. (A household admin sees their own submissions plus those from regular users and contractors; receipts submitted by other admins or the account owner are kept out of their candidate list. A full admin sees everything.) A receipt is suggested whenever its **amount** matches the charge — the date and vendor only affect the ordering, so a receipt logged weeks later or with an edited vendor name still shows up. A persistent **Auto-match** button clears the obvious ones in one tap, and every match can be undone. If the suggestions don't include the receipt you're after, use the search box to **browse the full list of receipts** and pick the right one by hand.

Tapping an **already-matched** line item shows what it's matched to — vendor, date, amount, property, and the receipt image if one was attached — with an **Undo** button right there, instead of an empty picker with nothing left to select.

Each statement's card in the list shows a **progress ring** around the card icon with its match percentage at a glance — gray at 0%, amber partway, emerald once every line item is matched — so you can scan for what still needs attention without opening each one.
4. You can also start from a receipt you already have: open it from your transaction list and choose **Match to card statement** to search for its line item directly. Once matched, that transaction shows a small **Matched** tag in your transaction list.

Only a full admin can upload statements — and rename one later by tapping the pencil icon next to it, handy for fixing a typo or clarifying which card it is.

### Start a statement by email (full admins)

Instead of the upload screen, you can mail a statement in and correct it by reply.

**1. Send it.** Attach the statement (PDF, photo, or CSV export) to an email to `receipts@90ten.life` with **`statement`** as the subject, and put the details in the body:

```
card: Chase Ink ...1234
period: 2026-10-01 to 2026-10-31
households: Beach House, Mountain Cabin
```

Only `card` is required, and you can put it in the subject instead — `statement Chase Ink ...1234` works. `period` is worth including: it's what lets the reader resolve a half-printed year like `10/14` correctly. `households` is optional and does the same job as the building icon on a statement.

**2. Check what came back.** LedgerX reads every page and emails you a numbered list of every charge it found, plus a short code in the subject like `[LX-7K3M9Q]`. Keep that code in the subject when you reply — it's how we know which statement you mean.

**3. Fix anything wrong.** Reply with only the lines you want to change:

```
card: Chase Sapphire ...9012
3: 2026-10-14 | Home Depot | 128.44
drop 7, 9
add: 2026-10-20 | Lowes | 45.00
```

Line numbers are the ones printed in the email you received. Everything you don't mention is left alone, and you get a fresh copy of the list back after every reply, so you can go round as many times as you need.

**4. Save it.** Reply **`confirm`** and the statement appears in Reconciliation exactly as an uploaded one would. Reply **`cancel`** to throw it away.

**Nothing is saved until you confirm.** A draft isn't a statement — it never shows up in Reconciliation, never turns up as a matching candidate, and quietly expires after 14 days if you forget about it. That's deliberate: a misread statement should never be able to become real without someone looking at it first.

> The same commands work in Portuguese — `cartão:`, `período:`, `propriedades:`, `remover`, `adicionar`, `confirmar`, `cancelar`.


**Comments & asking someone.** Every statement line has a **comment** button. Open it to leave notes, and type **@** to mention someone — a picker suggests admins and the people who submitted receipts. Whoever you mention gets notified (in the app, and by email or WhatsApp depending on their preference) with the charge's full details and your question, so they know exactly what you're asking about. Lines with a discussion show a small comment badge.

**Auto reconcile — sweep every statement at once** (full admins only — marked
**Labs**, since it's still being refined and has had rough edges). Working one
statement at a time is fine for a fresh card, but not for clearing a backlog.
The **Auto reconcile** button on the statement list compares
**every unmatched charge across all statements you can see** against **every
receipt that isn't linked to a statement yet** — including receipts still
sitting in the email inbox.

Results come back as a table: the charge, which card it's on, the receipt it
matched, the property, and a confidence score. Everything confident is ticked by
default — untick anything that looks wrong and apply the rest in one go. The
same standard applies as the per-statement Auto-match, so both routes agree on
any given pair: amounts must line up, and a charge is left alone if two receipts
are equally plausible.

Two things worth knowing:

- **The statement can fill in the property for you.** A forwarded receipt has no
  property attached — normally you'd have to pick one. But if the charge sits on
  a statement tagged to exactly one property, that's the answer, and it's filled
  in automatically (marked "From statement"). Where the statement covers several
  properties, or none, you pick from a dropdown on that row; those rows can't be
  applied until you do.
- **It tells you what it couldn't place.** Below the table, a collapsible
  section lists every charge left over, so you finish knowing exactly where you
  stand rather than only what got matched. If two charges both wanted the same
  receipt, the stronger match wins and the other is flagged for you to handle by
  hand.

**Reconciliation report** (full admins). The **Reconciliation report** button on the statement list opens a report of every charge across all statements: which are matched and which aren't, who reconciled each and when. Filter by card, status, person, or date, and export to CSV — including a one-click **Export unreconciled** to produce a list of what's still outstanding to send around.

**Fixing a misread line item** (full admins). Statement scanning is good but not perfect — it can occasionally misread a date, garble a merchant name, or get a digit wrong on the amount. Tap **Edit** on any line item (matched or unmatched) to correct its date, description, or amount right on the reconciliation screen, no re-upload needed.

**Matching against your email inbox** (full admins). Auto-match and the manual candidate lists also check pending receipts still sitting in your **email inbox** — receipts forwarded by email that haven't been saved as an expense yet — tagged with an **Inbox** badge so they're easy to tell apart. Confirming one of those asks which property it belongs to (required) and, optionally, a category, then creates the expense for you automatically as part of the match. Auto-match's one-click bulk confirm still only covers already-saved receipts; inbox-sourced matches each get their own quick household picker since that can't be guessed.

**Categorizing as you go** (full admins and household admins). Any receipt shown as a match candidate that doesn't have a category yet — inbox-sourced or already on file — gets a small inline picker so you can assign one right there while you're reconciling, without a separate trip to Edit Expense.

---

## What's New (Footer Link)
<!-- roles: contractor, member, admin -->

A **What's New** link lives in the **footer** at the bottom of every
page, next to the app version. Tap it to see what's been shipped
recently — version, date, and a short description of each release.

The link shows a **small red dot** when there's a release you haven't
read. Opening the panel clears the dot. Read state is per browser/device,
so signing in on your phone after reading on your laptop will briefly
show the dot again until you open it there too.

We use this to keep you in the loop as features ship — no more silent
updates.

## Notifications (Bell Icon)
<!-- roles: contractor, member, admin -->

The **bell** in the top corner is a real notification center. It shows a
count when there's something new for you:

- a **new message** on an estimate you're part of,
- **someone @mentioned you** in a conversation (shown as "mentioned you"),
- a **new estimate or invoice** submitted in your household,
- an **estimate reviewed** (accepted/rejected) or an **invoice marked paid**.

**Your review queue.** The bell also counts work that's sitting waiting on you,
pinned to the top of the list in amber:

- **forwarded receipts awaiting review** — anything you emailed in that nobody
  has saved as a transaction yet,
- **transactions that need a category**.

These aren't messages, so there's nothing to mark read or delete — they simply
disappear once the underlying items are dealt with. Tap one and LedgerX takes
you to the right place: the Inbox section for forwarded receipts, and your
transactions (or, for full admins, the **Uncategorized** screen) for the rest.
Full admins see the uncategorized count for the whole system, matching what the
Uncategorized screen shows; everyone else sees their own submissions.

**Email reminders.** If something sits unreviewed for more than **three days**,
LedgerX emails whoever owns it — the person who forwarded the receipt, or who
saved the uncategorized transaction — with a short summary and a link. It
repeats every three days until the item is cleared, then stops. You'll only get
these if you have a real email address saved in Settings, and if you've set your
notification channel to WhatsApp (with a number linked), the email is skipped.

Tap the bell to see the list, then **tap an item to jump straight to it** —
LedgerX opens the exact estimate (with its chat thread) or invoice the
notification is about — anything you have access to view — and marks it read at
the same time. Use **Mark all
read** to mark everything read at once. To tidy the list, hover (or tap) a
notification and use its **trash icon** to remove it, or **Clear all** to empty
the bell entirely — removing a notification only clears it from your bell; the
underlying invoice, estimate, and chat messages are untouched. You're only
notified about things that involve you — you never get a note about your own
action, and contractors only hear about the estimates and invoices they
submitted themselves. (Receipts/expenses don't generate bell notifications.)
The list refreshes when you return to the tab.

### @mentioning someone in a conversation

Inside any estimate conversation, you can call out a specific person by typing
**`@` followed by their username** — for example, `@maria can you confirm the
price?`. When you send the message:

- **they get an email** letting them know they were mentioned, with a button
  that opens LedgerX **straight to that conversation** (they'll need to be
  signed in);
- the mention is **highlighted** in the chat bubble, and appears in their
  notification bell as "**mentioned you**" (a stronger signal than an ordinary
  new-message note — they won't get both);
- the email goes only to that person, and only to the **real email address**
  they've saved in Settings.

You can only mention people who can already see that estimate (its creator,
invited participants, and the property's members/admins). A typed `@name` that
doesn't match someone on the estimate is simply ignored — no email is sent.

---

## Keyboard shortcuts
<!-- roles: contractor, member, admin -->

Most modals close cleanly with **Esc** — Add Transaction, Edit Transaction, Submit Invoice, Settings, Export, Reports, the welcome tour, and What's New all listen for it. Same in the account menu (top-right avatar): tap outside or press Esc to dismiss.

---

## Account Settings
<!-- roles: contractor, member, admin -->

Open **Settings** from the **avatar dropdown** in the top-right header. The avatar is available to every account — regular users, contractors, household admins, and full admins all use the same settings panel to manage their language, password, real email, and email-forwarding senders.

### Add or Update Email

Adding an email to your account unlocks **self-service password reset** — so you can recover access without contacting an admin.

1. Open Settings.
2. Enter your email address under **Add Email**.
3. Click **Add Email** to save.

### Change Password

1. Open Settings.
2. Enter your new password under **Change Password**.
3. Click **Change Password** to save.

### Email Forwarding

The bottom of Settings also contains the **Email Forwarding** manager — register the addresses you'll forward receipts and invoices from, see what's currently registered, and remove ones you no longer use. See the [Email Inbox](#email-inbox-forward-receipts-by-email) section for the full workflow.

---

## Managing Households
<!-- roles: member, admin -->

LedgerX supports **multiple households** per user — useful if you:

- Track personal expenses separately from shared costs
- Manage budgets for different properties or groups

Your admin can add you to additional households. Each household has its own transactions, categories, and members.

**Household roles:**

| Role | Permissions |
|---|---|
| **Owner** | Full control — manage members, settings, and deletion |
| **Member** | Add, view, edit, and delete transactions |

---

## Admin Features
<!-- roles: admin -->

Admin accounts see an **Admin Panel** instead of the regular Dashboard.

The admin panel has a **full-width dark header** at the top with the LedgerX logo plus the avatar menu (Settings, Help, Sign Out) — consistent with all other user types. The **What's New** link sits in the footer at the bottom of the page. Below the header, a sidebar handles navigation and the main area shows the active view. The **Invoices** and **Estimates** management screens each include a **Submit** button so you can add one without leaving the screen.

**Home screen:** When you sign in as a full admin, you land on a command-center home screen with:
- **Quick Actions** — Add Transaction and Submit Invoice buttons
- **Navigate to** — tiles for Uncategorized, Invoices, Estimates, Transactions, and Reconciliation
- **Configuration** — tiles for Households, Categories, Vendors, and Users. This group starts **collapsed** — tap the heading to open it. They're the same four screens as the sidebar's **Manage** group, so they stay one tap away without crowding the home screen.

**Sidebar navigation:**
- **Home** — returns to the command center from any view
- **Manage** (collapsible, starts closed) — expands to show Households, Categories, Vendors, and Users
- Uncategorized · Invoices · Estimates · Transactions · Reconciliation · **Reports** · Labs

**Reports (one screen, four tabs):** Analytics, Reports, Activity and Estimate Report used to be four separate sidebar items — and Analytics and Reports overlapped so heavily that the names didn't tell you which to open. They're now four tabs inside one **Reports** screen, taking the sidebar from 12 destinations to 9. Nothing inside them changed: same filters, same charts, same CSV and PDF exports. The screen remembers which tab you were last on. The four **Insights** tiles on the admin home still carry their own names and each opens the hub directly on that tab, so tile-based navigation is unaffected.

### Analytics

- Total spending and transaction count across all households
- Spending breakdown by category with charts
- Filterable by date range, household, category, **and submitter**
- Submitter filter shows a **Just me** chip plus one chip per other person who submitted in the date window — toggle any combination to scope charts, totals, the recent-transactions list, and the CSV/PDF export
- Each transaction row in the list also shows the submitter's @username, so it's clear who entered what
- Export any view as CSV or PDF

### Manage Households

- Create new households
- Add or remove members
- View all households on the platform

### Manage Users

- Create new user accounts
- Reset passwords for any user
- Grant or revoke admin privileges
- Assign users to households
- See each user's **last sign-in** alongside the join date, so you can quickly spot dormant accounts (or confirm a teammate has logged in since you reset their password). Accounts that have never signed in show "Never signed in".

**Creating a user:** the household checklist in the create-user dialog starts empty — tick only the properties this user should see, and they get exactly that access. (The old behaviour silently joined every new user to every property.) You can adjust a user's properties at any time later via the **Households** button on their row.

### Manage Categories

- Create, edit, and delete categories
- Scope categories to a specific household or make them global
- Each household only sees categories assigned to it
- **Select All / Clear All** in the household picker for fast bulk assignment
- The picker is scrollable with a fixed header and footer, so it works even with long household lists

### Uncategorized Transactions

- Review all transactions missing a category
- Assign categories in bulk from one view

### Contractor Invoices
<!-- roles: admin -->

- View all invoices submitted by contractors and household admins
- Filter by status (Pending / Paid) and property
- Click any invoice to see full details and attached documents
- **Mark Paid** to record that payment was issued (timestamp recorded); full admins only. When you mark an invoice paid you can optionally record **how** it was paid — Venmo, Zelle, ACH/bank transfer, check, credit card, or "Other" — plus a detail line such as a Zelle number or check number. The method and detail then show on the invoice.
- **Edit Details** (full admins only) — fix any core field on an invoice: the **invoice number** (handy when a contractor submits without one), **amount**, **description**, **service dates**, property, category, **payment method**, and admin notes. Opens a single edit dialog from the invoice detail.
  - **Payment method is editable here, not only at mark-paid time.** You can record how an invoice *will* be paid while it is still pending, and correct a method picked by mistake afterwards. Setting it back to "Not recorded" clears the detail line with it. This is why payment instructions no longer need to be typed into the contractor's own description.
- **Assign Category** (full admins only) — tag any invoice with a category so it rolls up into Analytics alongside receipts. The picker only shows categories valid for the invoice's household (globals + any explicitly mapped).
- **Add photos any time** — open any invoice and use the **Add photos** button under the attachments to add more pictures after submission. Anyone on the property can contribute, not just the submitter. Images are auto-shrunk to a sharp, readable size (~1600px, ~0.6MB) before saving to keep them legible while saving storage; PDFs are kept as-is.

**Email notifications:** Both new invoice AND new receipt submissions trigger an email summary to every full admin with a real email on file. Household admins also get the email, but only for submissions in households they actually belong to — so a household admin for *Beach House* never sees a *Mountain Cabin* notification. The submitter is never emailed about their own submission. When a full admin marks an invoice as paid, the submitter receives a separate confirmation email.

**Inactivity reminders:** If you haven't signed in or submitted anything for **14 days**, LedgerX sends you a gentle (and randomly worded — never the same form letter twice in a row) reminder email with a one-tap link back into the app. If you keep ignoring it: a second nudge at 30 days, then about monthly. As soon as you log in or file something, the clock resets and the reminders stop. This applies to full admins and household admins.

### Estimates
<!-- roles: admin -->

Contractors can submit **estimates** (quotes) for you to review and discuss before any work is invoiced. Open the **Estimates** section from the nav (or the Estimates tile on the admin home).

- See every estimate submitted by contractors, with a red badge showing unread messages
- Filter by status (Open / Accepted / Completed / Rejected) and property; sort by date
- Click an estimate to open it: the submitted JPEG/PDF files (PDFs open in a new tab), the contractor's description, and the **conversation thread**
- **Chat back and forth** — post replies right in the estimate; the contractor sees them and can respond
- **Accept** or **Reject** the estimate (or **Reopen** a decided one) — the status is visible to the contractor
- **Mark Complete** (full admins only) — once an accepted job is finished and billed, close it out. Completed estimates get their own blue status and a **Completed** entry in the status filter, so live work stops competing for attention with finished work. **Reopen** still works if you close one too early. This button only appears on an *accepted* estimate — completing something that was never accepted would skip the decision the status exists to record.
- **Edit** (full admins only) — fix the estimate's title, description, billing type, property, or admin notes from the detail view.
- **Delete** removes the estimate along with its files and messages. Estimate files are retained until you delete them — nothing is auto-cleaned.

**Add photos any time:** open any estimate you can see and use the **Add photos** button under the attachments to add more pictures after it was submitted — anyone on the property can contribute, not just the submitter. Images are automatically shrunk to a sharp, readable size (roughly 1600px, ~0.6MB) before saving, so they stay legible while using far less storage; PDFs are kept exactly as-is.

**Quoted amount:** estimates carry an optional **quoted amount**. Contractors can fill it in when submitting, and a full admin can set or correct it from **Edit**. Estimates created before v13.17 have no amount until someone edits them — they show the matched total with no comparison rather than inventing one.

**Matched spend (linking actual cost to a quote):** open any estimate and use **Link item** under **Matched spend** to attach the contractor's invoice and any receipts that belong to that job. Both kinds appear in one list, and the header shows the comparison in a line: *Quoted $5,000 · matched $5,240 · 1 invoice(s), 1 receipt(s) · $240.00 over*. Over-budget shows red, under-budget green, and an exact match shows no chip at all.

- A transaction or invoice belongs to **at most one estimate** — anything already linked elsewhere is left out of the picker, so a job's cost can't be double-counted across two quotes.
- The picker is scoped to the estimate's property, newest first, with a search box. It deliberately isn't ranked by amount the way Credit Card Reconciliation is: one quote is satisfied by an invoice *plus* several smaller receipts, so amount-matching would rule out every candidate.
- **Unlink** any row (red trashcan, tap twice) to take it back off; the totals recompute immediately and the item returns to the picker.
- Full admins only, and the section is on the admin estimate screen — contractors don't see your other spending on their job.

**Billing type:** every estimate now includes a billing type — **Total bill** or **Labor only (materials separate)**. This shows as a badge on each estimate card so you know at a glance whether materials are included in the quoted price.

**Network visibility:** any user who shares a property with the contractor can see that contractor's estimates. This includes household admins, regular users, and other contractors in the same properties. Network viewers can see the full estimate details, attachments, and conversation history. Non-contractor members of the property — household admins and regular users — can also **join the conversation and post messages**, alongside the original submitter and full admins. Other contractors in the same property stay read-only (they can view but not post) unless they're the submitter or were explicitly invited. Only full admins can change the estimate's status.

**Submitting your own estimate:** if a subcontractor sends you a quote directly, you can log it yourself — tap **Submit an estimate** on the admin home, pick any property, and attach the JPEG or PDF. It appears in the Estimates section alongside contractor-submitted ones, ready to accept, reject, or discuss.

**Email notifications:** when a contractor submits a new estimate, every full admin with a real email on file is notified — same as invoices and receipts. (Estimates you file yourself don't email the other admins.)

**Inviting participants:** admins can invite any user — regardless of household membership — into a specific estimate's conversation. Open the estimate detail, find the **Invited participants** section, type the person's username (without @), and tap **Invite**. The invited user immediately sees the estimate in their dashboard and can post messages in the conversation thread. Only full admins can invite; invited users cannot add further participants themselves.

### Activity Report
<!-- roles: admin, household_admin -->

A chronological feed of who's been doing what across the people you oversee. Open it from the nav (or the **Activity** quick-action on the admin home).

- **Activity feed** — every receipt submission, invoice submission, mark-paid event, and estimate event (submitted, accepted, rejected) in one timeline. Tap any row to open the underlying receipt, invoice, or estimate without leaving the screen.
- **Forwarded — pending review** — receipts or invoices someone forwarded by email that haven't been reviewed yet (still sitting in their inbox awaiting a save). This is the one row type you can't click into — it's not a real receipt/invoice yet — and it disappears from the feed once that person reviews it, since at that point it becomes a normal "Submitted receipt"/"Submitted invoice" row instead. Handy for confirming a forward actually arrived before it's been acted on.
- **Last logins** — one row per user with the last time they signed in. Handy for spotting contractors who've gone quiet.
- **Filters** — date range (defaults to the last 30 days), household, person, and event type chips at the top (including the three estimate event types and "Forwarded — pending review"). Note: the Household filter won't show pending forwarded items — a forwarded email has no property assigned until it's reviewed, so it only ever appears under "All households."

**Who sees whose activity:**
- Full admins see activity for every user, across every household.
- Household admins see their own activity, plus contractors and regular members of households they belong to. They do not see other admins or other household admins.
- Contractors and regular users do not see the Activity menu item.

### Estimate Report
<!-- roles: admin, household_admin -->

A focused report on the estimate pipeline. Open it from the nav (or the **Estimate report** quick-action on the admin home).

- **Summary** — cards for estimates submitted, accepted, rejected, and still open in the selected date range, plus your **acceptance rate** and **average decision time** (how long from submission to accept/reject). A per-contractor breakdown shows each contractor's submitted/accepted/rejected counts and their acceptance rate.
- **Open & aging** — every estimate still awaiting a decision, oldest first, with an age in days. Anything sitting longer than two weeks is flagged **Stale** so nothing slips through the cracks. (This view always shows all open estimates, regardless of the date range.)
- **Filters** — property and a date range (the range applies to the Summary tab only).

**Scope** mirrors the Activity Report: full admins see all properties; household admins see contractors and members in their own properties.

---

### Email Commands & Notifications
<!-- roles: all -->

**Ask by email:** email `receipts@90ten.life` with a single word as the subject and LedgerX replies automatically:
- `help` — anyone: the list of commands.
- `estimates` — admins & household admins: a quick pipeline summary (open / accepted / rejected, acceptance rate, and how many are aging past two weeks).
- `invoices` — admins & household admins: pending vs. paid counts and the pending total.
- `pending` (or `todo`) — admins & household admins: what needs attention — invoices awaiting approval and estimates open for over two weeks (full admins also see the count of uncategorized transactions).
- `activity` — admins & household admins: a last-7-days pulse — new estimates, invoices, and receipts, plus how many members haven't signed in for over two weeks.

Household admins get results scoped to their own households; full admins see everything.

It only works from the email address saved on your profile — that's how LedgerX knows who you are. No attachment is needed; an email *with* an attachment is still processed as a receipt/invoice as usual.

**Activity nudges:** whenever an invoice or estimate sees new activity (submitted, accepted/rejected, or marked paid), everyone in that property gets a short heads-up email so they can check in — no amounts or details, just a nudge to open the app. Contractors are only nudged about the invoices and estimates they submitted themselves, and ordinary transactions never trigger these emails.

---

## Tax Center
<!-- roles: admin -->

**Full admins only**, under **Labs** in the sidebar. It's marked Labs on purpose — it's new, and the numbers deserve a check against your own records before you lean on them. Everything below is scoped to one **tax year**, chosen once at the top and shared by all three tabs.

> These tools organize your own records into the shape a return needs. They aren't tax advice — have your accountant sign off on the category mapping and the threshold figures once, and the app applies those decisions consistently from then on.

### Schedule E

A property-by-property breakdown of the year's spending, laid out by tax expense line, ready to hand to your accountant. Export it as CSV.

The mapping is set up once on the **Mapping** tab and then runs itself:

1. Open **Mapping** and pick a tax line for each of your categories (Materials → Supplies, Service/labor → Repairs, and so on). Categories are listed with how often each is actually used, so you can do the ones that matter first.
2. Every transaction in that category classifies itself from then on — including future ones.
3. Anything you haven't mapped yet shows up in an amber warning, so nothing goes missing quietly.

Your everyday categories and your tax lines are **kept completely separate**. The categories contractors pick when submitting are one thing; the tax lines they roll up to are another. Editing tax lines never touches your categories, and renaming a category never disturbs your tax setup.

### Editing the tax lines

The 15 built-in lines match Schedule E Part I — each shows its **official line number (5–19)** and a short note on what belongs there (e.g. line 12 *Mortgage Interest* — "Interest portion of mortgage payments only"), so the right line is obvious without opening the IRS instructions. They're yours to change on the same tab:

- **Rename** any of them to whatever you call it
- **Hide** ones you never use — hidden lines stop being offered, and anything under them reads as unmapped rather than disappearing
- **Add your own** for anything the standard list doesn't cover
- Built-ins can't be deleted (hide them instead), and a line still in use by a category can't be deleted at all

Receipts without a category fall back to the **vendor catalog** — if Lowe's is mapped to Materials, an uncategorized Lowe's receipt still lands on the right line.

> **Single-member LLC?** Rentals go on Schedule E Part I. **Multi-member LLC?** You file Form 1065 and report on Form 8825 instead, whose expense lines are nearly identical — the same mapping drives both.

Amounts marked as capital improvements are shown **separately** from the deductible total, because they belong on a depreciation schedule rather than an expense line.

### Capital review

The repair-or-improvement question, one item at a time. A repair comes off this year's income; an improvement is added to the property's basis and written off over 27.5 years.

Only items **at or above the de minimis threshold** appear here — smaller ones are already deductible and don't need a decision. Each row shows a suggested answer with its reasoning ("the description sounds like a betterment", "its category is routine upkeep"), pre-selected but never applied for you. Tap **Repair** or **Improvement** and it leaves the queue.

Payments use the date you *paid*, not the date of the work — so a December job paid in January counts toward the later year.

### 1099-NEC

Tracks what each contractor was paid this year and who will land on the worksheet. **There is nothing to fill in** — no contractor profiles, no forms, no setup. Every number comes from invoices already in the system.

The tab states its assumptions instead of asking you for them:

- **Everyone over the threshold is listed.** Corporations are exempt from 1099-NEC, but the app doesn't ask who's incorporated — your accountant strikes those. Over-listing is easy to fix; missing someone isn't.
- **Credit card payments are left out**, because the card processor already reports them on a 1099-K.
- **Zelle, check, and ACH count** — Zelle is bank-to-bank and issues no 1099-K, so those stay your obligation.
- **Venmo is flagged, not guessed** — business-profile payments get reported by Venmo, personal ones don't.
- **Totals use the date you paid**, not the date of the work.

### Two downloads

**W-9 worksheet** — one row per contractor over the threshold. The left columns are pre-filled with what LedgerX knows (who, how much, how many payments, which payment methods). The right columns are the actual W-9 fields — name, business name, federal tax classification, address, TIN — left **blank** for your accountant or the contractor to complete. Hand it over and you're done.

**Payment summary** — every contractor, with the reportable / card-excluded / Venmo-ambiguous split, for reconciling against your own records.

### What this deliberately does *not* store

Nothing about your contractors beyond the payments themselves. No names, no entity types, no addresses, no tax ID numbers, and no W-9 files. A signed W-9 has the TIN printed on it, so there's no upload — the app never becomes a place worth breaching, and you never spend time typing in data your accountant already has.

### Thresholds

The gear icon holds both figures, because both change: the de minimis safe harbor and the 1099 reporting threshold (which is now indexed for inflation). They're settings rather than fixed numbers for exactly that reason — confirm the current year's values with your accountant.

---

## Household Admin Role
<!-- roles: admin -->

Household admins are a scaled-down admin role. They can do everything a contractor can (submit receipts, submit invoices) **plus** read-only oversight of the households they belong to.

**What a household admin can do:**
- Submit receipts (Add Transaction) and invoices (Submit Invoice)
- View **Transactions** — every transaction across their properties, with a **Just mine** chip to narrow it to their own submissions
- View **Analytics** for households they're a member of (opens as a modal overlay from the nav)
- View the **Contractor Invoices** list (read-only — no Mark Paid button)
- View **Reports**

**What a household admin cannot do (full admin only):**
- Mark invoices paid
- Create, modify, or delete households
- Create, modify, or delete users
- Create or assign categories
- Edit or delete expenses submitted by others (their own are editable)

Assign the role from **Manage Users → role dropdown → Household Admin**.

### Mark Expenses as Paid
<!-- roles: admin -->

- In **Analytics → Recent Transactions**, each expense row shows a circle-check (✓) button
- Click it to toggle the paid status — the button turns green and a **Paid** badge appears on the expense
- The badge is visible to the user who submitted the expense, so they always know whether their receipt has been paid

---

## Contractor Role
<!-- roles: contractor -->

Contractors see a simplified dashboard with three actions:

1. **Add Transaction** — submit a receipt as usual
2. **Submit Invoice** — upload a PDF or image of your invoice
3. **Submit an estimate** — send a quote for the admin to review and discuss

**How invoice submission works:**
1. Tap **Submit Invoice**
2. Upload your invoice PDF or JPG — fields are filled in automatically via OCR
3. Review and correct any extracted details (amount, service period, description — invoice # is optional)
4. Select the property the work was performed at
5. Optionally pick a **Category** — only categories available for the selected property are shown. Leave blank if unsure; a full admin can assign one later.
6. Tap **Submit Invoice** to send it to your admin

**Viewing a submitted invoice:** tap any row in **My Invoices** to open the detail panel. You'll see the full invoice, any admin notes, and every attachment you uploaded — PDFs open in a new tab.

**Deleting a submitted invoice:** the detail panel has a red **Delete invoice** button — only the original submitter sees it. Use this if you uploaded the wrong PDF or fixed numbers in a fresh upload. Full admins can also delete any invoice from the admin detail view (cleanup tool).

**Invoice statuses:**
- 🟡 **Pending** — submitted, awaiting payment
- 🟢 **Paid** — payment has been issued

> **Tip:** Regular expense receipts you submit also get a green **Paid** badge once an admin marks them paid — so you always know the status of every receipt you've submitted.

**Email notifications:** Once an admin marks your invoice paid, you'll receive a confirmation email (if you have a real email address on file in Settings). Conversely, every time you submit a new invoice OR a new receipt, the admins for that property are emailed automatically — no extra step, no follow-up message needed.

**Work-in-progress photos (contractors only):** When submitting a receipt or invoice, contractors see a **Work-in-progress photos** section underneath the main attachments. Snap or upload photos of the job itself — before/after shots, materials, the leak you just fixed, the wall you painted. They're stored as compact JPEGs (≈0.4 MB each) so they don't blow up your data plan, and admins see them in their own labeled gallery when reviewing the submission. This replaces the WhatsApp / text-message workflow of sending job photos out-of-band. Regular users and household admins do not see this section — it only appears on contractor accounts.

### Estimates (Quotes)
<!-- roles: contractor -->

Estimates let you send a quote to the admin *before* the work happens — and then talk it through right inside LedgerX, instead of over text or email.

**Submitting an estimate:**
1. Tap **Submit an estimate**
2. Pick the **property** the quote is for
3. Give it a short **title** (e.g. "Roof repair quote") and, optionally, a description
4. Choose the **billing type**: **Total bill** (everything included) or **Labor only (materials separate)**
5. Attach your estimate as a **JPEG or PDF** (you can add more than one file)
6. Tap **Submit estimate**

**The conversation thread:** every estimate has its own chat. Open any estimate in **My estimates** to see the files you sent and a message area at the bottom. You and the admin can go back and forth there — ask questions, clarify scope, agree on a number. When the admin replies, a small red badge with the message count appears on that estimate so you know there's something new to read.

**Estimate statuses:**
- 🟡 **Open** — submitted and under discussion
- 🟢 **Accepted** — the admin approved the quote
- ⚪ **Rejected** — the admin declined it

Your estimate files stay on record until an admin removes them — there's no contractor delete button for estimates, so nothing you send disappears on its own.

**Household admins** get the same **Add Transaction**, **Submit Invoice**, and **Submit Estimate** buttons at the top of the admin panel — oversight and submission live side by side, so you don't have to switch accounts to log your own work. Receipts you submit appear under the **Transactions** nav item — tap **Just mine** there to see only your own entries without opening Analytics.

---

## FAQ & Troubleshooting
<!-- roles: contractor, member, admin -->

**Q: I forgot my password and can't log in.**
A: If you've added an email to your account, use **Forgot password?** on the login screen. Otherwise, ask your admin to reset it from Admin → Manage Users.

**Q: I want to add an email so I can reset my own password.**
A: Sign in, open **Settings**, and enter your email under Add Email.

**Q: I can't see a household I should have access to.**
A: Your admin needs to add you as a member of that household.

**Q: My receipt photo or PDF won't upload.**
A: Supported formats are JPG, PNG, WebP, and PDF. Very large files may time out — try a slightly lower-resolution photo. PDFs that are password-protected cannot be uploaded.

**Q: The OCR scan filled in the wrong details.**
A: Just correct the fields manually before saving. OCR is a best-effort read — poor lighting, faded ink, or unusual receipt layouts can throw it off.

**Q: I accidentally deleted a transaction.**
A: Deletions are permanent. There is no undo — double-check before confirming.

**Q: My export is missing transactions.**
A: Check that you selected the correct household and date range. Transactions outside the range won't appear.

**Q: How do I become an admin?**
A: An existing admin must grant you admin privileges from Admin → Manage Users.

**Q: Can I belong to more than one household?**
A: Yes. An admin can add you to multiple households. Use the household selector on the Dashboard to switch between them.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Tailwind CSS |
| Build Tool | Vite |
| Backend & Database | Supabase (PostgreSQL) |
| Authentication | Supabase Auth (username/password) |
| File Storage | Supabase Storage (private bucket) |
| OCR | OpenAI gpt-4o-mini vision |
| PDF Generation | jsPDF |
| Charts | Recharts |
| Icons | Lucide React |
| Hosting | Hostinger VPS + nginx |
| Security | Row Level Security (RLS) on all tables |

---

## Developer Setup

### Prerequisites

- Node.js v18+
- Supabase project ([supabase.com](https://supabase.com))

### Installation

```bash
git clone https://github.com/phillyshah/LedgerX.git
cd LedgerX
npm install
```

### Environment Variables

Create `.env` in the project root:

```
VITE_SUPABASE_URL=https://bkxccrbfjoqtxbtekrgw.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

### Supabase

```bash
supabase link --project-ref bkxccrbfjoqtxbtekrgw
supabase db push
supabase functions deploy extract-receipt
supabase functions deploy update-user-email --no-verify-jwt
supabase functions deploy admin-create-user
supabase functions deploy admin-delete-user
supabase functions deploy admin-change-password
```

### Dev Server

```bash
npm run dev
npm run build
npm run typecheck
```

### Deploy to Hostinger

```bash
npm run build
rsync -avz --delete dist/ root@72.62.174.193:/var/www/ledger.90ten.life/
```

---

## License

Proprietary. All rights reserved.
