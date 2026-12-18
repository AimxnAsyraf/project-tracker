# Agency Project Tracker v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the internal web app in `SPEC.md`: Google sign-in, clients, projects (card-grid home), a fixed Kanban per project, meetings whose action items become tasks, and rich-text docs, for a 5-person agency.

**Architecture:** One Next.js App Router app. All business rules live in plain TypeScript service functions under `src/features/<feature>/service.ts`. Each takes `(db, actor, input)`, so they are unit-testable against an in-memory Postgres (PGlite). Server Actions and pages are thin wrappers: they resolve the signed-in `Actor`, call a service, and revalidate. Supabase provides hosted Postgres and Google OAuth. Drizzle ORM owns the schema and migrations.

**Tech Stack:** Next.js 16 (App Router, TypeScript, Server Actions) · Tailwind CSS + shadcn/ui · Drizzle ORM + drizzle-kit · Supabase (Postgres + Auth, `@supabase/ssr`) · PGlite (`@electric-sql/pglite`) for tests and e2e · Tiptap (rich text) · dnd-kit (Kanban drag and drop) · Zod (input validation) · Vitest · Playwright · pnpm · Vercel hosting.

**Spec:** `docs/spec.md` (was `SPEC.md` at the project root while v1 was built). Read it before every task.

## Global Constraints

- Install every package at `@latest` at scaffold time. Do not hand-pin versions copied from this plan.
- Next.js 16 uses `src/proxy.ts`, not `middleware.ts`, for request interception.
- English UI only. Desktop-first; every page must stay usable at 375px width (no horizontal page scroll).
- Roles are exactly `admin` and `member`. **Only admins may delete any record** (client, contact, project, task, meeting, action item, doc, project type) and manage users. Members can create and edit everything.
- Every signed-in user sees all data. There are no client logins.
- Sign-in is **Google only**. Only emails already in `users` with `active = true` may enter. There is no self-signup.
- Enum values (DB value → label):
  - project status `active` Active · `on_hold` On hold · `completed` Completed · `archived` Archived
  - task status, in this column order: `backlog` Backlog · `todo` To do · `in_progress` In progress · `review` Review · `done` Done
  - priority `low` Low · `medium` Medium · `high` High · `urgent` Urgent
  - role `admin` · `member`
- Seeded project types: Website, Branding, App, Campaign. Admins can edit the list.
- Due dates, start dates and deadlines are Postgres `date` (no time, no timezone shift). Meeting time is `timestamptz`, shown in browser local time.
- Rich text (meeting agenda/notes, doc content) is stored as Tiptap JSON in `jsonb`.
- No notifications, emails, file uploads, comments, subtasks, labels, time tracking or invoices (spec §4).
- Every service function enforces permissions itself. Never rely on hiding a button.

## Review Focus

1. **A Google account not on the team list (or deactivated) signs in.** Expect: signed out and returned to `/login` with "Your account isn't invited. Ask an admin." No user row is created. → Task 2 test `resolveSignIn rejects uninvited and deactivated emails`.
2. **A project with zero tasks.** Expect: card shows 0% with an empty bar, not NaN or a crash. → Task 5 test `computeProgress returns 0 when there are no tasks`.
3. **An admin deletes a client that still has projects.** Expect: blocked with "Remove or reassign this client's 3 projects first.", not a silent cascade that wipes projects, tasks and meetings. → Task 3 test `deleteClient refuses while projects exist`.
4. **"Create task" pressed twice on one action item, or on a meeting with no project.** Expect: still exactly one task in the first case, and a clear "Link this meeting to a project first" in the second. → Task 7 tests `convertActionItemToTask is idempotent` and `... requires the meeting to have a project`.
5. **A member calls a delete Server Action directly (e.g. via devtools) even though the button is hidden.** Expect: `ForbiddenError`, nothing deleted. → Each delete has a `member cannot delete` test (Tasks 3, 4, 6, 7, 8).

---

## File Structure

```
agency-tracker/
  SPEC.md
  drizzle.config.ts
  drizzle/                         # generated SQL migrations (committed)
  scripts/seed.ts                  # seeds project types + first admin
  src/
    proxy.ts                       # refresh Supabase session; redirect signed-out → /login
    db/
      schema.ts                    # all tables + enums
      index.ts                     # getDb(): postgres-js or PGlite by DATABASE_URL
    lib/
      errors.ts                    # ForbiddenError, NotFoundError, ConflictError, ValidationError
      auth/
        actor.ts                   # Actor type, assertAdmin
        sign-in.ts                 # resolveSignIn (pure, testable)
        session.ts                 # requireActor() for pages/actions (server-only)
        supabase.ts                # @supabase/ssr server/browser clients
      action.ts                    # runAction(): wraps services, maps errors → {error}
    features/
      users/      service.ts  actions.ts
      clients/    service.ts  actions.ts
      projects/   service.ts  progress.ts  actions.ts
      tasks/      service.ts  actions.ts
      meetings/   service.ts  actions.ts
      docs/       service.ts  actions.ts
    components/
      app-shell.tsx  rich-text-editor.tsx  rich-text-view.tsx  ui/ (shadcn)
    app/
      login/page.tsx  auth/callback/route.ts
      (app)/layout.tsx              # AppShell + requireActor
      (app)/page.tsx                # Home: project card grid
      (app)/clients/…  (app)/projects/[id]/{board,meetings,docs,details}/…
      (app)/meetings/…  (app)/docs/…  (app)/admin/{users,project-types}/…
  tests/
    helpers/db.ts                  # createTestDb(), factories
    unit/…                         # one file per service
    e2e/smoke.spec.ts
```

---

### Task 1: Scaffold, schema and test harness

**Files:**
- Create: the Next.js app (`pnpm create next-app@latest agency-tracker --ts --tailwind --eslint --app --src-dir --use-pnpm`, run in `/home/user`, keeping the existing `SPEC.md`), `drizzle.config.ts`, `src/db/schema.ts`, `src/db/index.ts`, `src/lib/errors.ts`, `tests/helpers/db.ts`, `vitest.config.ts`, `playwright.config.ts`, `.env.example`
- Test: `tests/unit/schema.test.ts`

**Interfaces:**
- Produces:
  - `schema.ts`: tables `users, clients, contacts, projectTypes, projects, projectLinks, tasks, meetings, meetingAttendees, actionItems, docs`, with columns exactly as in SPEC §3. All ids are `uuid` defaults. `createdAt`/`updatedAt` are on every table except join tables. `tasks.position integer not null`. `meetingAttendees` has nullable `userId` + nullable `contactId`, a CHECK that exactly one is set, and unique indexes per (meeting, user) and (meeting, contact). `actionItems.taskId` is nullable and unique. FKs: `projects.clientId` **restrict**. `contacts → clients` cascade. `tasks, projectLinks → projects` cascade. `meetings.projectId/clientId` **set null**. `docs.projectId/clientId` **set null**. A CHECK on `docs` that not both `projectId` and `clientId` are set.
  - Exported enums `projectStatus`, `taskStatus`, `priority`, `role` (`pgEnum`) and TS types `ProjectStatus`, `TaskStatus`, `Priority`, `Role`. `TASK_STATUSES: readonly TaskStatus[]` in column order.
  - `type Db` (Drizzle Postgres database type usable with both drivers). `getDb(): Db` returns PGlite when `DATABASE_URL` starts with `pglite:` (`pglite:memory` or `pglite:./path`), otherwise postgres-js.
  - `errors.ts`: `class ForbiddenError`, `NotFoundError`, `ConflictError`, `ValidationError extends AppError` (`AppError extends Error { code: string }`). The message is user-facing English.
  - `tests/helpers/db.ts`: `createTestDb(): Promise<Db>` (fresh in-memory PGlite plus all migrations), `makeUser(db, overrides?)`, `makeClient(db, overrides?)`, `makeProject(db, overrides?)`, `makeTask(db, overrides?)`. Each returns the inserted row. `makeUser` defaults to `role: 'member'`, `active: true`.
  - package scripts: `dev, build, test (vitest run), typecheck (tsc --noEmit), lint, db:generate, db:migrate, db:seed, e2e (playwright test)`.

- [ ] **Step 1: Scaffold the app, add dependencies (`drizzle-orm postgres @electric-sql/pglite zod`, dev `drizzle-kit vitest @playwright/test tsx`), init shadcn/ui, `git init`, first commit.**
- [ ] **Step 2: Write the failing test** `tests/unit/schema.test.ts`:
```ts
test('migrations apply and enums match the spec', async () => {
  const db = await createTestDb();
  expect(TASK_STATUSES).toEqual(['backlog','todo','in_progress','review','done']);
  expect(projectStatus.enumValues).toEqual(['active','on_hold','completed','archived']);
  expect(priority.enumValues).toEqual(['low','medium','high','urgent']);
  const client = await makeClient(db);
  const project = await makeProject(db, { clientId: client.id });
  expect(project.status).toBe('active');
});
test('a doc cannot belong to both a project and a client', async () => {
  // insert a docs row with both ids → rejects (check constraint)
});
test('an attendee row must reference exactly one of user or contact', async () => { /* both null → rejects */ });
```
- [ ] **Step 3: Run** `pnpm test` → FAIL (schema/helpers missing).
- [ ] **Step 4: Implement** `schema.ts`, `db/index.ts`, `errors.ts` and the test helpers. Then run `pnpm db:generate` to create `drizzle/0000_*.sql`. `createTestDb` applies it with `drizzle-orm/pglite/migrator`.
- [ ] **Step 5: Run** `pnpm test && pnpm typecheck` → PASS.
- [ ] **Step 6: Commit** `git add -A && git commit -m "scaffold app, schema, and PGlite test harness"`

---

### Task 2: Google sign-in, team allow-list, app shell, user admin

**Files:**
- Create: `src/lib/auth/{actor,sign-in,session,supabase}.ts`, `src/proxy.ts`, `src/app/login/page.tsx`, `src/app/auth/callback/route.ts`, `src/lib/action.ts`, `src/components/app-shell.tsx`, `src/app/(app)/layout.tsx`, `src/features/users/{service,actions}.ts`, `src/app/(app)/admin/users/page.tsx`, `scripts/seed.ts`
- Test: `tests/unit/auth.test.ts`, `tests/unit/users.test.ts`

**Interfaces:**
- Consumes: `Db`, `users`, errors, test helpers (Task 1).
- Produces:
  - `type Actor = { id: string; name: string; email: string; role: Role }`
  - `assertAdmin(actor: Actor): void`. It throws `ForbiddenError('Only admins can do this.')`.
  - `resolveSignIn(db, email: string): Promise<{ ok: true; actor: Actor } | { ok: false; reason: 'not_invited' | 'deactivated' }>`. Email matching is case-insensitive and trimmed.
  - `requireActor(): Promise<Actor>` (server-only). It reads the Supabase session email, then runs `resolveSignIn`. If there's no session it redirects to `/login`. If the result is not ok, it signs out and redirects to `/login?error=<reason>`. **E2E bypass:** when `E2E_AUTH_BYPASS=1`, it reads the email from cookie `e2e_email` instead. If `E2E_AUTH_BYPASS=1` and `VERCEL_ENV === 'production'`, it throws at startup.
  - `runAction<T>(fn: (db: Db, actor: Actor) => Promise<T>): Promise<{ ok: true; data: T } | { ok: false; error: string }>`. It maps `AppError` to its message and rethrows anything else.
  - users service: `inviteUser(db, actor, { email, name, role })` (admin; `ConflictError` if the email exists), `setUserRole(db, actor, userId, role)` (admin), `setUserActive(db, actor, userId, active)` (admin), `listUsers(db)`. An admin cannot demote or deactivate themselves (`ValidationError('You can't remove your own admin access.')`).
  - `scripts/seed.ts`: idempotent. It inserts the 4 project types, plus an admin user from `SEED_ADMIN_EMAIL`/`SEED_ADMIN_NAME` if that email is absent.

- [ ] **Step 1: Write failing tests**:
```ts
test('resolveSignIn accepts an active invited user, case-insensitively', ...)  // 'Aiman@X.com ' matches 'aiman@x.com'
test('resolveSignIn rejects uninvited and deactivated emails', ...)            // reasons 'not_invited' / 'deactivated'; users count unchanged
test('assertAdmin throws ForbiddenError for members', ...)
test('member cannot invite, change roles, or deactivate', ...)                 // each rejects ForbiddenError
test('admin cannot demote or deactivate themselves', ...)
test('inviteUser rejects a duplicate email', ...)                              // ConflictError
```
- [ ] **Step 2: Run** `pnpm test tests/unit/auth.test.ts tests/unit/users.test.ts` → FAIL.
- [ ] **Step 3: Implement** the services and `resolveSignIn`. Then wire Supabase:
  - `supabase.ts` uses `@supabase/ssr` `createServerClient`/`createBrowserClient`.
  - `/login` has one "Sign in with Google" button (`signInWithOAuth({ provider: 'google', options: { redirectTo: <origin>/auth/callback } })`). It shows the `?error=` message: not_invited → "Your account isn't invited. Ask an admin.", deactivated → "Your account has been deactivated."
  - `/auth/callback` runs `exchangeCodeForSession`, then redirects to `/`.
  - `proxy.ts` refreshes the session and sends signed-out requests (except `/login`, `/auth/*`) to `/login`.
- [ ] **Step 4: Build** `AppShell`. It has a left sidebar (Projects, Clients, Meetings, Docs, and Admin for admins only), user name, and a sign-out button. Below `md` the sidebar collapses to a top bar with a menu sheet. Add the `/admin/users` page with an invite form, role select, and active toggle, all through `runAction`.
- [ ] **Step 5: Run** `pnpm test && pnpm typecheck && pnpm lint` → PASS.
- [ ] **Step 6: Commit** `"add Google sign-in with team allow-list, app shell, and user admin"`

---

### Task 3: Clients and contacts

**Files:**
- Create: `src/features/clients/{service,actions}.ts`, `src/app/(app)/clients/page.tsx`, `src/app/(app)/clients/[id]/page.tsx`, `src/app/(app)/clients/new/page.tsx`
- Test: `tests/unit/clients.test.ts`

**Interfaces:**
- Consumes: `Actor`, `assertAdmin`, `runAction`, helpers.
- Produces:
  - `createClient(db, actor, { name: string; notes?: string })`: name is trimmed, 1–120 chars (`ValidationError`).
  - `updateClient(db, actor, id, patch)` and `deleteClient(db, actor, id)`. `deleteClient` is admin-only. It throws `ConflictError(\`Remove or reassign this client's ${n} project${n===1?'':'s'} first.\`)` when projects exist. Contacts cascade.
  - `addContact(db, actor, clientId, { name; role?; email?; phone? })` (email validated if present), `updateContact`, `deleteContact` (admin).
  - `listClients(db): Promise<{ id; name; projectCount; activeProjectCount }[]>`, sorted by name.
  - `getClientOverview(db, id): Promise<{ client; contacts; projects }>` (`NotFoundError` if missing). Task 9 extends it with `meetings` and `docs`.

- [ ] **Step 1: Write failing tests**: `createClient trims and validates name`, `deleteClient refuses while projects exist` (message names the count, e.g. "…3 projects first."), `deleteClient cascades contacts when no projects`, `member cannot delete a client or contact`, `addContact rejects an invalid email`, `listClients counts active projects`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** the service. **Step 4: Run** → PASS.
- [ ] **Step 5: Build pages.** The `/clients` list (name, # active projects, "New client") and a client detail page (editable name/notes, contacts table with add/edit, and a projects list). Delete buttons render for admins only.
- [ ] **Step 6: Run** `pnpm test && pnpm typecheck`. **Commit** `"add clients and contacts"`

---

### Task 4: Projects, project types, key links

**Files:**
- Create: `src/features/projects/{service,actions}.ts`, `src/app/(app)/projects/new/page.tsx`, `src/app/(app)/projects/[id]/layout.tsx` (header + tabs Board / Meetings / Docs / Details), `src/app/(app)/projects/[id]/details/page.tsx`, `src/app/(app)/admin/project-types/page.tsx`
- Test: `tests/unit/projects.test.ts`

**Interfaces:**
- Consumes: client service (Task 3).
- Produces:
  - `type ProjectInput = { name: string; clientId: string; leadId?: string | null; typeId?: string | null; startDate?: string | null; deadline?: string | null; status?: ProjectStatus }`. Dates are `YYYY-MM-DD`. Status defaults to `active`.
  - `createProject(db, actor, input: ProjectInput)`. It throws `ValidationError` for a missing/unknown client, or when `deadline < startDate` ("Deadline can't be before the start date.").
  - `updateProject(db, actor, id, patch: Partial<ProjectInput>)` and `deleteProject(db, actor, id)` (admin; tasks and links cascade; meetings/docs unlink via set null).
  - `setProjectLinks(db, actor, projectId, links: { label: string; url: string }[])` replaces all links. Only `http:`/`https:` URLs are allowed, and the label is required.
  - `getProject(db, id)` returns project + client + type + lead + links.
  - `listProjectTypes(db)`, `createProjectType(db, actor, name)` (admin; unique), `deleteProjectType(db, actor, id)` (admin; `ConflictError` if used by a project).
  - The project tabs route is `/projects/[id]/board` (the default redirect target from `/projects/[id]`).

- [ ] **Step 1: Write failing tests**: `createProject defaults status to active`, `createProject requires an existing client`, `deadline before start date is rejected`, `setProjectLinks rejects javascript: URLs and replaces the set`, `member cannot delete a project or project type`, `deleteProjectType refuses when in use`, `deleteProject removes its tasks and unlinks its meetings`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Build** the New Project form (client select, lead select from active users, type, dates, status) and the Details tab (edit fields, links editor where links open in a new tab with `rel="noopener noreferrer"`). Add the admin Project Types page.
- [ ] **Step 6: Run** checks. **Commit** `"add projects, project types, and key links"`

---

### Task 5: Home — All Projects card grid

**Files:**
- Create: `src/features/projects/progress.ts`, `src/app/(app)/page.tsx`, `src/app/(app)/_components/project-card.tsx`, `src/app/(app)/_components/project-filters.tsx`
- Test: `tests/unit/progress.test.ts`

**Interfaces:**
- Consumes: projects and tasks tables, `getProject` naming.
- Produces:
  - `computeProgress(done: number, total: number): number` returns an integer 0–100, rounded, and **0 when total is 0**.
  - `type ProjectCard = { id; name; clientName; typeName: string | null; leadName: string | null; deadline: string | null; status: ProjectStatus; progress: number; isOverdue: boolean }`. `isOverdue` = deadline < today and status not `completed`/`archived`.
  - `listProjectCards(db, filters: { clientId?; typeId?; status?: ProjectStatus; leadId? }): Promise<ProjectCard[]>`. With no `status` filter, archived projects are excluded. `status: 'archived'` shows only archived ones. Sort by deadline ascending (nulls last), then name. Use one aggregate query (no N+1).

- [ ] **Step 1: Write failing tests**: `computeProgress returns 0 when there are no tasks`, `computeProgress rounds (1 of 3 → 33)`, `listProjectCards hides archived unless filtered`, `listProjectCards filters by client, type, lead`, `progress counts only tasks in done`, `isOverdue ignores completed projects`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Build the home page.** It has a responsive card grid (1 column on mobile, 2 on md, 3 on lg). Each card shows name, client, type badge, lead, deadline (red if overdue), status badge, and a progress bar with %. Filters live in the URL query string (`?client=&type=&status=&lead=`), so views are shareable. There's an empty state with a "New project" button. Clicking a card opens `/projects/[id]/board`.
- [ ] **Step 6: Run** checks. **Commit** `"add all-projects card grid home with progress"`

---

### Task 6: Kanban board and tasks

**Files:**
- Create: `src/features/tasks/{service,actions}.ts`, `src/app/(app)/projects/[id]/board/page.tsx`, `src/app/(app)/projects/[id]/board/_components/{board,task-card,task-dialog}.tsx`
- Test: `tests/unit/tasks.test.ts`

**Interfaces:**
- Consumes: `TASK_STATUSES`, project service.
- Produces:
  - `type TaskInput = { title: string; description?: string; assigneeId?: string | null; dueDate?: string | null; priority?: Priority; status?: TaskStatus }`. Defaults: `priority 'medium'`, `status 'todo'`. Title is 1–200 chars.
  - `createTask(db, actor, projectId, input: TaskInput)` appends to the bottom of its column (position = max + 1).
  - `updateTask(db, actor, id, patch)` and `deleteTask(db, actor, id)` (admin).
  - `moveTask(db, actor, taskId, toStatus: TaskStatus, toIndex: number): Promise<void>`. In one transaction it removes the task from its column, inserts it at `toIndex` (clamped to 0..length), and rewrites positions of both affected columns to 0..n-1.
  - `listBoard(db, projectId): Promise<Record<TaskStatus, TaskCardData[]>>` returns all 5 keys, each ordered by position. `TaskCardData = { id; title; priority; dueDate; assignee: { id; name } | null; isOverdue }`.

- [ ] **Step 1: Write failing tests**: `createTask defaults to todo/medium and appends`, `moveTask reorders within a column`, `moveTask moves across columns into an empty column`, `moveTask clamps an out-of-range index`, `positions stay contiguous after several moves`, `member cannot delete a task`, `listBoard returns all five columns even when empty`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Build the board.** There are 5 fixed columns using the spec labels. dnd-kit handles drag within and between columns: update optimistically, call `moveTask`, and roll back with a toast on error. On mobile the columns scroll horizontally inside the board area only. "Add task" sits per column. Clicking a card opens a dialog to edit all core fields. Each card shows a priority color, due date (red if overdue and not done), and assignee initials.
- [ ] **Step 6: Run** checks. **Commit** `"add kanban board with drag-and-drop tasks"`

---

### Task 7: Meetings, attendees, action items → tasks

**Files:**
- Create: `src/components/rich-text-editor.tsx`, `src/components/rich-text-view.tsx`, `src/features/meetings/{service,actions}.ts`, `src/app/(app)/meetings/page.tsx`, `src/app/(app)/meetings/new/page.tsx`, `src/app/(app)/meetings/[id]/page.tsx`, `src/app/(app)/projects/[id]/meetings/page.tsx`
- Test: `tests/unit/meetings.test.ts`

**Interfaces:**
- Consumes: `createTask` (Task 6), contacts (Task 3).
- Produces:
  - `RichTextEditor({ value: JSONContent | null; onChange(v: JSONContent): void; placeholder?: string })` is Tiptap StarterKit plus Link, with headings, lists, bold/italic and links. `RichTextView({ value })` renders it read-only. Docs reuse both.
  - `type MeetingInput = { title: string; startsAt: string /* ISO */; projectId?: string | null; clientId?: string | null; agenda?: JSONContent | null; notes?: JSONContent | null; attendeeUserIds: string[]; attendeeContactIds: string[] }`.
  - `createMeeting(db, actor, input)` / `updateMeeting(db, actor, id, input)` replace the attendee set. If a `projectId` is given and `clientId` is empty, `clientId` is set from the project. If both are given and disagree → `ValidationError('That project belongs to a different client.')`. Contact attendees must belong to the meeting's client (`ValidationError`). `deleteMeeting` is admin-only. Action items cascade, and tasks already created stay.
  - `addActionItem(db, actor, meetingId, { text; assigneeId?; dueDate? })`, `updateActionItem`, `deleteActionItem` (admin).
  - `convertActionItemToTask(db, actor, actionItemId): Promise<{ taskId: string; created: boolean }>`. It is **idempotent**: if `taskId` is already set, it returns that task with `created: false`. If the meeting has no project → `ValidationError('Link this meeting to a project first.')`. It creates a task in `todo` with title = text, the assignee and due date copied, and description `From meeting: <title> (<YYYY-MM-DD>)`. Then it stores `taskId`, all in one transaction.
  - `getTaskSourceMeeting(db, taskId): Promise<{ id: string; title: string } | null>` looks up the meeting via `actionItems.taskId`. The task dialog (Task 6) shows a "From meeting: <title>" link when it returns a meeting. This is the spec's "keeps a link back to the meeting".
  - `listMeetings(db, { projectId?; clientId? })` returns newest first. `getMeeting(db, id)` returns meeting + attendees (users and contacts) + action items with linked task status.

- [ ] **Step 1: Write failing tests**: `createMeeting infers client from project`, `mismatched project and client is rejected`, `contact attendee from another client is rejected`, `convertActionItemToTask creates a todo task on the project board`, `convertActionItemToTask is idempotent`, `convertActionItemToTask requires the meeting to have a project`, `getTaskSourceMeeting returns the meeting for a converted task and null otherwise`, `member cannot delete a meeting or action item`, `deleting a meeting keeps converted tasks`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** the service and editor components. **Step 4: Run** → PASS.
- [ ] **Step 5: Build pages.**
  - The meetings list (filter by project/client).
  - The new/edit form: title, date/time, project, client, attendee multi-select grouped "Team" / "Client contacts", agenda and notes editors.
  - The meeting page: notes view and an action-items list. Each item has a "Create task" button. When converted, it becomes a "View task (In progress)" link to the board. The button is disabled with a tooltip when the meeting has no project.
  - The project Meetings tab.
  - The board's task dialog shows the "From meeting" link.
- [ ] **Step 6: Run** checks. **Commit** `"add meetings with attendees and action items that become tasks"`

---

### Task 8: Docs

**Files:**
- Create: `src/features/docs/{service,actions}.ts`, `src/app/(app)/docs/page.tsx`, `src/app/(app)/docs/new/page.tsx`, `src/app/(app)/docs/[id]/page.tsx`, `src/app/(app)/projects/[id]/docs/page.tsx`
- Test: `tests/unit/docs.test.ts`

**Interfaces:**
- Consumes: `RichTextEditor`/`RichTextView` (Task 7).
- Produces:
  - `createDoc(db, actor, { title; projectId?; clientId?; content?: JSONContent | null })`. If both owners are given → `ValidationError('A doc belongs to a project, a client, or neither — not both.')`. `createdBy = actor.id`.
  - `updateDoc(db, actor, id, patch)` bumps `updatedAt`. `deleteDoc` is admin-only.
  - `listDocs(db, { projectId?; clientId?; companyOnly?: boolean; q?: string }): Promise<{ id; title; owner: { kind: 'project'|'client'|'company'; id?; name? }; updatedAt; createdByName }[]>`, newest first. `q` is a case-insensitive **title** match. `%` and `_` in `q` are escaped (treated literally).

- [ ] **Step 1: Write failing tests**: `doc with both project and client is rejected`, `listDocs filters by owner and companyOnly`, `listDocs title search is case-insensitive`, `search treats % and _ literally`, `member cannot delete a doc`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Build pages.** The `/docs` list has a search box, an owner filter (All / Company / per client / per project) and "New doc". The doc page has an editable title and a Tiptap editor that autosaves (debounced 1s, "Saved" indicator) plus an owner picker. Add the project Docs tab.
- [ ] **Step 6: Run** checks. **Commit** `"add rich-text docs"`

---

### Task 9: Client overview, E2E smoke, deploy

**Files:**
- Modify: `src/features/clients/service.ts` (`getClientOverview` adds `meetings`, `docs`), `src/app/(app)/clients/[id]/page.tsx`
- Create: `tests/e2e/smoke.spec.ts`, `tests/e2e/global-setup.ts`, `README.md`
- Test: `tests/unit/clients.test.ts` (extend), `tests/e2e/smoke.spec.ts`

**Interfaces:**
- Consumes: everything above.
- Produces: `getClientOverview(db, id): Promise<{ client; contacts; projects; meetings; docs }>` (meetings newest first, docs owned by the client).

- [ ] **Step 1: Write the failing unit test** `getClientOverview includes the client's meetings and docs`. **Run** → FAIL. **Implement**, then **run** → PASS. Then add Meetings and Docs sections to the client page.
- [ ] **Step 2: Write the E2E smoke test.** It runs with `DATABASE_URL=pglite:./.e2e-db`, `E2E_AUTH_BYPASS=1`, and a global setup that migrates and seeds an admin `e2e@example.com`. The journey: set the `e2e_email` cookie → create client "Acme" → create project "Acme Website" (type Website) → add task "Wireframes" → drag it to Done → home card shows **100%** → create a meeting on the project with action item "Send sitemap" → Create task → the board's To do column contains "Send sitemap" → create doc "Brief" on Acme → it appears on the client page. Add a second test: an uninvited cookie email lands on `/login` with the not-invited message.
- [ ] **Step 3: Run** `pnpm e2e --trace off` → PASS (Chromium is preinstalled; don't run `playwright install`).
- [ ] **Step 4: Write `README.md` deploy steps.** These are done by the owner with their own accounts:
  1. Create a Supabase project and copy the Postgres connection string (pooled) plus the URL and anon key.
  2. In Google Cloud, create an OAuth client (Web). Add the Supabase callback URL as an authorized redirect. Enable the Google provider in Supabase Auth with the client ID and secret.
  3. In Supabase Auth URL settings, add `http://localhost:3000` and the Vercel domain.
  4. Run `pnpm db:migrate` and `SEED_ADMIN_EMAIL=<you> SEED_ADMIN_NAME=<you> pnpm db:seed`.
  5. Import the repo into Vercel and set env `DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY` (never `E2E_AUTH_BYPASS`).
  6. Sign in, then invite the other 4 teammates from Admin → Users.
- [ ] **Step 5: Run the full check** `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e --trace off` → all PASS.
- [ ] **Step 6: Commit** `"add client overview, e2e smoke test, and deploy guide"`

---

## Spec coverage

| SPEC section | Task |
|---|---|
| §1 platform, Google login, roles, devices, no notifications, start fresh | 1, 2, 9 (all pages responsive per Global Constraints) |
| §2.1 Home card grid, progress, filters, archived hidden | 5 |
| §2.2 Clients, contacts, client page lists projects/meetings/docs | 3, 9 |
| §2.3 Projects fields, types (admin-editable), links, tabs | 4 |
| §2.4 Fixed Kanban, core task fields, drag and drop | 6 |
| §2.5 Meetings, attendees (team + contacts), action items → tasks | 7 |
| §2.6 Docs owned by project/client/none, title search | 8 |
| §3 Data model | 1 |
| §4 Out of scope | Global Constraints |
