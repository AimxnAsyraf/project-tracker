# Deployment

How to put Project Tracker online for free with **Netlify** (hosting) and **Supabase** (database and Google sign-in).
You do this once. It takes about 30–45 minutes, and every step uses your own accounts.

> Steps, prices and limits were checked against the providers' docs on **18 Dec 2026**. Dashboards move things around,
> so if a menu name differs, follow the linked guide. All links are listed under [Sources](#sources).
>
> **Tested on Netlify:** the app was built with Netlify's Next.js runtime (v5.16.12) and served with the Netlify CLI. The
> full browser test suite passed: sign-in rejection, clients, projects, drag-and-drop board, meetings to tasks, and docs.
> `proxy.ts` (the sign-in check) runs as Netlify's "Next.js Middleware Handler" edge function. No code changes were needed.

## Overview

```
Browser ──► Netlify (Next.js app, US East – Ohio) ──► Supabase Postgres (US East – Ohio, via the pooler)
   │                           ▲
   └──► Google ──► Supabase Auth ──► /auth/callback
```

**Cost:** €0/$0. Both free plans allow this use: Netlify's Free plan "has no restriction on commercial use"
([Netlify subscription agreement](https://www.netlify.com/legal/self-serve-subscription-agreement/)). The limits that
matter are in [Staying inside the free plans](#staying-inside-the-free-plans). Read that section before you invite the team.

You will collect three values along the way:

| Variable | Where it comes from |
|---|---|
| `DATABASE_URL` | Supabase → **Connect** → *Transaction pooler* connection string |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → *Project Settings → API* → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → *Project Settings → API Keys* → **publishable** key (`sb_publishable_…`), or the legacy **anon** key |

## 1. Create the Supabase project

1. At <https://supabase.com/dashboard>, create a new project on the **Free** plan.
   - **Region: East US (Ohio), `us-east-2`.** Netlify runs the app's server code in **US East (Ohio)** by default
     ([Netlify: Functions configuration](https://docs.netlify.com/build/functions/configuration/)), and changing that
     region may need a paid Netlify plan. Every page makes several database queries, so keeping the database in the
     same region as the server makes pages much faster than putting it near your team. Your team still talks to Netlify
     only once per page.
     ([Supabase: Available regions](https://supabase.com/docs/guides/platform/regions))
   - Save the database password somewhere safe.
2. Click **Connect** at the top of the project and copy the **Transaction pooler** string (port **6543**).
   Replace `[YOUR-PASSWORD]` with the database password. This is your `DATABASE_URL`.
   - Use the **pooler**, not the *Direct connection*: the pooler works over IPv4 on every plan, while direct connections
     use IPv6 unless you buy the IPv4 add-on.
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
   - **Authorized JavaScript origins:** your Netlify address (step 5 gives it; you can come back and add it) and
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
3. **URL Configuration** (fill in after step 5, once you know the Netlify address):
   - **Site URL:** `https://<your-site>.netlify.app` (or your own domain).
   - **Redirect URLs:** add
     - `https://<your-site>.netlify.app/auth/callback`
     - `http://localhost:3000/**` (local development)
     - optionally `https://deploy-preview-*--<your-site>.netlify.app/**` so Netlify Deploy Previews can sign in.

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

## 5. Deploy on Netlify

1. Sign up at <https://app.netlify.com> on the **Free** plan, choose **Add new project → Import an existing
   project**, connect GitHub, and pick this repository.
   ([Netlify: Deploy from your repository](https://docs.netlify.com/start/quickstarts/deploy-from-repository/))
2. **Build settings:** leave what Netlify fills in. It detects Next.js and pnpm, and uses build command `pnpm build`
   (or `next build`) with publish directory `.next`. Keep the production branch as `main`. The repo needs no
   `netlify.toml`, and you shouldn't add the Next.js plugin by hand: Netlify installs and updates it automatically.
   ([Netlify: Frameworks overview](https://docs.netlify.com/build/frameworks/overview/))
3. **Environment variables:** before the first deploy, choose **Add environment variables** (or later, *Project
   configuration → Environment variables*) and add:

   | Key | Value |
   |---|---|
   | `DATABASE_URL` | Transaction pooler string |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable (or anon) key |

   On the Free plan every variable is available to builds, server functions and edge functions, which is what this app
   needs. **Never set `E2E_AUTH_BYPASS`.** If it is set, every page fails with an error telling you to remove it.
   Variable changes apply only to **new** deploys, so redeploy after editing them.
   ([Netlify: Environment variables overview](https://docs.netlify.com/build/environment-variables/overview/))
4. **Deploy.** When it finishes, Netlify shows your address, `https://<random-name>.netlify.app`. Rename it under
   *Project configuration → Project details* if you like, then finish **step 2.4** (JavaScript origin) and
   **step 3.3** (Site URL and redirect URLs) with that address.
5. Optional: add your own domain under *Domain management*. If you do, update the Supabase Site URL and redirect URLs and
   the Google JavaScript origin to match.

## 6. Check it works and invite the team

1. Open your Netlify address and choose **Sign in with Google** with the admin account from step 4.
2. Go to **Team** and add each teammate's Google email, with role **Member** or **Admin**.
3. Ask a teammate to sign in. Someone not on the list sees *"Your account isn't invited. Ask an admin."*

## Staying inside the free plans

### Netlify Free: 300 credits a month

| What uses credits | Cost |
|---|---|
| Each **production deploy** (every push or merge to `main`) | **15 credits** |
| Server compute | 3 credits per GB-hour (10 per GB-hour for other functions) |
| Data sent to browsers | 20 credits per GB |
| Requests | 2 credits per 10,000 |
| Deploy Previews, branch deploys, failed deploys, rollbacks | Free |

([Netlify: How credits work](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/))

When the 300 credits run out, **every project on your Netlify team is paused** (the site stops answering) until the next
month. The Free plan can't buy extra credits, so the only way out is to upgrade.
([Netlify: Monitor usage](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/monitor-usage-for-credit-based-plans/),
[Netlify: Resume paused projects](https://docs.netlify.com/manage/accounts-and-billing/billing/resume-paused-projects/))

**Rough budget for 5 people** (an estimate, not a measurement): everyday use is likely about 60–80 credits a month,
which leaves room for about **14 production deploys**. To stay safe:

- **Batch changes.** Work on a branch and open a pull request: its Deploy Preview is free. Merge to `main` only when a
  batch is ready, since each merge is one 15-credit deploy.
- **Watch usage** under *Team → Usage & billing*. Netlify emails you at 50%, 75%, 90% and 100% of your credits.
- **Need to pause deploys during a busy month?** *Lock* deploys to stop auto-publishing (pushes still build, but nothing
  goes live until you publish one), or *Stop builds* completely.
  ([Netlify: Manage deploys](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/),
  [Netlify: Stop or activate builds](https://docs.netlify.com/build/configure-builds/stop-or-activate-builds/))
- If the team outgrows it, Netlify **Personal** ($9/month, 1,000 credits) removes the worry.
  ([Netlify: Credit-based plans](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/))

### Supabase Free

- **500 MB** database per project, which is years of data for a 5-person team.
  ([Supabase: Billing](https://supabase.com/docs/guides/platform/billing-on-supabase))
- Projects are **paused after a week without activity**. Daily team use keeps it awake. After a long holiday, open the
  Supabase dashboard and press **Restore**.
  ([Supabase: Project pausing](https://supabase.com/docs/guides/platform/free-project-pausing))
- **No automatic backups** on Free; see [Backups](#backups).

## Updating after a change

- **Code only:** merge to `main`. Netlify builds and publishes automatically (15 credits).
- **Schema change (a new file in `drizzle/`):** apply the migration **before** the new code goes live, so the app never
  runs against missing columns:

  ```bash
  DATABASE_URL="<transaction pooler string>" pnpm db:migrate
  ```

  Then merge. Migrations that only add things are safe to run while the old version is still serving.
- **Undo a bad release:** in Netlify's *Deploys* list, open the previous good deploy and choose **Publish deploy**.
  Rollbacks use no credits. (Rolling back the code doesn't roll back a migration.)

## Backups

The Supabase **Free** plan has no automatic backups. **Pro** includes daily backups kept for 7 days.
([Supabase: Database backups](https://supabase.com/docs/guides/platform/backups))

Export a copy now and then, and always before a risky migration:

```bash
pg_dump "<session pooler string, port 5432>" --no-owner --format=custom --file=tracker-$(date +%F).dump
```

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Netlify build fails installing packages or with "Cannot find module" | Add the environment variable `PNPM_FLAGS` = `--shamefully-hoist` and redeploy. Netlify documents this for some pnpm projects. ([Netlify: Manage build dependencies](https://docs.netlify.com/build/configure-builds/manage-dependencies/)) |
| After Google you land back on `/login` with "Sign-in didn't complete" | The callback URL isn't allowed. Check the Supabase **Redirect URLs** (step 3) include `https://<your-site>.netlify.app/auth/callback`. |
| Google shows `redirect_uri_mismatch` | The Google client's **Authorized redirect URI** must be exactly `https://<project-ref>.supabase.co/auth/v1/callback`. |
| "Your account isn't invited" | Expected for anyone not on **Team**. Add their exact Google email there. |
| "Your account has been deactivated" | An admin deactivated them on **Team**. Reactivate them there. |
| A personal Gmail user is blocked by Google | The Google app is *Internal* (Workspace only) or still in *Testing*. See step 2.3. |
| The whole site stops responding near the end of the month | Netlify credits ran out and the team is paused. Check *Usage & billing*. Wait for the new month or upgrade. |
| Pages are slow | The Supabase region is far from Netlify's server region (US East, Ohio). See step 1. |
| Pages fail with a database connection error | `DATABASE_URL` is the *Direct connection* (IPv6). Use the **Transaction pooler** string. |
| Every page fails after Supabase was idle for a week | The Supabase project was paused. Restore it in the Supabase dashboard. |
| `pnpm db:migrate` fails or hangs through the pooler | Retry with the **Session pooler** string (port 5432) from **Connect**. It behaves like a normal connection. |
| `prepared statement … already exists` | Something connects without `prepare: false`. Use `createDb` from `src/db/index.ts`. |
| Every page errors with "E2E_AUTH_BYPASS is only allowed…" | Remove `E2E_AUTH_BYPASS` from Netlify's environment variables and redeploy. |
| Changed an environment variable but nothing changed | Redeploy. Variables apply only to new deploys. |

## Other hosts

The app is a standard Next.js 16 app, so it also runs elsewhere with the same Supabase steps:

- **Vercel:** works without changes, but the free *Hobby* plan is for personal, non-commercial use only, so an agency
  needs **Pro** ($20/month). ([Vercel Terms](https://vercel.com/legal/terms), [Vercel pricing](https://vercel.com/pricing))
- **Railway:** runs the app as a normal Node server (`pnpm build`, then `pnpm start`), has a Singapore region, and its
  Hobby plan is $5/month. ([Railway pricing](https://railway.com/pricing), [Railway regions](https://docs.railway.com/deployments/regions))

Whichever host you use, put the Supabase project in the same region as the host's servers.

## Sources

Checked 18 Dec 2026:

- Netlify, *Self-serve subscription agreement* (free plan, commercial use): <https://www.netlify.com/legal/self-serve-subscription-agreement/>
- Netlify, *How credits work*: <https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/>
- Netlify, *Credit-based pricing plans*: <https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/>
- Netlify, *Monitor usage*: <https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/monitor-usage-for-credit-based-plans/>
- Netlify, *Resume paused projects*: <https://docs.netlify.com/manage/accounts-and-billing/billing/resume-paused-projects/>
- Netlify, *Functions configuration* (default region): <https://docs.netlify.com/build/functions/configuration/>
- Netlify, *Environment variables overview*: <https://docs.netlify.com/build/environment-variables/overview/>
- Netlify, *Deploy from your repository*: <https://docs.netlify.com/start/quickstarts/deploy-from-repository/>
- Netlify, *Frameworks overview*: <https://docs.netlify.com/build/frameworks/overview/>
- Netlify, *Manage build dependencies* (pnpm): <https://docs.netlify.com/build/configure-builds/manage-dependencies/>
- Netlify, *Manage deploys* and *Stop or activate builds*: <https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/>, <https://docs.netlify.com/build/configure-builds/stop-or-activate-builds/>
- Supabase, *Available regions*: <https://supabase.com/docs/guides/platform/regions>
- Supabase, *Connect to your database*: <https://supabase.com/docs/guides/database/connecting-to-postgres>
- Supabase, *API keys*: <https://supabase.com/docs/guides/getting-started/api-keys>
- Supabase, *Login with Google*: <https://supabase.com/docs/guides/auth/social-login/auth-google>
- Supabase, *Redirect URLs*: <https://supabase.com/docs/guides/auth/redirect-urls>
- Supabase, *Billing*, *Project pausing* and *Database backups*: <https://supabase.com/docs/guides/platform/billing-on-supabase>, <https://supabase.com/docs/guides/platform/free-project-pausing>, <https://supabase.com/docs/guides/platform/backups>
- Google, *Manage app audience*: <https://support.google.com/cloud/answer/15549945>
- Google, *Configure the OAuth consent screen*: <https://developers.google.com/workspace/guides/configure-oauth-consent>
- Vercel, *Terms* and *Pricing*: <https://vercel.com/legal/terms>, <https://vercel.com/pricing>
- Railway, *Pricing* and *Regions*: <https://railway.com/pricing>, <https://docs.railway.com/deployments/regions>
