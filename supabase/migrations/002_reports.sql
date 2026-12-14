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
