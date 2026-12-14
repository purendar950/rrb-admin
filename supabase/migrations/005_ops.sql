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
