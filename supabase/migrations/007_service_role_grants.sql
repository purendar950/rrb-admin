-- 007_service_role_grants.sql
-- Supabase created these tables without default privileges for service_role.
-- Edge Functions use the service key, so it needs table/sequence privileges.
-- RLS still protects students: service_role is used only inside functions.

grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- The admin views are definer views; only service_role may read them.
grant select on public.v_daily_activity, public.v_exam_popularity,
  public.v_question_stats, public.v_user_masked to service_role;
