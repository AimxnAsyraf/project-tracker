# Project Tracker

Internal web app for a small agency to track **clients, projects, tasks (Kanban), meetings and docs**.
See [`SPEC.md`](SPEC.md) for what v1 does and doesn't include.

**Stack:** Next.js 16 (App Router, Server Actions) · Supabase (Postgres + Google sign-in) · Drizzle ORM ·
Tailwind + shadcn/ui · Tiptap · dnd-kit · Vitest · Playwright.

## How it works

- **Sign-in is Google only, and invite-only.** A Google account can enter only if an admin has added its email under
  **Admin → Team**. Nobody can sign themselves up.
- **Roles:** *Admin* can manage the team and delete anything. *Member* can create and edit everything but can't delete.
- Business rules live in `src/features/<feature>/service.ts` and are unit-tested against an in-memory Postgres (PGlite).
  Pages and Server Actions are thin wrappers around them.

## Run it locally (no accounts needed)

You can try the app with an embedded database and a test-only sign-in:

```bash
pnpm install
```

```bash
DATABASE_URL=pglite:./.dev-db SEED_ADMIN_EMAIL=you@example.com SEED_ADMIN_NAME="You" pnpm db:seed
```

```bash
DATABASE_URL=pglite:./.dev-db E2E_AUTH_BYPASS=1 NEXT_PUBLIC_SUPABASE_URL=http://localhost NEXT_PUBLIC_SUPABASE_ANON_KEY=dev pnpm dev
```

Then, in the browser's devtools, set a cookie `e2e_email=you@example.com` for `localhost:3000` and open
<http://localhost:3000>. `E2E_AUTH_BYPASS` is for local testing only. The app refuses to start with it on Vercel production.

## Checks

```bash
pnpm lint && pnpm typecheck && pnpm test
```

```bash
pnpm e2e --trace off
```

`pnpm e2e` builds the app and runs the browser tests against a fresh embedded database (`.e2e-db/`).

## Deploy (Supabase + Vercel)

These steps use your own accounts, and you only do them once.

1. **Supabase project.** Create a project. From *Project Settings*, copy:
   - the Postgres **connection pooler URI** → `DATABASE_URL`
   - the **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - the **anon / publishable key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
2. **Google OAuth client.** In Google Cloud Console, create an OAuth client of type *Web application*.
   Add the callback URL shown in Supabase (*Authentication → Sign In / Providers → Google*) as an
   **Authorized redirect URI**. Paste the client ID and secret into that Supabase Google provider and enable it.
   Supabase's guide: <https://supabase.com/docs/guides/auth/social-login/auth-google>.
   Then **turn off the Email provider** (*Sign In / Providers → Email*): the app accepts only confirmed Google sign-ins,
   and leaving email sign-up on just gives strangers a way to create Supabase accounts.
3. **Allowed redirect URLs.** In Supabase *Authentication → URL Configuration*, set the Site URL to your production
   domain. Add `http://localhost:3000/auth/callback` and `https://<your-domain>/auth/callback` to the redirect URLs.
4. **Create the tables and the first admin** (run locally against the Supabase database):

   ```bash
   DATABASE_URL="<pooler uri>" pnpm db:migrate
   ```

   ```bash
   DATABASE_URL="<pooler uri>" SEED_ADMIN_EMAIL=you@yourcompany.com SEED_ADMIN_NAME="Your Name" pnpm db:seed
   ```

5. **Vercel.** Import the GitHub repo and set the environment variables `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`. **Never set `E2E_AUTH_BYPASS`.**
6. **Invite the team.** Sign in with your Google account, open **Admin → Team**, and add each teammate's Google email.

After a schema change, run `pnpm db:generate` and commit the new file in `drizzle/`, then run `pnpm db:migrate`
against production.
