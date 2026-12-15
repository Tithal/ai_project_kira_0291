# AIDEVCOURSE

Next.js App Router starter with TypeScript. The project uses Node.js 24 LTS.

## Codespaces

Open the repository in GitHub Codespaces. Dependencies are installed automatically with `npm ci`, and port 3000 is forwarded by the dev container.

## Commands

```bash
npm run dev
npm test
npm run build
```

The full command set is `dev`, `build`, `start`, `lint`, and `test`.

## Environment variables

Copy `.env.example` to `.env.local` and set the Supabase project URL and publishable anon key. These are public client-side values; never put a service-role key in the browser environment.

```text
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

Run [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor to create the tables, profile trigger, row-level security policies, and private `campaign-media` bucket. The app expects the bucket to remain private and uses signed URLs for image display.
