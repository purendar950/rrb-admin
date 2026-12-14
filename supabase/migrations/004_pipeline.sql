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
