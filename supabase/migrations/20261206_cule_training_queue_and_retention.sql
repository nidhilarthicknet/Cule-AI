-- Cule AI learning queue and seven-day chat retention.
-- Run in the Metxon Supabase SQL Editor. The API uses the service-role key
-- server-side only; browser clients receive no access to this queue.

create table if not exists public.cule_training_queue (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  question text not null,
  teacher_answer text not null,
  sources jsonb not null default '[]'::jsonb,
  status text not null default 'pending_review'
    check (status in ('pending_review','approved','rejected','exported')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists cule_training_queue_status_created_idx
  on public.cule_training_queue(status, created_at);

alter table public.cule_training_queue enable row level security;
revoke all on public.cule_training_queue from anon, authenticated;
grant all on public.cule_training_queue to service_role;

create or replace function public.cule_purge_expired_chats()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.mettin_ai_messages m
  using public.mettin_ai_conversations c
  where m.conversation_id = c.id
    and c.assistant_key = 'cule-ai'
    and c.created_at < now() - interval '7 days';

  delete from public.mettin_ai_conversations
  where assistant_key = 'cule-ai'
    and created_at < now() - interval '7 days';
end;
$$;

revoke all on function public.cule_purge_expired_chats() from public, anon, authenticated;
grant execute on function public.cule_purge_expired_chats() to service_role;

-- Replace any previous Cule cleanup schedule, then run daily at 03:17 UTC.
select cron.unschedule(jobid)
from cron.job
where jobname = 'cule-ai-seven-day-chat-retention';

select cron.schedule(
  'cule-ai-seven-day-chat-retention',
  '17 3 * * *',
  $$select public.cule_purge_expired_chats();$$
);
