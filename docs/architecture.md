# Architecture

## 1. System layout

```mermaid
flowchart LR
  A[Student app<br/>GitHub Pages] -->|REST: attempts, profiles, reports| S[(Supabase<br/>Postgres + Auth + Storage + Functions)]
  B[Admin app<br/>Cloudflare Pages, private repo] -->|JWT + TOTP| F[Edge Functions]
  F -->|RLS + audit| S
  F -->|publish overrides| G[GitHub repo<br/>data-overrides.json]
  G --> H[GitHub Actions<br/>fetch → build → apply → validate → commit → deploy]
  H --> A
  F -->|Telegram| T[SSCplannerbot]
```

## 2. Flow A — a wrong question becomes a durable fix

```mermaid
sequenceDiagram
  participant St as Student
  participant SB as Supabase
  participant Mo as Moderator
  participant Ed as Editor
  participant Ow as Owner
  participant GH as GitHub Actions
  St->>SB: INSERT question_reports
  Mo->>SB: triage / assign
  Ed->>SB: override-save-draft (sanitised patch)
  Ed->>SB: override-submit → review
  Ow->>SB: override-approve
  Ow->>SB: override-publish
  SB->>GH: commit data-overrides.json
  GH->>GH: apply_overrides.py after every build
  GH->>St: deploy with new file hash
```

Flow B (urgent): the same item is also written to `overrides-live.json`; the
student app fetches it with an ETag at start and applies it client-side until the
next build folds it into the chunks.

## 3. Access matrix

| Action | owner | editor | moderator | support | viewer |
| --- | --- | --- | --- | --- | --- |
| View dashboard / pipeline | ✓ | ✓ | ✓ | ✓ | ✓ |
| View reports | ✓ | ✓ | ✓ | — | ✓ |
| Triage / close reports | ✓ | ✓ | ✓ | — | — |
| Edit question (draft) | ✓ | ✓ | — | — | — |
| Approve / publish | ✓ | — | — | — | — |
| Trigger sync / rollback | ✓ | — | — | — | — |
| Post announcements | ✓ | ✓ | ✓ | — | — |
| Flags / maintenance | ✓ | — | — | — | — |
| Look up users (masked) | ✓ | — | ✓ | ✓ | — |
| Reset / suspend user | ✓ | — | — | ✓ | — |
| Full contact details | ✓ | — | — | — | — |
| Manage roles / audit | ✓ | — | — | — | audit only |

## 4. Data model

`admin_roles`, `audit_log`, `question_reports`, `question_overrides`,
`announcements`, `feature_flags`, `pipeline_events`, `support_tickets`,
`content_pages`, `client_errors`, `hindi_reviews`, `ai_usage`, `entitlements`.
Aggregate views: `v_daily_activity`, `v_exam_popularity`, `v_question_stats`,
`v_user_masked`. See `supabase/migrations/`.
