# ChimChimSkid

A responsive Roblox creator library built with Next.js App Router, TypeScript and Supabase Auth + Postgres. Lua source is stored and displayed as plain text; ChimChimSkid never executes it.

## Features

- Email/password sign-up and sign-in, persistent Supabase sessions, email confirmation callback and sign-out.
- Public creator profiles with editable username and bio.
- Shared public/private scripts, searchable browse library, author ownership and cross-device persistence.
- Favorites, comments, reports, view/copy counters backed by Supabase.
- Row Level Security (RLS), database constraints, column-level grants and an atomic counter RPC.
- Local demo mode remains available when Supabase credentials are absent. Demo data is browser-local and is never presented as remotely saved.

## Requirements

- Node.js 20.9+
- npm
- A Supabase project for real multi-user mode

## Run locally

Double-click `start.bat`, or run:

```bash
npm install
npm run dev
```

Open http://localhost:3000. Keep the terminal open; stop the server with Ctrl+C.

## Connect Supabase (required for real accounts)

1. Create a project at https://supabase.com/dashboard.
2. Open **SQL Editor** in your Supabase project.
3. Run `supabase/migrations/001_initial_schema.sql` first.
4. Run `supabase/migrations/002_auth_and_community.sql` second. The second migration adds script tags, signup profile creation/backfill, public-safe profile reads, timestamp/counter functions, grants and tightened write permissions.
5. Open **Project Settings → API** (or **Data API / API Keys**, depending on dashboard version). Copy the Project URL and the public anon/publishable key.
6. Copy `.env.example` to `.env.local` in the project root, then set:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY
```

7. Restart `npm run dev`. The sidebar should now say **Supabase · shared community database**.
8. In **Authentication → URL Configuration**, set Site URL to `http://localhost:3000` and add `http://localhost:3000/auth/callback` to Redirect URLs. For production, add your Vercel domain and `https://YOUR_DOMAIN/auth/callback`.
9. In **Authentication → Providers → Email**, enable email/password. Decide whether to require email confirmation. If confirmation is enabled, new users receive a link that returns to the callback route.

Only use the public anon/publishable key in `.env.local`. Never put a Supabase `service_role` or secret key in a `NEXT_PUBLIC_*` variable, browser code, Git, or chat. RLS is the security boundary; the public key is not a secret.

## Database and access model

| Table | Access |
|---|---|
| profiles | Public username/avatar/bio; user can update only their own profile fields |
| scripts | Anyone can read public scripts; owner can read private scripts and manage their own |
| comments | Read on public scripts; authenticated users can post; authors can delete their own |
| favorites | Authenticated users can read/manage only their own bookmarks |
| reports | Authenticated users can create and read only their own reports |

Signup trigger creates the profile from auth metadata. Email is kept in Supabase Auth and is not copied to public profiles. Script inserts and updates are column-scoped; views and copies use a constrained database function. Never expose the service role key.

## Demo mode

If either Supabase environment variable is missing, the app intentionally falls back to local demo data in browser localStorage. This mode does not create real accounts, share submissions, or sync between browsers/devices. Clearing browser storage removes local changes. Demo counters and sample scripts are illustrative.

## Build and lint

```bash
npm run lint
npm run build
npm start
```

## Vercel deployment

1. Push the project to a Git repository and import it into Vercel using the Next.js preset.
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` under Vercel Project Settings → Environment Variables for Preview and Production.
3. Add the deployed domain and `https://YOUR_DOMAIN/auth/callback` to Supabase Authentication Redirect URLs; set the production Site URL.
4. Redeploy after changing environment variables.

`.env.local` is ignored by Git. Keep `.env.example` committed with empty values.

## Routes

- `/` Home and live community stats
- `/browse` Search, filters, sorting and grid/list
- `/script/[id]` Detail, code viewer, copy, favorites, discussion and report
- `/submit` Authenticated shared publishing (or clearly labelled local demo)
- `/profile` Creator profile and contributions
- `/auth` Sign in / create account
- `/auth/callback` Email confirmation callback

## Security notes

- Source code is limited to 100 KB and stored as text only.
- Thumbnails accept HTTPS URLs only; no user-provided HTML is rendered.
- RLS and column-level grants restrict data access; never disable RLS.
- Reports are stored for moderation review. Add moderation operations, rate limiting, abuse monitoring and a reviewed upload/storage policy before opening public submissions at scale.
- Users should inspect scripts and only run code they trust. ChimChimSkid does not endorse or execute user scripts.
