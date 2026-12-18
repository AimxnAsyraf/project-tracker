# Deployment

How to put Project Tracker online with **Supabase** (database and Google sign-in) and **Vercel** (hosting).
You do this once. It takes about 30 minutes, and every step uses your own accounts.

> Steps and screen names were checked against the providers' docs on **18 Dec 2026**. Dashboards move things around,
> so if a menu name differs, follow the linked guide. All links are listed under [Sources](#sources).

## Overview

```
Browser ──► Vercel (Next.js app) ──► Supabase Postgres (via the IPv4 pooler)
   │                    ▲
   └──► Google ──► Supabase Auth ──► /auth/callback
```

You will collect three values along the way:

| Variable | Where it comes from |
|---|---|
| `DATABASE_URL` | Supabase → **Connect** → *Transaction pooler* connection string |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → *Project Settings → API* → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → *Project Settings → API Keys* → **publishable** key (`sb_publishable_…`), or the legacy **anon** key |

## 1. Create the Supabase project

1. At <https://supabase.com/dashboard>, create a new project. Pick the region closest to your team, and save the
   database password somewhere safe.
2. Click **Connect** at the top of the project and copy the **Transaction pooler** string (port **6543**).
   Replace `[YOUR-PASSWORD]` with the database password. This is your `DATABASE_URL`.
   - Use the **pooler**, not the *Direct connection*. Direct connections use IPv6 (unless you buy the IPv4 add-on),
     and Supabase lists Vercel as IPv4-only.
     ([Supabase: Connect to your database](https://supabase.com/docs/guides/database/connecting-to-postgres))
   - Transaction mode doesn't support prepared statements. The app already turns them off (`prepare: false` in
     `src/db/index.ts`), so no extra setting is needed.
3. Under *Project Settings → API Keys*, copy the **publishable** key, which is safe to expose in the browser. Older projects
   show the legacy **anon** key instead, and either works. **Never** use the *secret* or *service_role* key here: it
   bypasses all database security. ([Supabase: API keys](https://supabase.com/docs/guides/getting-started/api-keys))
4. Copy the **Project URL** (`https://<project-ref>.supabase.co`).

## 2. Create the Google sign-in client

In the [Google Cloud console](https://console.cloud.google.com/):

1. Create a project (or pick one), then open **Google Auth Platform**.
2. **Branding:** set the app name (for example "Project Tracker") and a support email.
3. **Audience:**
   - If the whole team uses your company's **Google Workspace**, choose **Internal**. Only accounts in your
     organisation can sign in, and no Google review is needed.
   - If anyone uses a personal Gmail account, choose **External** and then **Publish app** (status *In production*).
     The app only asks for basic profile and email, so Google's review for sensitive scopes doesn't apply. While it
     stays in *Testing*, only listed test users can sign in.
     ([Google: Manage app audience](https://support.google.com/cloud/answer/15549945),
     [Google: Configure the OAuth consent screen](https://developers.google.com/workspace/guides/configure-oauth-consent))
4. **Clients → Create client**, type **Web application**:
   - **Authorized JavaScript origins:** your production URL (for example `https://tracker.youragency.com`) and
     `http://localhost:3000`.
   - **Authorized redirect URIs:** `https://<project-ref>.supabase.co/auth/v1/callback`. Supabase shows this
     exact URL on its Google provider page.
5. Copy the **Client ID** and **Client secret**.

Either way, Google sign-in only proves who someone is. The app still lets in **only emails an admin has added under Team**.

## 3. Turn on Google in Supabase

In Supabase → **Authentication**:

1. **Sign In / Providers → Google:** turn it on, paste the Client ID and Client secret, and save.
   ([Supabase: Login with Google](https://supabase.com/docs/guides/auth/social-login/auth-google))
2. **Sign In / Providers → Email:** **turn it off.** The app accepts only verified Google accounts, and leaving email
   sign-up on just lets strangers create Supabase accounts.
3. **URL Configuration:**
   - **Site URL:** your production URL, for example `https://tracker.youragency.com`.
   - **Redirect URLs:** add
     - `https://tracker.youragency.com/auth/callback`
     - `http://localhost:3000/**` (local development)
     - optionally `https://*-<your-vercel-team-slug>.vercel.app/**` so Vercel preview deployments can sign in.

   Supabase ignores a redirect that isn't on this list and falls back to the Site URL.
   ([Supabase: Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls))

## 4. Create the tables and the first admin

Run these from your computer, in the project folder, with the pooler string from step 1:

```bash
DATABASE_URL="<transaction pooler string>" pnpm db:migrate
```

```bash
DATABASE_URL="<transaction pooler string>" SEED_ADMIN_EMAIL=you@youragency.com SEED_ADMIN_NAME="Your Name" pnpm db:seed
```

Use the email of the Google account you'll sign in with. The seed also adds the default project types (Website,
Branding, App, Campaign) and is safe to run again.

## 5. Deploy on Vercel

1. At <https://vercel.com/new>, import the GitHub repository. Vercel detects Next.js and pnpm on its own.
2. Before the first deploy, add the environment variables for **Production** (and **Preview**, if you use preview
   deployments):

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | Transaction pooler string |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable (or anon) key |

   **Never set `E2E_AUTH_BYPASS`** in Vercel. If it is set, every page fails with an error telling you to remove it.
3. Deploy. Variable changes only apply to **new** deployments, so redeploy after editing them.
   ([Vercel: Environment variables](https://vercel.com/docs/environment-variables))
4. Optional: add your own domain under *Settings → Domains*. If you do, update the **Site URL**, the **Redirect URLs**
   (step 3) and the Google **JavaScript origin** (step 2) to match.

## 6. Check it works and invite the team

1. Open the production URL and choose **Sign in with Google** with the admin account from step 4.
2. Go to **Team** and add each teammate's Google email, with role **Member** or **Admin**.
3. Ask a teammate to sign in. Someone not on the list sees *"Your account isn't invited. Ask an admin."*

## Updating after a change

- **Code only:** merge to `main`. Vercel deploys automatically.
- **Schema change (a new file in `drizzle/`):** apply the migration **before** the new code goes live, so the app never
  runs against missing columns:

  ```bash
  DATABASE_URL="<transaction pooler string>" pnpm db:migrate
  ```

  Then merge. Migrations that only add things are safe to run while the old version is still serving.

## Backups

The **Free** plan has no automatic backups. **Pro** includes daily backups kept for 7 days, and point-in-time recovery
is a paid add-on. ([Supabase: Database backups](https://supabase.com/docs/guides/platform/backups))

On the Free plan, export a copy now and then, and always before a risky migration:

```bash
pg_dump "<session pooler string, port 5432>" --no-owner --format=custom --file=tracker-$(date +%F).dump
```

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| After Google you land back on `/login` with "Sign-in didn't complete" | The callback URL isn't allowed. Check the Supabase **Redirect URLs** (step 3) include `https://<your-domain>/auth/callback`. |
| Google shows `redirect_uri_mismatch` | The Google client's **Authorized redirect URI** must be exactly `https://<project-ref>.supabase.co/auth/v1/callback`. |
| "Your account isn't invited" | Expected for anyone not on **Team**. Add their exact Google email there. |
| "Your account has been deactivated" | An admin deactivated them on **Team**. Reactivate them there. |
| A personal Gmail user is blocked by Google | The Google app is *Internal* (Workspace only) or still in *Testing*. See step 2.3. |
| Pages fail with a database connection error on Vercel | `DATABASE_URL` is the *Direct connection* (IPv6). Use the **Transaction pooler** string. |
| `pnpm db:migrate` fails or hangs through the pooler | Retry with the **Session pooler** string (port 5432) from **Connect**. It behaves like a normal connection. |
| `prepared statement … already exists` | Something connects without `prepare: false`. Use `createDb` from `src/db/index.ts`. |
| Every page errors with "E2E_AUTH_BYPASS is only allowed…" | Remove `E2E_AUTH_BYPASS` from that environment. |
| Changed a Vercel variable but nothing changed | Redeploy. Variables apply only to new deployments. |

## Sources

Checked 18 Dec 2026:

- Supabase, *Login with Google*: <https://supabase.com/docs/guides/auth/social-login/auth-google>
- Supabase, *Redirect URLs*: <https://supabase.com/docs/guides/auth/redirect-urls>
- Supabase, *Connect to your database* (poolers, IPv4/IPv6, prepared statements): <https://supabase.com/docs/guides/database/connecting-to-postgres>
- Supabase, *API keys* (publishable vs. legacy anon keys): <https://supabase.com/docs/guides/getting-started/api-keys>
- Google, *Manage app audience*: <https://support.google.com/cloud/answer/15549945>
- Google, *Configure the OAuth consent screen*: <https://developers.google.com/workspace/guides/configure-oauth-consent>
- Supabase, *Database backups*: <https://supabase.com/docs/guides/platform/backups>
- Vercel, *Environment variables*: <https://vercel.com/docs/environment-variables>
