# Decisions and known limitations

Choices made while building v1 that the spec didn't settle, plus known issues left for later.
Update this file when a decision changes.

## Decisions (v1)

| Decision | Why | If it's wrong |
|---|---|---|
| Meetings may have **no project and no client** | Internal meetings (stand-ups, planning) need a home too | Make one of the two required in `createMeeting`/`updateMeeting` (`src/features/meetings/service.ts`) and the form |
| **Members can edit** project links and meeting attendees; only **deleting** is admin-only | The spec limits deletes of records, and these are edits | Add `assertAdmin` to `setProjectLinks` and the attendee update |
| **No Google profile photos**; names show as text | Fewer moving parts, and no external image hosts to allow | Add `avatar_url` on sign-in and an image host in `next.config.ts` |
| **Google is the only sign-in**, and the Email provider is off in Supabase | Accounts come from an admin's invite list, and email sign-up would let strangers create accounts | Not reversible without adding a sign-up policy |
| **No notifications** in v1 | Agreed in the spec | A later version |
| **"Today"** (for overdue flags) uses the server clock, which is **UTC** on Netlify (and Vercel) | Simple. Fine for a single-timezone team. | For a UTC+8 team, tasks turn "overdue" 8 hours late. Fix by passing the team's timezone to `todayISO()` (`src/lib/labels.ts`). |

## Known limitations (deferred)

Found in the final code review. None blocks a 5-person team, but each is worth fixing eventually.

1. **Two people moving cards on the same board at the same moment** can leave two cards with the same position, so
   order looks off until the next move. *Fix:* lock the project row (`SELECT … FOR UPDATE`) at the start of `moveTask`
   and `appendTask`.
2. **Sign-out accepts a GET request**, so another website could sign a user out (an annoyance, not a data risk).
   *Fix:* make `/auth/signout` POST-only.
3. **A doc's read-only view doesn't refresh** after someone else saves until the page is reopened. *Fix:* key the
   viewer on the doc's `updatedAt`.
4. **Deleting a client or project type** counts what still uses it outside a transaction, so a project added in that
   instant gets a generic error instead of the friendly one. **Saving project links with a stale ID** gives the
   generic "no longer exists" message. *Fix:* wrap the count and delete in one transaction.

## History

- **2026-12-18:** Hosting chosen: **Netlify Free + Supabase Free**. Verified by running the browser test suite
  against a Netlify production build. See [deployment.md](deployment.md).
- **2026-12-17:** v1 spec agreed ([spec.md](spec.md)) and built from the [plan](plans/2026-12-17-v1-build-plan.md).
  Reviewed, with four issues fixed before the PR: pages check the user themselves, only verified Google emails are
  trusted, the test bypass is locked to embedded databases, and database errors show friendly messages.
