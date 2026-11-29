-- Bộ câu tạo ngầm cho giáo trình SGK đại trà. done thì không tạo lại, kể cả khi giáo viên xóa câu.
alter table public.worksheet_curricula
  add column if not exists question_bank_seed_status text,
  add column if not exists question_bank_seed_job_id uuid,
  add column if not exists question_bank_seeded_at timestamptz;

alter table public.worksheet_curricula
  drop constraint if exists worksheet_curricula_question_bank_seed_status_check;

alter table public.worksheet_curricula
  add constraint worksheet_curricula_question_bank_seed_status_check
  check (
    question_bank_seed_status is null
    or question_bank_seed_status in ('queued', 'done', 'failed')
  );

comment on column public.worksheet_curricula.question_bank_seed_status is
  'Bộ câu SGK đại trà: null chưa xếp, queued đang chạy, done đã xong, failed hết lượt.';

alter table public.worksheet_jobs
  drop constraint if exists worksheet_jobs_type_check;

alter table public.worksheet_jobs
  add constraint worksheet_jobs_type_check
  check (
    type in (
      'parse_sgk_extract',
      'solve_sgk_essays',
      'step_by_step_quiz',
      'step_by_step_essay',
      'seed_question_bank'
    )
  );
