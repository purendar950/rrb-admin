# Data map (India DPDP Act 2023)

| Data | Where | Why | Retention | Who can see |
| --- | --- | --- | --- | --- |
| Attempts / answers | `attempts` (Supabase) | sync student progress | until user deletes | owner of row (RLS); owner via aggregate views only |
| Profile (email, name, username, mobile) | `profiles` | account display | until deletion | row owner; masked view for support/moderator/owner |
| Anonymous session id | Supabase Auth | device-local progress | session | row owner only; no contact details |
| Question reports | `question_reports` | fix wrong questions | until closed + 90 days | reporter (own), moderator+ (all) |
| Overrides / audit | Supabase + git | durable fixes and accountability | audit until owner review | owner (audit), editor+ (overrides) |
| Support tickets | `support_tickets` | user support | 1 year after close | reporter, support+ |
| Client errors | `client_errors` | detect broken screens | 30 days | owner; no personal data |
| AI usage | `ai_usage` | daily limits | 90 days | row owner, owner |

Rights implemented: export (`user-export`) and deletion (`user-delete`); masked
contact details except for owner; hashed IP in audit; no raw student rows in the UI.

Before launch: add a privacy notice link in the student app, obtain consent where
required, and have a lawyer review this map. Do not collect identifiable data in
demo mode.
