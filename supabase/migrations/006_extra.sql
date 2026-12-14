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
