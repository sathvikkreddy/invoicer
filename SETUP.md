# Invoicer setup

The app uses Next.js, shadcn/ui (Base UI), and the existing Supabase project `rlzryucgdfsvqlijvjxr`.

## Run locally

Install dependencies with `pnpm install`, then run `pnpm dev`. Configure `apps/web/.env.local`:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://rlzryucgdfsvqlijvjxr.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key from Supabase>
```

The development environment is already configured. No service-role key is used.

## Google sign-in

1. Create a Web application OAuth client in Google Cloud and configure its consent screen. If the consent screen is in testing mode, add your account as a test user.
2. Add `https://rlzryucgdfsvqlijvjxr.supabase.co/auth/v1/callback` as an authorized redirect URI on that OAuth client.
3. Enable Google in Supabase Authentication → Sign In / Providers. Enter the client ID and secret there, keeping the secret out of the app.
4. In Supabase Authentication → URL Configuration, add `http://localhost:3000` to Redirect URLs. Add the production origin when deploying, and set the Site URL appropriately.
5. Sign in through the app once. It will show an access-pending screen until the account is authorized.
6. Run this in the Supabase SQL editor, replacing the email with your exact Google account email:

```sql
insert into public.app_owner (user_id)
select id from auth.users
where lower(email) = lower('YOUR_GOOGLE_EMAIL')
  and email_confirmed_at is not null;
```

The singleton constraint permits exactly one owner. Other signed-in accounts cannot read business data or create invoices. Reload after authorization. Do not grant owner access automatically to the first person who signs in.

## Invoice behaviour

- Create, save, edit, duplicate, and cancel; no draft/issued workflow or payment status.
- Number format `SLNP/2026-27/1`. Financial years start April 1. Numbers are assigned atomically on first save, preserved on edits, and not reused after cancellation.
- Editing cannot move an invoice into a different financial year. Duplicate it to create a new invoice in another year.
- Item amounts round half up to two decimals before summing. Matching seller/billing state codes apply 9% CGST + 9% SGST; different codes apply 18% IGST. Each tax component rounds to two decimals. Transport is included in the taxable amount. HSN is optional on invoice items.
- Invoice seller/billing/shipping details are snapshots. Seller details stay fixed on existing invoices; billing and shipping remain editable.
- Quantities and unit prices accept up to two decimals. Supported units are Nos and Kgs. No aggregate quantity mixes these units.
- Optimistic version checks prevent overwriting another saved edit. All invoice writes use database RPCs; clients cannot directly change totals, numbering, or items.
- The invoice list currently loads the most recent 1,000 invoices, including cancelled records. Filter by Active or Cancelled. Invoice value excludes cancelled invoices; the record count includes them.
- Migration of historical data is excluded.

## Cancellation

Cancellation replaces soft deletion for every saved invoice. A reason is required. The invoice remains visible with its cancellation timestamp and original number, and becomes read-only. Its number is permanently reserved; the sequence never moves backwards. Duplicate a cancelled invoice to start a separate active invoice with a new number on save.

Invoice number and financial year are immutable in Postgres. A table constraint requires the invoice date to fall from April 1 through March 31 of that financial year, and the editor limits date selection to the same range. Cancellation locks the row and checks its version to prevent cancelling an outdated edit. The old delete RPC is removed. Existing soft-deleted records are retained as cancelled invoices.

## Customer GSTIN

Customer GSTIN is required when creating or editing a customer. React Hook Form/Zod show a field error for missing or malformed GSTINs, and the database rejects missing, blank, or malformed customer GSTINs.

## Form validation

React Hook Form and Zod validate invoices, customers, business settings, and cancellation reasons. Forms use `noValidate`; browser validation popups are disabled. A failed submission shows an error summary, shadcn FieldError messages, highlighted controls, accessible error descriptions, and focus on the first invalid field. Fields recheck after a submission attempt, including customer/address autofill and item-row changes. Preview never submits or validates the form. Database constraints remain the final authority. Run `pnpm --filter web test:validation` for schema checks.

## Navigation

The Next.js App Router serves `/invoices`, `/invoices/new`, `/invoices/[id]`, `/customers`, `/customers/new`, `/customers/[id]`, and `/settings`. `/` redirects to `/invoices`. A shared layout preserves the workspace and sidebar while the URL selects the screen. Record links support reloads, bookmarks, and browser Back/Forward; individual records are fetched by ID independently of the list limit. Duplication opens `/invoices/new?duplicate=[id]`. Unsaved edits prompt before leaving.

## PDF preview and download

Use the preview (eye) and download buttons in the invoice list. The editor has Preview, Save, and Download. Preview renders current form values, including missing or invalid details, without validation or database writes. It is labelled PREVIEW - UNSAVED and never assigns an invoice number. Save validates and persists. Download validates, saves new/changed invoices, then exports their saved PDF with the assigned number. Saved, unchanged and cancelled invoices download without another save. Unsaved previews cannot be downloaded directly from the preview dialog.

The server renders A4 documents with `@react-pdf/renderer`; the preview displays those same bytes using `react-pdf` and a bundled PDF.js worker. Run the app on Node.js 22.13 or newer. The worker dependency must stay pinned to the exact `pdfjs-dist` version required by `react-pdf` when upgrading.

`/api/invoices/[id]/pdf` validates a bearer token using Supabase Auth and loads the saved header and ordered items under RLS. Missing or inaccessible invoices return 404. Cancelled invoices can be downloaded and are marked CANCELLED, with their cancellation date and reason. Responses are private and non-cacheable. No PDF storage bucket or service-role key is required. The separate POST `/api/invoices/preview/pdf` verifies the same session and owner access through business RLS, then renders the supplied form snapshot with permissive display fallbacks. It only reads seller details; it never calls save or touches invoice sequences.

Downloaded PDFs and saved-list previews use saved seller/customer snapshots and stored totals; they do not recompute taxes or replace existing invoice details with current defaults. Embedded static Lato fonts include the rupee symbol. Their license is in `apps/web/public/fonts/OFL.txt`.

The layout supports long descriptions and repeated headers across pages. It includes terms/notes saved on the invoice and an unsigned signatory space. No scanned signature, bank details, copy labels, or fixed return/interest conditions are added automatically.

## Database and checks

The migration in `supabase/migrations/` is already applied to the hosted project. Do not reapply it there. The owner is intentionally unprovisioned pending your Google email.

```sh
pnpm typecheck
pnpm lint
pnpm build
node --test apps/web/lib/invoice.test.mjs
pnpm --filter web test:pdf
```

`supabase/tests/invoices.sql` tests calculations, edits, stale writes, fiscal-year reset, cancellation, precision, direct-write restrictions, and non-owner isolation. It runs in a transaction and rolls back all fixtures. Run against a development database with unused financial years 2097 and 2098. It reuses the existing owner for the transaction or creates a temporary owner when none exists; all fixtures are rolled back.

Google OAuth end-to-end testing requires the external Google provider configuration and owner authorization above.

## Item reuse and invoice defaults

Each item has Copy, which inserts an independent copy immediately after that row. Title and description autocomplete search only saved invoices for the currently selected billed customer. Matches are case-insensitive substrings in the field being edited. Full item variants (including quantity and unit price) are deduplicated, newest invoice dates first, in pages of 25 with More matching items. Selecting a result replaces only that row's title, description, HSN, quantity, unit, and unit price. Cancelled saved invoices remain part of item history. The search uses an invoker RPC under owner RLS and is independent of the invoice list limit.

Settings → Invoice defaults configures notes, vehicle number, item title, item HSN, and units. The optional text defaults can be blank. New invoices use these values; Add item uses the item defaults, including on existing invoices. Existing rows and duplicated invoices retain their source values. Business settings and defaults save atomically through `save_business_settings`. Defaults live in a separate singleton `invoice_defaults` table and never enter invoice seller snapshots.

The dark-mode D shortcut is removed; the Appearance control still changes the theme. The sidebar shortcut is unchanged. Database regression checks for customer-scoped history, deduplication, pagination, atomic settings, and owner RLS are in `supabase/tests/item_history.sql`; they roll back synthetic data.
