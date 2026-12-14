# rrb-admin

Admin panel for `rrb-mock-practice`. Separate **private** repo, no-build ES modules,
dark-first dashboard. Runs fully in **demo mode** with seeded data, or in **live mode**
against your Supabase project.

## Live admin

https://purendar950.github.io/rrb-admin/ — deployed from `build/admin-panel` with a generated
`js/config.js` pointing at the production Supabase project. No mock data is shipped to the live site.
Mock mode remains available only for local development (`npm run serve`).

## Quick start (no credentials needed)

```bash
npm run serve       # http://localhost:8891/
npm test            # 12 Node tests
npm run test:security
cd integrations/main-repo && python3 -m unittest discover -s tests -v   # 7 Python tests
```

In demo mode, pick any listed email, any password, and any 6-digit code. Try
`viewer@example.com` to see route guards. Everything is local (localStorage) and
resettable from the mock adapter. **No student data is bundled.**

## Screens

Overview · Reports · Questions · Question editor · Overrides · Validator · Hindi review ·
Pipeline · Announcements · Flags · Users · Support · Roles · Audit · Settings · Style guide.

## Going live

1. Create a second Supabase project `rrb-staging`; run `docs/rls-baseline.md` first.
2. Apply `supabase/migrations/001…006` to staging, then production.
3. Set Edge Function secrets: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
   `ADMIN_ORIGIN`, `STUDENT_ORIGIN`, `GITHUB_REPO`, `GITHUB_TOKEN`,
   `GITHUB_BRANCH`, `GITHUB_WEBHOOK_SECRET`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`.
4. Deploy functions: `supabase functions deploy --no-verify-jwt`.
5. Insert your owner row (see 001_admin_core.sql) and enrol TOTP.
6. Set the GitHub Actions secrets listed in `docs/deploy.md`; push `main` to deploy
   to Cloudflare Pages. CI generates `js/config.js` — no secret is ever committed.
7. Run the policy tests as anon, student and each of the five roles before inviting anyone.

## Repo layout

```
index.html, css/          shell + design tokens
js/                       config, api adapters, auth, router, UI components, views/
supabase/migrations/      001–006 SQL (RLS, tables, aggregate views)
supabase/functions/       37 Edge Functions + _shared (auth, audit, sanitizer, handlers)
scripts/                  config generator, static server, function wrapper generator
tests/                    core flows, view wiring, security scans
integrations/main-repo/   ready-to-apply changes to the public student app (NOT applied)
docs/, docs/runbooks/     deploy, RLS baseline, data map, threat checklist, runbooks
```

## Safety choices

- Secrets live only in CI / Supabase function secrets; `npm run test:security` fails on credential-shaped strings.
- Every privileged write goes through a function that re-checks JWT, role, `aal2`, input allow-list, rate limit and audit.
- The sanitiser is implemented three times (admin JS, Edge Function JS, Python build script) with the same allow-list; the tests cover script tags, event handlers, `javascript:` URLs, off-host images and CSS expressions.
- The student app is unchanged. `integrations/main-repo/` holds the patches; apply them deliberately.

See `docs/architecture.md`, `docs/deploy.md`, `docs/admin-account.md`, `docs/security.md` and `AGENTS.md`.
