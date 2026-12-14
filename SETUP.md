# Invoicer setup

The app uses React and Vite, shadcn/ui (Base UI), and the existing Supabase project `rlzryucgdfsvqlijvjxr`.

## Run locally

Install dependencies with `pnpm install`, then run `pnpm dev`. Configure `apps/web/.env.local`:

```dotenv
VITE_SUPABASE_URL=https://rlzryucgdfsvqlijvjxr.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<publishable key from Supabase>
```

The development environment is already configured. No service-role key is used.

## Google sign-in

1. Create a Web application OAuth client in Google Cloud and configure its consent screen. If the consent screen is in testing mode, add your account as a test user.
2. Add `https://rlzryucgdfsvqlijvjxr.supabase.co/auth/v1/callback` as an authorized redirect URI on that OAuth client.
3. Enable Google in Supabase Authentication → Sign In / Providers. Enter the client ID and secret there, keeping the secret out of the app.
4. In Supabase Authentication → URL Configuration, add `http://localhost:5173` to Redirect URLs. Add the production origin when deploying, and set the Site URL appropriately.
5. Sign in and complete business setup if your account has no membership.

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

React Router serves `/invoices`, `/invoices/new`, `/invoices/[id]`, `/customers`, `/customers/new`, `/customers/[id]`, `/payments`, `/purchases`, and `/settings`. `/` redirects to `/invoices`. A shared layout preserves the workspace and sidebar while the URL selects the screen. Record links support reloads, bookmarks, and browser Back/Forward; individual records are fetched by ID independently of the list limit. Duplication opens `/invoices/new?duplicate=[id]`. Unsaved edits prompt before leaving.

## PDF preview and download

Open an invoice to preview, download, duplicate, or cancel it. Saved invoices open read-only. Edit switches to Cancel and Save. Cancel discards the draft, and Save validates and persists it. The Preview tab can render unsaved form values without a database write. Download PDF exports the saved invoice.

The browser renders PDFs with `@react-pdf/renderer` and displays previews with `react-pdf` and its bundled PDF.js worker. Saved invoices load through Supabase under business RLS.

## Static hosting

Build with `pnpm build` using Node.js 22.13 or newer and the public Vite environment variables above. Publish `apps/web/dist` at the site root. Serve existing assets directly and rewrite unmatched application routes to `/index.html`.

### Cloudflare Workers

Connect the repository to Workers Builds and use these settings.

| Setting | Value |
| --- | --- |
| Worker name | `invoicer` (match the `name` in `wrangler.jsonc`) |
| Root directory | Repository root |
| Build command | `pnpm build` |
| Deploy command | `npx wrangler deploy` |

Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` under **Settings → Build → Build Variables and Secrets** before deploying. Workers Builds uses the pnpm version pinned in the root `package.json`. The Wrangler config serves the Vite output and enables SPA routing for direct links and refreshes.

Set the production `workers.dev` origin or custom domain as the Supabase Auth Site URL and add it to Redirect URLs for Google sign-in.

Downloaded PDFs and saved-list previews use saved seller/customer snapshots and stored totals; they do not recompute taxes or replace existing invoice details with current defaults. Embedded static Lato fonts include the rupee symbol. Their license is in `apps/web/public/fonts/OFL.txt`.

The layout supports long descriptions and repeated headers across pages. It includes terms/notes saved on the invoice and an unsigned signatory space. No scanned signature, bank details, copy labels, or fixed return/interest conditions are added automatically.

## Database and checks

The migration in `supabase/migrations/` is already applied to the hosted project. Do not reapply it there.

```sh
pnpm typecheck
pnpm lint
pnpm build
pnpm --filter web test
```

`supabase/tests/invoices.sql` tests calculations, edits, stale writes, fiscal-year reset, cancellation, precision, direct-write restrictions, and non-owner isolation. It runs in a transaction and rolls back all fixtures. Run against a development database with unused financial years 2097 and 2098. It reuses the existing owner for the transaction or creates a temporary owner when none exists; all fixtures are rolled back.

Google OAuth end-to-end testing requires the external Google provider configuration and an authorized redirect origin.

## Item reuse and invoice defaults

Each item has Copy, which inserts an independent copy immediately after that row. Title and description autocomplete search only saved invoices for the currently selected billed customer. Matches are case-insensitive substrings in the field being edited. Full item variants (including quantity and unit price) are deduplicated, newest invoice dates first, in pages of 25 with More matching items. Selecting a result replaces only that row's title, description, HSN, quantity, unit, and unit price. Cancelled saved invoices remain part of item history. The search uses an invoker RPC under owner RLS and is independent of the invoice list limit.

Settings → Invoice defaults configures notes, vehicle number, item title, item HSN, and units. The optional text defaults can be blank. New invoices use these values; Add item uses the item defaults, including on existing invoices. Existing rows and duplicated invoices retain their source values. Business settings and defaults save atomically through `save_business_settings`. Defaults live in a separate singleton `invoice_defaults` table and never enter invoice seller snapshots.

The dark-mode D shortcut is removed; the Appearance control still changes the theme. The sidebar shortcut is unchanged. Database regression checks for customer-scoped history, deduplication, pagination, atomic settings, and owner RLS are in `supabase/tests/item_history.sql`; they roll back synthetic data.
