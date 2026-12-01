-- Cho phép worker xếp soạn slide chữ và ảnh slide của từng tiết.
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
      'seed_question_bank',
      'prepare_lesson_materials',
      'lesson_slide_images'
    )
  );
