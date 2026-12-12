# Invoicer for Vite

Use the repository's pnpm version and run `pnpm install` at the repository root. In this workspace's `.env.local`, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to the project's public URL and publishable key. Allow the development and production origins in Supabase Auth's redirect URLs.

From the repository root:

- `pnpm --filter web dev` starts the app.
- `pnpm --filter web test` runs calculation, validation, and PDF checks.
- `pnpm --filter web build` builds the static site with the configured public environment variables.
- `pnpm --filter web start` serves the production build locally.

Publish `apps/web/dist` at the site root. Configure the host to serve existing assets directly and rewrite unmatched application routes to `/index.html`. This supports direct visits and refreshes on invoice and customer detail pages. PDF preview and download run in the browser using bundled fonts and a local PDF.js worker.

The twelve repository skills in `.agents/skills` come from [Invoicely commit 820d3c5](https://github.com/legions-developer/invoicely/tree/820d3c51604faa10d44126e019c1fad51b54d96f/.agents/skills).
