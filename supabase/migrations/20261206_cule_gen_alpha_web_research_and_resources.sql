-- Gen Alpha web-research mode and curated resource-learning pipeline.
-- All resource/queue writes are server-side using the Supabase service key.
alter table public.cule_training_queue
  alter column teacher_answer drop not null,
  add column if not exists gen_alpha_answer text,
  add column if not exists response_model text not null default 'cule-1.1',
  add column if not exists resource_context jsonb not null default '[]'::jsonb;

create table if not exists public.cule_knowledge_resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  source_url text not null unique,
  content text not null default '',
  source_type text not null default 'web',
  submitted_by uuid references auth.users(id) on delete set null,
  status text not null default 'pending_review'
    check (status in ('pending_review','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists cule_knowledge_resources_status_created_idx
  on public.cule_knowledge_resources(status, created_at desc);
create index if not exists cule_knowledge_resources_search_idx
  on public.cule_knowledge_resources
  using gin (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(content,'')));

alter table public.cule_knowledge_resources enable row level security;
revoke all on public.cule_knowledge_resources from anon, authenticated;
grant all on public.cule_knowledge_resources to service_role;

create or replace function public.cule_search_knowledge_resources(search_query text)
returns table(id uuid, title text, source_url text, content text, created_at timestamptz)
language sql
stable
set search_path = public
as $$
  select r.id, r.title, r.source_url, r.content, r.created_at
  from public.cule_knowledge_resources r
  where r.status = 'approved'
    and to_tsvector('english', coalesce(r.title,'') || ' ' || coalesce(r.content,''))
        @@ websearch_to_tsquery('english', coalesce(search_query,''))
  order by ts_rank(
    to_tsvector('english', coalesce(r.title,'') || ' ' || coalesce(r.content,'')),
    websearch_to_tsquery('english', coalesce(search_query,''))
  ) desc, r.created_at desc
  limit 6;
$$;

revoke all on function public.cule_search_knowledge_resources(text) from public, anon, authenticated;
grant execute on function public.cule_search_knowledge_resources(text) to service_role;
