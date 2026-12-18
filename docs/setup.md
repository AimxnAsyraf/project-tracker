# Local setup

How to run Project Tracker on your own computer, run the checks, and change the database.
To put it online for the team, see [deployment.md](deployment.md).

## What you need

- **Node.js 22** or newer (`node -v`)
- **pnpm 10**. The exact version is pinned in `package.json` (`packageManager`), so `corepack enable` installs it for you.
- **Git**

No Supabase or Google account is needed to try the app locally.

## 1. Install

```bash
git clone https://github.com/AimxnAsyraf/project-tracker.git
```

```bash
cd project-tracker && pnpm install
```

## 2. Pick a database

The app reads one variable, `DATABASE_URL`, and supports two kinds:

| `DATABASE_URL` | What it is | Use it for |
|---|---|---|
| `pglite:./.dev-db` | An embedded Postgres stored in a local folder. Tables are created automatically on first use. | Trying the app, local development |
| `pglite:memory` | The same, but kept in memory and lost on exit | Unit tests (set up for you) |
| `postgresql://…` | A real Postgres, such as your Supabase database | Production, or testing against real data |

## 3. Run it without accounts (quickest)

This uses the embedded database and a **test-only sign-in shortcut**, so you don't need Google or Supabase.

Create the first admin:

```bash
DATABASE_URL=pglite:./.dev-db SEED_ADMIN_EMAIL=you@example.com SEED_ADMIN_NAME="You" pnpm db:seed
```

Start the app:

```bash
DATABASE_URL=pglite:./.dev-db E2E_AUTH_BYPASS=1 NEXT_PUBLIC_SUPABASE_URL=http://localhost NEXT_PUBLIC_SUPABASE_ANON_KEY=dev pnpm dev
```

Then sign in:

1. Open <http://localhost:3000>. You'll land on the login page.
2. In the browser's devtools (*Application → Cookies → http://localhost:3000*), add a cookie named `e2e_email` with the value `you@example.com`.
3. Reload. You're now signed in as that admin.

To act as someone else, invite them under **Team** and change the cookie to their email.

> **About the shortcut.** `E2E_AUTH_BYPASS=1` skips Google entirely and trusts the cookie. Unless `DATABASE_URL` is an embedded
> `pglite:` database (and never on Vercel production), every request fails with an error naming the problem. Don't put it
> in any shared environment.

## 4. Run it with real Google sign-in

Use this when you want to test the real login, usually against your Supabase project (see [deployment.md](deployment.md), steps 1–3).

1. Copy the example env file:

   ```bash
   cp .env.example .env.local
   ```

2. Fill in `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. You can keep
   `DATABASE_URL=pglite:./.dev-db` to use a local database with real Google sign-in.
3. In Supabase, make sure `http://localhost:3000/**` is in *Authentication → URL Configuration → Redirect URLs*.
4. Seed your admin with the email of your Google account (it reads `.env.local` only if you export the values, so pass them inline):

   ```bash
   DATABASE_URL=pglite:./.dev-db SEED_ADMIN_EMAIL=you@gmail.com SEED_ADMIN_NAME="You" pnpm db:seed
   ```

5. Start the app with `pnpm dev`, open <http://localhost:3000>, and choose **Sign in with Google**.

`.env.local` is git-ignored. Never commit it.

## Environment variables

| Variable | Needed | What it does |
|---|---|---|
| `DATABASE_URL` | Always | Database to use (see step 2) |
| `NEXT_PUBLIC_SUPABASE_URL` | Always | Your Supabase project URL. Any value works with the sign-in shortcut. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Always | Supabase public key: the *publishable* key (`sb_publishable_…`) or the legacy *anon* key. Any value works with the shortcut. |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_NAME` | Only for `pnpm db:seed` | Creates the first admin |
| `E2E_AUTH_BYPASS` | Local testing only | `1` turns on the sign-in shortcut |

## Checks

Run these before pushing:

```bash
pnpm lint && pnpm typecheck && pnpm test
```

Browser tests build the app and run it against a fresh embedded database in `.e2e-db/`:

```bash
pnpm e2e --trace off
```

If Playwright can't find a browser, install one once with `pnpm exec playwright install chromium`.

## Changing the database schema

1. Edit `src/db/schema.ts`.
2. Generate a migration:

   ```bash
   pnpm db:generate
   ```

3. Read the new SQL file in `drizzle/`, then commit it together with the schema change.
4. Local `pglite:` databases pick it up automatically on the next start. For Supabase, run `pnpm db:migrate`
   (see [deployment.md → Updating](deployment.md#updating-after-a-change)).

If your local database gets into a bad state, stop the app and delete the folder (`rm -rf .dev-db`), then seed again.

## Useful scripts

| Script | What it does |
|---|---|
| `pnpm dev` | Start the app with live reload on port 3000 |
| `pnpm build` / `pnpm start` | Production build, then serve it |
| `pnpm db:seed` | Add default project types and the first admin (safe to run again) |
| `pnpm db:migrate` | Apply migrations in `drizzle/` to a Postgres database |
| `pnpm db:generate` | Create a migration from schema changes |
