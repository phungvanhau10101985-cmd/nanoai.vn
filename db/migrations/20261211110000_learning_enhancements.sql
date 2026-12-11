-- Bổ sung cho GĐ 1-4: báo lỗi câu ôn, chuỗi ngày ôn (streak), bài luyện bổ trợ riêng cho HS chưa vững.

create table if not exists public.learning_step_reports (
  id uuid primary key default gen_random_uuid(),
  class_id uuid references public.classes(id) on delete cascade,
  path_id uuid not null references public.lesson_learning_paths(id) on delete cascade,
  step_id text not null,
  reporter_user_id uuid not null references auth.users(id) on delete cascade,
  note text not null default '',
  status text not null default 'open',
  created_at timestamp with time zone not null default timezone('utc'::text, now()),
  resolved_at timestamp with time zone,
  constraint learning_step_reports_status_check check (status in ('open', 'resolved'))
);

create index if not exists idx_learning_step_reports_path
  on public.learning_step_reports (path_id, status, created_at desc);

alter table public.learning_step_reports enable row level security;

drop policy if exists "Users insert own learning step reports" on public.learning_step_reports;
create policy "Users insert own learning step reports"
  on public.learning_step_reports
  for insert
  with check (reporter_user_id = auth.uid());

-- Chuỗi ngày ôn tập đều đặn (streak) của học sinh.
create table if not exists public.learning_student_streaks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  current_streak integer not null default 0,
  longest_streak integer not null default 0,
  last_study_date date,
  total_sessions integer not null default 0,
  updated_at timestamp with time zone not null default timezone('utc'::text, now()),
  constraint learning_student_streaks_nonneg check (current_streak >= 0 and longest_streak >= 0)
);

alter table public.learning_student_streaks enable row level security;

drop policy if exists "Users read own streak" on public.learning_student_streaks;
create policy "Users read own streak"
  on public.learning_student_streaks
  for select
  using (user_id = auth.uid());

-- Bài luyện bổ trợ giao riêng cho nhóm học sinh chưa vững từ trang báo cáo tiết học.
create table if not exists public.class_remedial_assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  teacher_id uuid not null references auth.users(id) on delete cascade,
  subject_id text not null,
  curriculum_id uuid not null references public.worksheet_curricula(id) on delete cascade,
  lesson_no integer not null,
  path_id uuid not null references public.lesson_learning_paths(id) on delete cascade,
  title text not null,
  step_ids jsonb not null default '[]'::jsonb,
  target_user_ids jsonb not null default '[]'::jsonb,
  completed_user_ids jsonb not null default '[]'::jsonb,
  due_at timestamp with time zone,
  created_at timestamp with time zone not null default timezone('utc'::text, now()),
  constraint class_remedial_assignments_lesson_check check (lesson_no >= 1)
);

create index if not exists idx_class_remedial_assignments_lookup
  on public.class_remedial_assignments (class_id, teacher_id, subject_id, created_at desc);

alter table public.class_remedial_assignments enable row level security;

drop policy if exists "Teachers manage own remedial assignments" on public.class_remedial_assignments;
create policy "Teachers manage own remedial assignments"
  on public.class_remedial_assignments
  for all
  using (teacher_id = auth.uid())
  with check (teacher_id = auth.uid());

-- Index tra cache nhanh theo source_hash cho bản dùng chung (tiết kiệm AI chéo giáo trình).
create index if not exists idx_lesson_learning_paths_source_hash
  on public.lesson_learning_paths (source_hash)
  where mode = 'shared' and status = 'published' and source_hash is not null;
