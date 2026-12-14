# Creating a Supabase admin account

The deployed site at https://purendar950.github.io/rrb-admin/ now uses the production
Supabase project (config generated at build time). A real account needs the service-role
key. No credential is pasted into chat or committed.

## 1. Prepare the database (one time)

In Supabase SQL Editor for project `oxxfraoajkuyhklgmccu`:

1. Open `supabase/bootstrap.sql` in this repo.
2. Paste the whole file into the SQL Editor and run it. This creates `admin_roles`,
   `audit_log`, reports, overrides, pipeline, ops and the remaining tables with RLS.

If you already ran the earlier bootstrap and hit `permission denied for table admin_roles`, just run `supabase/migrations/007_service_role_grants.sql` in the SQL Editor — it grants the service_role the privileges its Edge Functions need. Then rerun the workflow.

## 2. Add the two secrets (you said you'd do this yourself)

In https://github.com/purendar950/rrb-admin → Settings → Secrets and variables → Actions:

- `SUPABASE_URL` = `https://oxxfraoajkuyhklgmccu.supabase.co`
- `SUPABASE_SERVICE_ROLE_KEY` = the project's **service_role** JWT (Settings → API).

Do not use the anon key for this step; only the service key can write `admin_roles`.

## 3. Run the bootstrap workflow

Actions → **Bootstrap Supabase admin account** → Run workflow:

- `email`: the admin's email
- `role`: `owner` for the first account

The workflow invites the user via Supabase Auth (they get an email to set a password),
inserts their `admin_roles` row, and verifies it. No password is ever committed.

## 4. First login

The account cannot enter until 2FA is enrolled. In Supabase Auth, temporarily allow
the user to enrol TOTP via the admin UI's first-login enrolment step (the panel calls
`/auth/v1/mfa/factors/totp` and then `/verify`). After that, the 6-digit code is
required for every privileged action.

## 5. Make the live site use this project (when ready)

The Pages deployment generates `js/config.js` from repo secrets, so mock mode is never
shipped live. You still need the Edge Functions deployed:

- Set `ADMIN_ORIGIN`, `FUNCTIONS_BASE`, `SUPABASE_ANON_KEY` (public anon key),
  `GITHUB_TOKEN`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `INTERNAL_SECRET`, etc.
- Deploy functions with `supabase functions deploy --no-verify-jwt`.
- Run CI on `main` (which generates `js/config.js` and deploys to Cloudflare Pages,
  per `docs/deploy.md`). The Pages demo branch stays untouched.

Until then, the account exists in Supabase but the public demo will keep showing
seeded data — by design, and it fails open when Supabase is unavailable.
