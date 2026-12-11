-- Lộ trình học tương tác ("vừa học vừa ôn") cho từng tiết giáo trình + trò chơi trên lớp.

create table if not exists public.lesson_learning_paths (
  id uuid primary key default gen_random_uuid(),
  curriculum_id uuid not null references public.worksheet_curricula(id) on delete cascade,
  lesson_no integer not null,
  mode text not null,
  user_id uuid references auth.users(id) on delete cascade,
  status text not null default 'published',
  path_json jsonb not null,
  source_hash text,
  version integer not null default 1,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamp with time zone not null default timezone('utc'::text, now()),
  updated_at timestamp with time zone not null default timezone('utc'::text, now()),
  constraint lesson_learning_paths_lesson_no_check check (lesson_no >= 1),
  constraint lesson_learning_paths_mode_check check (mode in ('shared', 'personal')),
  constraint lesson_learning_paths_status_check check (status in ('draft', 'published')),
  constraint lesson_learning_paths_owner_check check (
    (mode = 'shared' and user_id is null) or
    (mode = 'personal' and user_id is not null)
  )
);

create unique index if not exists idx_lesson_learning_paths_shared_unique
  on public.lesson_learning_paths (curriculum_id, lesson_no)
  where mode = 'shared' and user_id is null;

create unique index if not exists idx_lesson_learning_paths_personal_unique
  on public.lesson_learning_paths (curriculum_id, lesson_no, user_id)
  where mode = 'personal' and user_id is not null;

create index if not exists idx_lesson_learning_paths_lookup
  on public.lesson_learning_paths (curriculum_id, lesson_no, status);

alter table public.lesson_learning_paths enable row level security;

drop policy if exists "Read published shared or own learning paths" on public.lesson_learning_paths;
create policy "Read published shared or own learning paths"
  on public.lesson_learning_paths
  for select
  using (
    (mode = 'shared' and status = 'published')
    or user_id = auth.uid()
    or created_by = auth.uid()
  );

drop policy if exists "Teachers manage own personal learning paths" on public.lesson_learning_paths;
create policy "Teachers manage own personal learning paths"
  on public.lesson_learning_paths
  for all
  using (mode = 'personal' and user_id = auth.uid())
  with check (mode = 'personal' and user_id = auth.uid());

comment on table public.lesson_learning_paths is
  'Lộ trình học tương tác (khái niệm + các bước vừa học vừa ôn) gắn theo tiết giáo trình. Bản shared dùng chung; giáo viên sửa tạo bản personal.';

-- Giao lộ trình ôn tập (hoặc xem trước tùy chọn sau này) cho từng lớp.
create table if not exists public.class_learning_assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  teacher_id uuid not null references auth.users(id) on delete cascade,
  subject_id text not null,
  curriculum_id uuid not null references public.worksheet_curricula(id) on delete cascade,
  lesson_no integer not null,
  kind text not null default 'review',
  path_id uuid references public.lesson_learning_paths(id) on delete set null,
  open_at timestamp with time zone not null default timezone('utc'::text, now()),
  due_at timestamp with time zone,
  created_at timestamp with time zone not null default timezone('utc'::text, now()),
  constraint class_learning_assignments_lesson_no_check check (lesson_no >= 1),
  constraint class_learning_assignments_kind_check check (kind in ('review', 'preview')),
  unique (class_id, teacher_id, subject_id, curriculum_id, lesson_no, kind)
);

create index if not exists idx_class_learning_assignments_lookup
  on public.class_learning_assignments (class_id, teacher_id, subject_id, open_at desc);

alter table public.class_learning_assignments enable row level security;

drop policy if exists "Teachers manage own class learning assignments" on public.class_learning_assignments;
create policy "Teachers manage own class learning assignments"
  on public.class_learning_assignments
  for all
  using (teacher_id = auth.uid())
  with check (teacher_id = auth.uid());

-- Tiến độ học sinh trên từng bài ôn.
create table if not exists public.learning_progress (
  assignment_id uuid not null references public.class_learning_assignments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  current_step integer not null default 0,
  first_try_correct integer not null default 0,
  first_try_total integer not null default 0,
  answered_step_ids jsonb not null default '[]'::jsonb,
  stars integer not null default 0,
  best_stars integer not null default 0,
  completed_runs integer not null default 0,
  started_at timestamp with time zone not null default timezone('utc'::text, now()),
  completed_at timestamp with time zone,
  updated_at timestamp with time zone not null default timezone('utc'::text, now()),
  primary key (assignment_id, user_id),
  constraint learning_progress_step_check check (current_step >= 0),
  constraint learning_progress_stars_check check (stars between 0 and 3),
  constraint learning_progress_best_stars_check check (best_stars between 0 and 3)
);

create index if not exists idx_learning_progress_user
  on public.learning_progress (user_id, updated_at desc);

alter table public.learning_progress enable row level security;

drop policy if exists "Users manage own learning progress" on public.learning_progress;
create policy "Users manage own learning progress"
  on public.learning_progress
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Lịch sử từng câu trả lời (dùng cho sổ lỗi sai và báo cáo giáo viên).
create table if not exists public.learning_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  assignment_id uuid references public.class_learning_assignments(id) on delete cascade,
  path_id uuid references public.lesson_learning_paths(id) on delete set null,
  item_id text not null,
  concept_key text not null,
  correct boolean not null,
  is_sibling boolean not null default false,
  answer_json jsonb,
  ms integer,
  source text not null default 'self',
  created_at timestamp with time zone not null default timezone('utc'::text, now()),
  constraint learning_attempts_source_check check (source in ('self', 'live'))
);

create index if not exists idx_learning_attempts_user_recent
  on public.learning_attempts (user_id, class_id, created_at desc);

create index if not exists idx_learning_attempts_class_concept
  on public.learning_attempts (class_id, path_id, concept_key);

alter table public.learning_attempts enable row level security;

drop policy if exists "Users read own learning attempts" on public.learning_attempts;
create policy "Users read own learning attempts"
  on public.learning_attempts
  for select
  using (user_id = auth.uid());

-- Mức thành thạo theo khái niệm + hộp Leitner cho ôn lặp lại ngắt quãng.
create table if not exists public.learning_concept_mastery (
  user_id uuid not null references auth.users(id) on delete cascade,
  curriculum_id uuid not null references public.worksheet_curricula(id) on delete cascade,
  lesson_no integer not null,
  concept_key text not null,
  box integer not null default 1,
  mastery integer not null default 0,
  next_review_at timestamp with time zone not null default timezone('utc'::text, now()),
  last_seen_at timestamp with time zone not null default timezone('utc'::text, now()),
  primary key (user_id, curriculum_id, lesson_no, concept_key),
  constraint learning_concept_mastery_box_check check (box between 1 and 5),
  constraint learning_concept_mastery_score_check check (mastery between 0 and 100)
);

create index if not exists idx_learning_concept_mastery_due
  on public.learning_concept_mastery (user_id, next_review_at asc);

alter table public.learning_concept_mastery enable row level security;

drop policy if exists "Users manage own concept mastery" on public.learning_concept_mastery;
create policy "Users manage own concept mastery"
  on public.learning_concept_mastery
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Bảng trò chơi trực tiếp trên lớp (Giai đoạn 4).
create table if not exists public.class_live_games (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  teacher_id uuid not null references auth.users(id) on delete cascade,
  path_id uuid references public.lesson_learning_paths(id) on delete set null,
  game_kind text not null default 'speed_quiz',
  status text not null default 'live',
  join_code text not null,
  question_index integer not null default 0,
  phase text not null default 'lobby',
  question_started_at timestamp with time zone,
  item_ids jsonb not null default '[]'::jsonb,
  created_at timestamp with time zone not null default timezone('utc'::text, now()),
  closed_at timestamp with time zone,
  constraint class_live_games_kind_check check (game_kind in ('speed_quiz', 'golden_bell', 'team_battle')),
  constraint class_live_games_status_check check (status in ('live', 'closed')),
  constraint class_live_games_phase_check check (phase in ('lobby', 'question', 'reveal', 'ended')),
  constraint class_live_games_index_check check (question_index >= 0),
  unique (join_code)
);

create index if not exists idx_class_live_games_class
  on public.class_live_games (class_id, teacher_id, created_at desc);

alter table public.class_live_games enable row level security;

drop policy if exists "Teachers manage own live games" on public.class_live_games;
create policy "Teachers manage own live games"
  on public.class_live_games
  for all
  using (teacher_id = auth.uid())
  with check (teacher_id = auth.uid());

create table if not exists public.class_live_game_players (
  game_id uuid not null references public.class_live_games(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null default '',
  team text,
  score integer not null default 0,
  eliminated boolean not null default false,
  joined_at timestamp with time zone not null default timezone('utc'::text, now()),
  primary key (game_id, user_id)
);

alter table public.class_live_game_players enable row level security;

drop policy if exists "Players read own live game player row" on public.class_live_game_players;
create policy "Players read own live game player row"
  on public.class_live_game_players
  for select
  using (user_id = auth.uid());

create table if not exists public.class_live_game_answers (
  game_id uuid not null references public.class_live_games(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  question_index integer not null,
  choice jsonb not null,
  correct boolean not null default false,
  ms integer,
  created_at timestamp with time zone not null default timezone('utc'::text, now()),
  primary key (game_id, user_id, question_index)
);

alter table public.class_live_game_answers enable row level security;

drop policy if exists "Players read own live game answers" on public.class_live_game_answers;
create policy "Players read own live game answers"
  on public.class_live_game_answers
  for select
  using (user_id = auth.uid());
