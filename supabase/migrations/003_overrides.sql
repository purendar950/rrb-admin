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
