# Rules for coding agents working in this repo

1. **No secrets in the repo.** Secrets go in Supabase function secrets, GitHub Actions secrets, or `config.local.js` (gitignored). Never paste a token into a file, a test fixture or a commit message.
2. **No inline `<script>` in `index.html`.** All code is ES modules under `js/`. Keep imports relative and pinned; do not add unpinned CDN scripts.
3. **One permission matrix.** `js/roles.js`, `PERMISSIONS` in SQL helpers, and the Edge Function `minRole` options are the same matrix. If you change one, change all three and add a test.
4. **One sanitiser contract.** `js/sanitize.js`, `supabase/functions/_shared/sanitize.js` and `integrations/main-repo/scripts/sanitize_html.py` must accept the same tags, attributes, hosts and style declarations. Add a case to all test suites when you change one.
5. **Views use `js/ui.js` only** for DOM construction. Never write raw `innerHTML` with student-controlled text; `el(..., {html})` sanitises. Prefer `text`.
6. **Fail open in the student app.** Every new client integration must be feature-flagged, default-off where risky, and must leave the old behaviour intact on error.
7. **TDD gate.** Write the failing test first, watch it fail, implement, watch it pass. `npm test` and `npm run test:security` must be green before you claim a task done.
8. **Migrations are append-only.** Add `007_*.sql`; never edit 001–006. Each migration needs a rollback note and must be run on staging first.
9. **Do not touch `rrb-mock-practice`.** Changes to the public repo live in `integrations/main-repo/` and are applied by the human.
10. **Phone-first.** Every tap target ≥44 px, tables become cards under 640 px, no information by colour alone, reduced motion respected.
