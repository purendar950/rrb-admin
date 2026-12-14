-- 009_authenticated_grants.sql
-- Supabase creates tables without default privileges for authenticated/anon.
-- RLS policies alone are not enough: the role also needs the base table GRANT.
-- Least privilege: only what the admin UI and the student app actually use.
-- Row-level visibility is still decided by the policies in 001-006.

-- Admin UI reads (SELECT only; every write goes through an Edge Function).
grant select on public.admin_roles,
                 public.audit_log,
                 public.question_reports,
                 public.question_overrides,
                 public.announcements,
                 public.feature_flags,
                 public.pipeline_events,
                 public.support_tickets,
                 public.content_pages,
                 public.hindi_reviews,
                 public.ai_usage,
                 public.entitlements
  to authenticated;

-- Student app writes (RLS limits rows to the caller).
grant insert on public.question_reports to authenticated;
grant update on public.question_reports to authenticated;
grant insert, update on public.support_tickets to authenticated;
grant insert on public.client_errors to anon, authenticated;
