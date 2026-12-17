# Agency Project Tracker — v1 Spec

Internal web app for a 5-person digital/creative agency to track clients, projects, tasks, meetings and docs.

## 1. Platform & access
| Decision | Choice |
|---|---|
| Build | Custom web app |
| Hosting | Managed cloud (e.g. Vercel + Supabase/Neon Postgres) |
| Login | Google sign-in only (Admin invites/approves team emails) |
| Roles | **Admin** (manage users, delete records) and **Member**. Everyone sees everything |
| Users | Internal staff only (~5). No client logins |
| Language | English UI |
| Devices | Desktop-first, usable in a mobile browser |
| Notifications | None in v1 |
| Data on launch | Start fresh (manual entry). No Notion import |

## 2. Modules

### 2.1 Home: All Projects (card grid)
- One card per non-archived project: name, client, type, lead, deadline, status, **progress bar**.
- Progress % = tasks in *Done* ÷ total tasks.
- Filters: client, type, status, lead. Archived projects are hidden unless the filter is set to show them.

### 2.2 Clients
- Client company: name, notes.
- Contact persons: name, role, email, phone.
- Client page lists that client's projects, meetings and docs.

### 2.3 Projects
- Fields: name, client (required), project lead (user), start date, deadline,
  status (`Active | On hold | Completed | Archived`), type (`Website | Branding | App | Campaign | …`, admin-editable list),
  key links (label + URL, many).
- Project page tabs: **Board**, **Meetings**, **Docs**, **Details**.

### 2.4 Tasks (Kanban)
- Fixed columns for all projects: `Backlog → To do → In progress → Review → Done`.
- Fields: title, description, assignee, due date, priority (`Low | Medium | High | Urgent`), status/column.
- Drag and drop between columns, with ordering inside a column.
- Not in v1: comments, subtasks, attachments, labels.

### 2.5 Meetings
- Fields: title, date/time, attendees (internal users **and/or** client contacts), agenda, notes (rich text).
- Linked to a project and/or a client.
- **Action items**: each has text, assignee and due date. "Create task" turns it into a task on the linked project's board (in *To do*) and keeps a link back to the meeting.

### 2.6 Docs
- Notion-style rich-text pages (briefs, specs, SOPs).
- A doc belongs to a project, a client, or nothing (company-wide).
- Docs list with search by title.

## 3. Data model (sketch)
```
User(id, name, email, avatar, role[admin|member], active)
Client(id, name, notes)
Contact(id, client_id, name, role, email, phone)
ProjectType(id, name)
Project(id, client_id, name, lead_id→User, type_id, start_date, deadline, status)
ProjectLink(id, project_id, label, url)
Task(id, project_id, title, description, assignee_id→User, due_date, priority, status, position)
Meeting(id, title, starts_at, project_id?, client_id?, agenda, notes)
MeetingAttendee(meeting_id, user_id? | contact_id?)
ActionItem(id, meeting_id, text, assignee_id, due_date, task_id?)
Doc(id, title, content(json), project_id?, client_id?, created_by, updated_at)
```

## 4. Out of scope for v1
Time tracking · quotes and invoices · sales pipeline / leads · client portal · calendar sync · recordings / transcripts ·
file uploads · comments, subtasks, labels · Gantt / timeline · custom Kanban columns · notifications · Notion import/sync · bilingual UI.
