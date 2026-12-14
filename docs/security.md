# Threat checklist (run defensively on your own system)

1. **Anon REST:** with only the anon key, confirm `attempts`, `profiles`,
   `question_reports`, `audit_log`, `question_overrides` return 401/empty.
2. **Student IDOR:** confirm a student JWT cannot read another user's rows.
3. **Role escalation:** confirm no student can write `admin_roles` or change a
   role claim via `profiles`.
4. **Stored XSS:** submit `<script>`, `<img onerror>`, `javascript:` and a CSS
   `url()` through the editor; confirm the sanitiser strips them in both the
   preview and the published chunk.
5. **Admin login:** lockout after 5 tries, TOTP required for every privileged
   action (JWT `aal` must be `aal2`), 30-minute idle timeout.
6. **OAuth / origins:** allowed redirect URLs are the admin origin only; CORS in
   Edge Functions is never `*`; `report-submit` allows student + admin origins.
7. **Edge Functions:** JWT verified, role re-checked, input allow-listed, payload
   size capped, rate limit present, audit row written on every write.
8. **CI:** third-party actions pinned, no secrets in logs, `contents: write`
   only where needed, webhook HMAC verified.
9. **Headers:** CSP (`script-src 'self'`), `frame-ancestors 'none'`,
   `Referrer-Policy: no-referrer`, `nosniff`, HSTS. Run `npm run test:security`.
10. **Abuse:** 20 reports/day/user, dedupe per question, 20 errors/session,
    AI daily limit + kill switch.
11. **Audit tampering:** no delete/update policy on `audit_log` for admins.
12. **Backups:** daily dump, 30 days, quarterly restore drill.

Known follow-ups: pin `@supabase/supabase-js` and MathJax in the student app
before adding its CSP; verify the licence for republished PYQs before Phase 5.
