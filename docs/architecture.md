# Architecture

A map of the code for whoever changes it next. For what the app does, see [spec.md](spec.md).

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 App Router, React 19, Server Components and Server Actions |
| Auth | Supabase Auth with Google OAuth only (`@supabase/ssr`) |
| Database | Postgres (Supabase), accessed with Drizzle ORM. PGlite (embedded Postgres) runs the tests and local dev. |
| Validation | Zod |
| UI | Tailwind CSS 4, shadcn/ui (Base UI primitives), lucide icons, sonner toasts |
| Kanban | dnd-kit |
| Docs editor | Tiptap (rich text stored as JSON) |
| Tests | Vitest (unit, against PGlite), Playwright (end to end) |

## Folder layout

```
src/
  app/
    login/, auth/callback/, auth/signout/   public routes: sign-in flow
    (app)/                                  everything behind sign-in
      layout.tsx                            app shell, loads the signed-in user
      page.tsx                              home: project card grid
      clients/ projects/ meetings/ docs/    pages per area
      admin/users, admin/project-types      admin-only pages (404 for members)
      error.tsx                             recoverable error screen
  features/<area>/
    service.ts      business rules: plain functions (db, actor, input)
    actions.ts      'use server' wrappers that call the service
    components/     forms and lists shared by several pages
  lib/
    auth/           session, sign-in rules, Supabase clients, test bypass
    action.ts       runAction / mutate: the shared Server Action wrapper
    errors.ts       AppError and its subclasses (user-facing messages)
    db-errors.ts    turns Postgres error codes into AppErrors
    validate.ts     Zod helpers
  db/
    schema.ts       all tables, enums and constraints
    index.ts        createDb / getDb (Postgres or PGlite from DATABASE_URL)
  components/       shared UI (shell, rich-text editor, dialogs, ui/ = shadcn)
  proxy.ts          runs before every request: refreshes the session, redirects signed-out visitors
drizzle/            generated SQL migrations (committed)
scripts/            migrate.ts, seed.ts
tests/unit, tests/e2e, tests/helpers
```

## How a request flows

**Reading a page:**

1. `src/proxy.ts` refreshes the Supabase session cookie and sends signed-out visitors to `/login`.
2. The page calls `getAuthedDb()` (`src/lib/auth/authed-db.ts`). It loads the signed-in team member, redirecting if
   there's none or the account isn't allowed, and only then returns the database.
   A unit test (`tests/unit/page-guard.test.ts`) fails if any page under `src/app/(app)` uses `getDb()` directly.
3. The page calls a service function such as `listProjectCards(db, filters)` and renders the result.

**Changing data:**

1. A form calls a Server Action in `src/features/<area>/actions.ts`.
2. The action calls `mutate(paths, (db, actor) => service(db, actor, input))` from `src/lib/action.ts`, which:
   - loads the signed-in actor and the database;
   - runs the service;
   - returns `{ ok: true, data }`, or `{ ok: false, error }` for any `AppError` or known database error
     (deleted reference, duplicate, malformed ID);
   - revalidates the listed pages so they show fresh data.
3. The service validates input with Zod (`parse`), checks permissions (`assertAdmin` for deletes), and writes. Writes
   that must happen together use a transaction.

Business rules live **only** in services, which take a plain `db` and `actor`. That is why they can be unit-tested
against an in-memory database without Next.js.

## Sign-in and access

- Google → Supabase → `/auth/callback`, which exchanges the one-time code for a session cookie.
- `getSessionEmail` (`src/lib/auth/session.ts`) trusts an identity only if Google verified the email
  (`trustedGoogleEmail`).
- `resolveSignIn` (`src/lib/auth/sign-in.ts`) looks the email up in the `users` table. Unknown emails get *not_invited*,
  and deactivated ones get *deactivated*. Sign-in never creates users; only an admin can, under **Team**.
- Roles: **admin** (manage team and project types, delete anything) and **member** (create and edit everything).
  Everyone sees everything.

**Test-only bypass:** with `E2E_AUTH_BYPASS=1` and a `pglite:` database, an `e2e_email` cookie stands in for Google
(`src/lib/auth/bypass.ts`). In any other setup, every request throws.

## Data model

```
users ─┬─< projects (lead)          clients ─┬─< contacts
       ├─< tasks (assignee)                  ├─< projects
       └─< meeting_attendees                 ├─< meetings
                                             └─< docs
project_types ─< projects ─┬─< tasks
                           ├─< project_links
                           ├─< meetings ─┬─< meeting_attendees (user OR contact)
                           │             └─< action_items ── task (once converted)
                           └─< docs
```

Rules enforced by the database:

| Rule | Where |
|---|---|
| A client with projects can't be deleted (the error names how many) | `projects.client_id` is `restrict` |
| A project type in use can't be deleted | `projects.type_id` is `restrict` |
| Deleting a project deletes its tasks and links | `cascade` |
| Deleting a project or client keeps its meetings and docs (they lose the link) | `set null` |
| An attendee is exactly one user or one contact | CHECK `attendee_exactly_one` |
| A doc has at most one owner: project, client, or none (company-wide) | CHECK `doc_single_owner` |
| An action item converts to at most one task | unique `action_items.task_id` |

Other rules live in the services:

- **Task order:** each column keeps positions `0..n`. Moving a card renumbers its column in a transaction
  (`moveTask`), and a status change from the dialog appends the card to the bottom of the new column.
- **Progress:** Done tasks ÷ all tasks, shown on project cards (`computeProgress`).
- **Action item → task:** creates a task in *To do* and links it back to the meeting. Converting twice returns the
  same task.
- **Project links:** only `http`/`https` URLs are accepted.

## Tests

| Kind | Where | Runs against |
|---|---|---|
| Unit | `tests/unit/*.test.ts` | A fresh in-memory PGlite per test file, with real migrations |
| End to end | `tests/e2e/smoke.spec.ts` | A production build on port 3100, with an embedded DB and the test sign-in bypass |

Helpers in `tests/helpers/` create users, clients, projects and tasks in one line each.

## Conventions

- Add a feature by adding a `service.ts` function with a unit test first, then a thin action and a page.
- Throw `ValidationError`, `NotFoundError`, `ForbiddenError` or `ConflictError` for anything the user should read.
  Any other error is a bug and shows the error screen.
- Never call `getDb()` from a page. Use `getAuthedDb()`.
- Schema changes go through `pnpm db:generate`. Never edit an existing migration file.
