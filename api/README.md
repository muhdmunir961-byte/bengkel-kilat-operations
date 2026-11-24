# Bengkel Kilat API handoff

The current app runs from `localStorage` so it is previewable offline. This folder is the production seam:

- **Neon Postgres** stores users, vehicles, jobs, stage events, invoices, attendance and feedback.
- **Cloudflare R2** stores job-card photos. The browser never receives an R2 secret; it uploads to the Worker, which validates the role and writes to the bound bucket.
- **Cloudflare Worker** (`worker.js`) exposes the small JSON API used by the future frontend adapter.

## Setup

1. Create a Neon project and run `schema.sql` in the Neon SQL editor.
2. Create an R2 bucket named `bengkel-kilat-photos`.
3. Copy `wrangler.toml.example` to `wrangler.toml` and set the bucket name.
4. Install dependencies in this folder: `npm install`.
5. Add the database URL as a Worker secret:

```sh
npx wrangler secret put DATABASE_URL
```

6. Deploy:

```sh
npx wrangler deploy
```

## Authentication boundary

`worker.js` uses the `X-User-Id` header as a deliberately small integration seam. Replace `getActor()` with your Supabase/Auth.js/Clerk/JWT verifier before production. Never trust a role sent by the browser. The role must be read from `users.role` in Neon.

## Routes

- `GET /api/health`
- `GET /api/jobs`
- `GET /api/jobs/:id`
- `POST /api/jobs`
- `PATCH /api/jobs/:id/stage`
- `POST /api/jobs/:id/photos` (multipart upload to R2)
- `GET /media/:key` (private R2 object streamed through the Worker)
- `GET /api/invoices`
- `POST /api/invoices/:id/payments`
- `POST /api/feedback`

All mutating routes enforce owner/admin access except customer feedback, which is limited to the job's customer identity.
