# Project Tracker

Internal web app for a small agency to track **clients, projects, tasks (Kanban), meetings and docs**.

**Stack:** Next.js 16 (App Router, Server Actions) · Supabase (Postgres + Google sign-in) · Drizzle ORM ·
Tailwind + shadcn/ui · Tiptap · dnd-kit · Vitest · Playwright.

- **Sign-in is Google only, and invite-only.** A Google account gets in only if an admin added its email under **Team**.
- **Roles:** *Admin* manages the team and can delete anything. *Member* creates and edits everything but can't delete.

## Quick start (no accounts needed)

```bash
pnpm install
```

```bash
DATABASE_URL=pglite:./.dev-db SEED_ADMIN_EMAIL=you@example.com SEED_ADMIN_NAME="You" pnpm db:seed
```

```bash
DATABASE_URL=pglite:./.dev-db E2E_AUTH_BYPASS=1 NEXT_PUBLIC_SUPABASE_URL=http://localhost NEXT_PUBLIC_SUPABASE_ANON_KEY=dev pnpm dev
```

Set a cookie `e2e_email=you@example.com` for `localhost:3000` in devtools, then open <http://localhost:3000>.
Full details are in [docs/setup.md](docs/setup.md).

## Checks

```bash
pnpm lint && pnpm typecheck && pnpm test
```

```bash
pnpm e2e --trace off
```

## Documentation

| | |
|---|---|
| [User guide](docs/user-guide.md) | How the team uses the app |
| [Setup](docs/setup.md) | Run it locally, environment variables, schema changes |
| [Deployment](docs/deployment.md) | Free hosting on Netlify + Supabase, Google sign-in, updates, backups, troubleshooting |
| [Architecture](docs/architecture.md) | Code layout, request flow, data model, conventions |
| [Decisions](docs/decisions.md) | Why things work as they do, and known limitations |
| [Spec](docs/spec.md) | Agreed v1 scope |
