# Deploy checklist

## Supabase

- [ ] Create `rrb-staging` and `rrb-admin-prod`. Run `docs/rls-baseline.md` against production first; stop if any `attempts`/`profiles` policy is not `auth.uid()`-scoped.
- [ ] Apply migrations in order with `supabase db push` (or paste into SQL Editor): 001 → 006. Rollback note: each file is additive; to undo, drop the objects it creates in reverse order.
- [ ] Insert the owner row (SQL at the end of 001) and enrol TOTP in the owner account.
- [ ] Deploy all functions with `supabase functions deploy --no-verify-jwt` (our wrapper verifies itself).
- [ ] Set function secrets: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_ORIGIN`, `STUDENT_ORIGIN`, `GITHUB_REPO`, `GITHUB_TOKEN`, `GITHUB_BRANCH`, `GITHUB_WEBHOOK_SECRET`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `INTERNAL_SECRET` (for the internal `notify` and live-override functions).
- [ ] Add a GitHub `workflow_run` webhook to `pipeline-webhook` with the same secret.

## GitHub (rrb-admin)

Actions secrets: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `ADMIN_ORIGIN`,
`FUNCTIONS_BASE`, `IMAGE_HOSTS`, `CLOUDFLARE_API_TOKEN`,
`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_PAGES_PROJECT`.

- [ ] CI is green on a PR: Node tests, syntax check, security scripts.
- [ ] Merge to `main` → CI generates `js/config.js` and deploys to Cloudflare Pages.
- [ ] Check `_headers` are applied (CSP, frame-ancestors, nosniff, HSTS).

## GitHub (rrb-mock-practice)

- [ ] Apply `integrations/main-repo/` deliberately (see its README).
- [ ] Add `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `GOOGLE_CLIENT_ID` secrets (already present for the student app).
- [ ] Add a CI step to upload `admin-index.ndjson` to the private `admin-index` bucket using the service key.
- [ ] Validate: a test report appears in `question_reports`; a fix publishes and survives the next scheduled sync.

## Go-live gates

- [ ] RLS policy tests pass as anon, student, and each of the five roles.
- [ ] `report-submit` works from the GitHub Pages origin (CORS allows student + admin).
- [ ] No secret appears in either repo (`npm run test:security`).
- [ ] A failed sync reaches Telegram within 5 minutes.
- [ ] Restore drill done and written down.
- [ ] DPDP data map reviewed (lawyer sign-off before collecting identifiable data).
