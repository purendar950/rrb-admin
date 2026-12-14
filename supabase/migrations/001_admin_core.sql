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
