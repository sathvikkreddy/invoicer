# Invoicer

The React + Vite app lives in `apps/web` and uses shared shadcn/ui components. See [setup instructions](SETUP.md) for local development and static hosting.

## Adding components

To add components to your app, run the following command at the root of your `web` app:

```bash
pnpm dlx shadcn@latest add button -c apps/web
```

This will place the ui components in the `packages/ui/src/components` directory.

## Using components

To use the components in your app, import them from the `ui` package.

```tsx
import { Button } from "@workspace/ui/components/button";
```

## Business data model

Authentication identifies a person. `business_memberships` links users to businesses
with an `owner` or `member` role. Membership grants access to business records;
`invoices.created_by` records the original creator and does not determine ownership.
Only owners can change business settings and invoice defaults. Members can manage
customers, create/edit invoices, and cancel invoices.

A signed-in user without a membership completes business setup. The atomic
`create_business` RPC creates the business, owner membership, and invoice defaults.
For now, each account can create its first business, and the app opens its earliest
membership. The membership model supports multiple users and businesses; joining,
approval requests, membership management, and business switching are deferred.
Unapproved users have no membership and cannot access that business's records.

Invoices, customers, invoice defaults, and financial-year sequences carry a
`business_id`. Invoice items inherit access from their invoice. A composite foreign
key prevents invoices from referencing another business's customer. Invoice numbers
are unique within a business, with independent numbering per business/financial
year. New businesses use `INV/YYYY-YY/number`; the migrated business retains `SLNP`.
Seller snapshots and creator metadata are preserved when editing invoices.

Apply `supabase/migrations/20261205181010_business_ownership.sql` with the application's
normal migration deployment before deploying the updated frontend. It converts the
singleton business to a UUID, migrates the existing `app_owner` to an owner
membership, links existing business data, backfills invoice creators, and replaces
singleton access policies with membership checks. Existing invoice numbers, totals,
seller snapshots, and cancellation details are preserved. The old `app_owner`
table is removed. The migration was applied to the hosted `invoicer` project on 5 December 2026.

Database regression tests in `supabase/tests/*.sql` run as a database administrator
against a migrated test database and roll back their fixtures. For example:

```sh
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/business_ownership.sql
```

These tests cover business setup, isolation, shared member access, trusted creators,
per-business numbering, customer ownership, cancellation, and settings permissions,
as well as invoice calculation and item history regressions.

## Frontend feature structure

The web app groups screens and their supporting hooks under `features/invoices`, `features/customers`, `features/settings`, `features/auth`, and `features/workspace`. Start in the owning feature when changing a workflow. For example, invoice editing, item suggestions, and PDF preview live together in `features/invoices`. App-level controls used across features live in `components`. The shared design-system primitives live in `packages/ui`.

### React patterns in the Vite app

- React Hook Form owns the invoice draft. The fields, totals, and PDF preview read from the same values. The Zod resolver validates the draft on submission.
- The invoice editor uses `useFieldArray` for item order and row identity. Copying creates a new row key. Removing an item preserves the keys of its neighbors. Autocomplete updates the existing row, and validation paths follow the current row positions.
- Each list feature owns its search and pagination state. The workspace mounts both list providers above the routed screens so returning from an invoice or customer record restores the list position. Providers reset when the signed-in user or active business changes.
