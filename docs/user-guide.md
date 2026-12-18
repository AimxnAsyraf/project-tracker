# User guide

How the team uses Project Tracker day to day. Share this page with new teammates.

## Signing in

Open the app and choose **Sign in with Google**, using the Google account your admin added.

- *"Your account isn't invited. Ask an admin."* The admin hasn't added that exact email yet, or you picked a different
  Google account.
- *"Your account has been deactivated."* Ask an admin to reactivate you.

Sign out with the icon at the bottom of the sidebar. On a phone, open the menu (☰, top left) first.

## Who can do what

| | Member | Admin |
|---|---|---|
| See everything | ✓ | ✓ |
| Create and edit clients, projects, tasks, meetings and docs | ✓ | ✓ |
| Delete anything | | ✓ |
| Manage the team and project types | | ✓ |

## Projects (home page)

The home page shows every project as a card with its client, status, type, lead, deadline, task count and a
**progress bar** (Done tasks out of all tasks).

- Filter by **client, type, status or lead**. Archived projects are hidden unless you filter by *Archived*.
- **New project:** name, client, lead, type, start date, deadline and status. Add useful links (Figma, Drive,
  staging site…) on the project's **Details** tab.
- Statuses: *Active*, *On hold*, *Completed*, *Archived*.

Each project has four tabs: **Board**, **Meetings**, **Docs**, **Details**.

## Board (tasks)

Columns are fixed: **Backlog → To do → In progress → Review → Done**.

- **Add a task** in any column by typing its title. Then click the card to fill in the description, assignee, due date
  and priority (*Low, Medium, High, Urgent*), or to move it with the status field.
- **Drag** a card to reorder it or move it to another column.
- An overdue task shows its due date in red. A project past its deadline shows *Overdue* on its home-page card.
- Tasks created from a meeting show a link back to that meeting.

## Clients

Each client has notes and a list of **contacts** (name, role, email, phone).
A client's page also lists its projects, meetings and docs.

A client that still has projects can't be deleted. Move or delete those projects first.

## Meetings

**New meeting:** title, date and time, and optionally a **project** and/or **client** (leave both empty for internal
meetings). Pick attendees from the team and from the client's contacts, then write the notes.

**Action items:** add them on the meeting page, optionally with an assignee. Choose **Create task** on one and it
becomes a task in *To do* on the meeting's project board, linked back to the meeting. The meeting must be linked to a
project first. Each action item becomes at most one task, and deleting the action item later keeps the task.

## Docs

Rich-text pages for briefs, processes, notes and so on.

- When you create a doc, choose who owns it: a **project**, a **client**, or **company-wide** (no owner).
- Docs **save as you type**. If saving fails (for example you went offline), you'll see a message. Keep the tab open
  and try again.
- Search docs by **title** on the Docs page.

## For admins

**Team** (sidebar):

- **Invite** someone with their name and Google email, and choose *Member* or *Admin*. They can sign in right away.
- **Change role**, or **Deactivate** someone who leaves (**Reactivate** undoes it). Deactivated people can't sign in, but their name stays on past
  tasks and meetings.

**Project types** (sidebar): add or remove types (defaults: Website, Branding, App, Campaign). A type in use can't be
removed.

**Deleting:** only admins see the delete buttons. Deleting a project also deletes its tasks and links. Its meetings and
docs are kept but lose the project link.
