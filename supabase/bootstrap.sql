-- Combined bootstrap: paste this whole file into Supabase SQL Editor once.
-- Project: https://oxxfraoajkuyhklgmccu.supabase.co


-- ===== supabase/migrations/001_admin_core.sql =====
-- 001_admin_core.sql — roles, audit log and shared auth helpers.
-- Run on STAGING first. Nothing here grants access by hiding a URL.

create table if not exists public.admin_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','editor','moderator','support','viewer')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid,
  action text not null,
  target_type text not null,
  target_id text,
  before jsonb not null default '{}'::jsonb,
  after jsonb not null default '{}'::jsonb,
  ip_hash text
);
create index if not exists audit_log_at_idx on public.audit_log (at desc);
create index if not exists audit_log_actor_idx on public.audit_log (actor, at desc);

-- Rank order is shared by SQL and the admin UI (js/roles.js).
create or replace function public.role_rank(role text) returns int
language sql immutable as $$
  select case role when 'viewer' then 1 when 'support' then 2 when 'moderator' then 3
    when 'editor' then 4 when 'owner' then 5 else 0 end;
$$;

create or replace function public.has_aal2() returns boolean
language sql stable as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2';
$$;

-- SECURITY DEFINER so it can read admin_roles without recursive RLS.
create or replace function public.is_admin(min_role text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_aal2() then return false; end if;
  return exists (
    select 1 from public.admin_roles ar
    where ar.user_id = auth.uid()
      and public.role_rank(ar.role) >= public.role_rank(min_role)
  );
end;
$$;
revoke all on function public.is_admin(text) from anon;
grant execute on function public.is_admin(text) to authenticated;
revoke all on function public.has_aal2() from anon;
grant execute on function public.has_aal2() to authenticated;

alter table public.admin_roles enable row level security;
alter table public.audit_log enable row level security;

drop policy if exists "own role row" on public.admin_roles;
create policy "own role row" on public.admin_roles for select
  using (user_id = auth.uid() and public.has_aal2());

drop policy if exists "owner manages roles" on public.admin_roles;
create policy "owner manages roles" on public.admin_roles for all
  using (public.is_admin('owner')) with check (public.is_admin('owner'));

-- Audit is insert-only for functions (service role bypasses RLS) and read-only for owner.
drop policy if exists "owner reads audit" on public.audit_log;
create policy "owner reads audit" on public.audit_log for select
  using (public.is_admin('owner'));

drop policy if exists "viewer reads audit" on public.audit_log;
create policy "viewer reads audit" on public.audit_log for select
  using (public.is_admin('viewer'));

-- Bootstrap: insert your owner row in the SQL Editor, then enrol TOTP:
--   insert into public.admin_roles (user_id, role, created_by)
--   select id, 'owner', id from auth.users where email = 'you@example.com';
-- There is deliberately NO insert policy for anon/authenticated on admin_roles.


-- ===== supabase/migrations/002_reports.sql =====
-- 002_reports.sql — student question reports.
create table if not exists public.question_reports (
  id uuid primary key default gen_random_uuid(),
  qid text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('wrong_key','typo','hindi','image','other')),
  note text not null check (char_length(note) <= 500),
  context jsonb not null default '{}'::jsonb,
  status text not null default 'open' check (status in ('open','triaged','resolved','invalid','closed')),
  assignee uuid,
  resolution text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists question_reports_qid_idx on public.question_reports (qid, created_at desc);
create index if not exists question_reports_user_idx on public.question_reports (user_id, created_at desc);

-- One open report per (student, question). Closed/invalid reports may be reopened.
create unique index if not exists question_reports_open_uq
  on public.question_reports (user_id, qid)
  where status in ('open','triaged');

create or replace function public.enforce_report_rate_limit() returns trigger
language plpgsql as $$
declare n int;
begin
  select count(*) into n from public.question_reports
  where user_id = new.user_id and created_at > now() - interval '1 day';
  if n >= 20 then raise exception 'report rate limit: 20 per day'; end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists question_reports_rate on public.question_reports;
create trigger question_reports_rate before insert on public.question_reports
  for each row execute function public.enforce_report_rate_limit();

alter table public.question_reports enable row level security;

drop policy if exists "students insert own reports" on public.question_reports;
create policy "students insert own reports" on public.question_reports for insert
  with check (auth.uid() = user_id);

drop policy if exists "students read own reports" on public.question_reports;
create policy "students read own reports" on public.question_reports for select
  using (auth.uid() = user_id);

drop policy if exists "moderators read all reports" on public.question_reports;
create policy "moderators read all reports" on public.question_reports for select
  using (public.is_admin('moderator'));

drop policy if exists "moderators update reports" on public.question_reports;
create policy "moderators update reports" on public.question_reports for update
  using (public.is_admin('moderator')) with check (public.is_admin('moderator'));

-- report-submit runs as an Edge Function with the caller's JWT (NOT the service key),
-- so these RLS policies apply. The Function additionally validates qid/kind/note.


-- ===== supabase/migrations/003_overrides.sql =====
-- 003_overrides.sql — durable question fixes, versioned and immutable after review.
create table if not exists public.question_overrides (
  id uuid primary key default gen_random_uuid(),
  qid text not null,
  patch jsonb not null check (jsonb_typeof(patch) = 'object'),
  hide boolean not null default false,
  reason text not null default '',
  status text not null default 'draft'
    check (status in ('draft','review','approved','published','rejected','reverted')),
  base_hash text not null default '',
  author uuid not null references auth.users(id),
  reviewer uuid,
  version int not null default 1,
  created_at timestamptz not null default now()
);
create index if not exists question_overrides_qid_idx on public.question_overrides (qid, version desc);
create index if not exists question_overrides_status_idx on public.question_overrides (status, created_at desc);

alter table public.question_overrides enable row level security;

drop policy if exists "editors read overrides" on public.question_overrides;
create policy "editors read overrides" on public.question_overrides for select
  using (public.is_admin('editor'));

-- All writes go through Edge Functions using the service key; no direct write policy is granted.
-- The check constraint alone cannot stop an owner approving their own draft in a direct SQL
-- client; override-approve re-checks this in code (owner exception allowed by the plan).

-- Published overrides are mirrored into data-overrides.json in the public repo.
-- base_hash is the hash of the ORIGINAL chunk question. apply_overrides.py compares it on
-- every build and records a conflict in pipeline_events when upstream text changed.


-- ===== supabase/migrations/004_pipeline.sql =====
-- 004_pipeline.sql — workflow results and alert dedupe.
create table if not exists public.pipeline_events (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  kind text not null check (kind in ('sync','deploy','validate','rollback','conflict')),
  status text not null check (status in ('success','failed','running')),
  run_url text,
  summary jsonb not null default '{}'::jsonb,
  run_id text unique
);
create index if not exists pipeline_events_at_idx on public.pipeline_events (at desc);

alter table public.pipeline_events enable row level security;
drop policy if exists "admins read pipeline events" on public.pipeline_events;
create policy "admins read pipeline events" on public.pipeline_events for select
  using (public.is_admin('viewer'));

-- Idempotent webhook input: pipeline-webhook verifies the GitHub HMAC before inserting.


-- ===== supabase/migrations/005_ops.sql =====
-- 005_ops.sql — announcements, flags, support, legal pages and aggregate views.
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  kind text not null default 'info' check (kind in ('info','update','maintenance')),
  audience jsonb not null default '["all"]'::jsonb,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  pinned boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.feature_flags (
  key text primary key,
  value jsonb not null default 'false'::jsonb,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.content_pages (
  slug text primary key,
  title text not null,
  body_md text not null default '',
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null,
  body text not null check (char_length(body) <= 5000),
  status text not null default 'open' check (status in ('open','closed')),
  assignee uuid,
  notes jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists support_tickets_user_idx on public.support_tickets (user_id);

alter table public.announcements enable row level security;
alter table public.feature_flags enable row level security;
alter table public.content_pages enable row level security;
alter table public.support_tickets enable row level security;

drop policy if exists "public reads active announcements" on public.announcements;
create policy "public reads active announcements" on public.announcements for select
  using (starts_at <= now() and (ends_at is null or ends_at > now()));
drop policy if exists "admins manage announcements" on public.announcements;
create policy "admins manage announcements" on public.announcements for all
  using (public.is_admin('moderator')) with check (public.is_admin('moderator'));

drop policy if exists "public reads allow-listed flags" on public.feature_flags;
create policy "public reads allow-listed flags" on public.feature_flags for select
  using (key in ('maintenance_mode','ai_tutor_enabled','offline_pack_enabled','reattempt_default','min_app_version'));
drop policy if exists "owner manages flags" on public.feature_flags;
create policy "owner manages flags" on public.feature_flags for all
  using (public.is_admin('owner')) with check (public.is_admin('owner'));

drop policy if exists "public reads legal pages" on public.content_pages;
create policy "public reads legal pages" on public.content_pages for select using (true);
drop policy if exists "owner manages legal pages" on public.content_pages;
create policy "owner manages legal pages" on public.content_pages for all
  using (public.is_admin('owner')) with check (public.is_admin('owner'));

drop policy if exists "users read own tickets" on public.support_tickets;
create policy "users read own tickets" on public.support_tickets for select
  using (auth.uid() = user_id or public.is_admin('support'));
drop policy if exists "users insert own tickets" on public.support_tickets;
create policy "users insert own tickets" on public.support_tickets for insert
  with check (auth.uid() = user_id);
drop policy if exists "support updates tickets" on public.support_tickets;
create policy "support updates tickets" on public.support_tickets for update
  using (public.is_admin('support')) with check (public.is_admin('support'));

-- Aggregate, SECURITY DEFINER views: admins never read raw student rows in the UI.
create or replace view public.v_daily_activity as
select (to_timestamp(updated_ms / 1000.0))::date as day,
       count(*) as attempts, count(distinct user_id) as users
from public.attempts group by 1 order by 1 desc;

create or replace view public.v_exam_popularity as
select test_desc ->> 'exam' as exam, count(*) as attempts, count(distinct user_id) as users
from public.attempts group by 1 order by 2 desc;

create or replace view public.v_question_stats as
select a.att_key,
       count(*) as attempts,
       avg((a.answers -> 'a')::text::numeric) as avg_answer_index
from public.attempts a group by 1;

create or replace view public.v_user_masked as
select p.id,
       case when p.email is null then '(anonymous)'
            else split_part(p.email,'@',1) || '@' || split_part(p.email,'@',2) end as email_masked,
       p.full_name, p.username,
       case when p.mobile is null or length(p.mobile) < 4 then '—'
            else left(p.mobile,2) || repeat('*', greatest(length(p.mobile)-4,0)) || right(p.mobile,2) end as mobile_masked,
       p.updated_ms
from public.profiles p;

-- Views run as definer and bypass profiles RLS: never grant them to authenticated/anon.
revoke select on public.v_daily_activity, public.v_exam_popularity,
  public.v_question_stats, public.v_user_masked from authenticated, anon;
grant select on public.v_daily_activity, public.v_exam_popularity,
  public.v_question_stats, public.v_user_masked to service_role;


-- ===== supabase/migrations/006_extra.sql =====
-- 006_extra.sql — error beacon, Hindi review, AI usage and the private search-index bucket.
create table if not exists public.client_errors (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  message text not null check (char_length(message) <= 500),
  source text,
  session_key text
);
create index if not exists client_errors_at_idx on public.client_errors (at desc);

create table if not exists public.hindi_reviews (
  id uuid primary key default gen_random_uuid(),
  qid text not null,
  en text not null,
  hi text not null,
  status text not null default 'pending' check (status in ('pending','approved','published','rejected')),
  reviewer uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists hindi_reviews_status_idx on public.hindi_reviews (status, created_at desc);

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  calls int not null default 0,
  tokens bigint not null default 0,
  primary key (user_id, day)
);

create table if not exists public.entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free',
  expires_at timestamptz,
  source text
);

create or replace function public.enforce_error_beacon_cap() returns trigger
language plpgsql as $$
declare n int;
begin
  select count(*) into n from public.client_errors
  where session_key = new.session_key and at > now() - interval '1 day';
  if n >= 50 then raise exception 'error beacon daily cap reached'; end if;
  return new;
end;
$$;
drop trigger if exists client_errors_cap on public.client_errors;
create trigger client_errors_cap before insert on public.client_errors
  for each row execute function public.enforce_error_beacon_cap();

alter table public.client_errors enable row level security;
alter table public.hindi_reviews enable row level security;
alter table public.ai_usage enable row level security;
alter table public.entitlements enable row level security;

drop policy if exists "anyone can log a capped error" on public.client_errors;
create policy "anyone can log a capped error" on public.client_errors for insert
  with check (char_length(message) <= 500);
drop policy if exists "owner reads errors" on public.client_errors;
create policy "owner reads errors" on public.client_errors for select using (public.is_admin('owner'));

drop policy if exists "editors review hindi" on public.hindi_reviews;
create policy "editors review hindi" on public.hindi_reviews for select using (public.is_admin('editor'));

drop policy if exists "users read own ai usage" on public.ai_usage;
create policy "users read own ai usage" on public.ai_usage for select using (auth.uid() = user_id);

drop policy if exists "users read own entitlement" on public.entitlements;
create policy "users read own entitlement" on public.entitlements for select using (auth.uid() = user_id);

-- Private Storage bucket for admin-index.ndjson (served to admins via signed URL).
insert into storage.buckets (id, name, public)
values ('admin-index', 'admin-index', false)
on conflict (id) do nothing;

drop policy if exists "admins read search index" on storage.objects;
create policy "admins read search index" on storage.objects for select
  using (bucket_id = 'admin-index' and public.is_admin('viewer'));

-- Retention: run from a scheduled function or pg_cron (30 days).
-- delete from public.client_errors where at < now() - interval '30 days';


-- ===== supabase/migrations/007_service_role_grants.sql =====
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

