-- Make the teacher-to-student learning provenance explicit.
alter table public.cule_training_queue
  add column if not exists learning_source text not null default 'cule-1.1-teacher';
create index if not exists cule_training_queue_learning_source_idx
  on public.cule_training_queue(learning_source, status, created_at desc);
