-- Theo dõi hành vi giáo viên sau khi tạo giáo trình:
-- 1) Phiên mở giáo trình & thời gian lưu lại (active dwell time).
-- 2) Các mục/tính năng giáo viên mở bên trong giáo trình.

create table if not exists public.curriculum_behavior_sessions (
  id uuid primary key,
  curriculum_id uuid not null references public.worksheet_curricula(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  surface text not null default 'studio',
  started_at timestamptz not null default now(),
  last_active_at timestamptz not null default now(),
  ended_at timestamptz null,
  active_seconds integer not null default 0,
  heartbeat_count integer not null default 0,
  lesson_nos integer[] not null default '{}'::integer[],
  constraint curriculum_behavior_sessions_surface_check
    check (surface in ('studio', 'slides', 'classic', 'review', 'worksheet')),
  constraint curriculum_behavior_sessions_active_seconds_check
    check (active_seconds >= 0 and active_seconds <= 86400),
  constraint curriculum_behavior_sessions_heartbeat_count_check
    check (heartbeat_count >= 0)
);

create index if not exists idx_curriculum_behavior_sessions_curr_user_started
  on public.curriculum_behavior_sessions (curriculum_id, user_id, started_at desc);

create index if not exists idx_curriculum_behavior_sessions_started
  on public.curriculum_behavior_sessions (started_at desc);

create index if not exists idx_curriculum_behavior_sessions_user_started
  on public.curriculum_behavior_sessions (user_id, started_at desc);

alter table public.curriculum_behavior_sessions enable row level security;

drop policy if exists "Users manage own curriculum behavior sessions" on public.curriculum_behavior_sessions;
create policy "Users manage own curriculum behavior sessions"
  on public.curriculum_behavior_sessions
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

comment on table public.curriculum_behavior_sessions is
  'Phiên truy cập và thời gian lưu lại (active_seconds) của giáo viên trên từng giáo trình.';

create table if not exists public.curriculum_behavior_section_events (
  id bigserial primary key,
  session_id uuid null references public.curriculum_behavior_sessions(id) on delete set null,
  curriculum_id uuid not null references public.worksheet_curricula(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  section_key text not null,
  lesson_no smallint null,
  opened_at timestamptz not null default now(),
  constraint curriculum_behavior_section_events_key_check
    check (char_length(section_key) between 1 and 64),
  constraint curriculum_behavior_section_events_lesson_no_check
    check (lesson_no is null or (lesson_no >= 1 and lesson_no <= 200))
);

create index if not exists idx_curriculum_behavior_section_curr_user
  on public.curriculum_behavior_section_events (curriculum_id, user_id, opened_at desc);

create index if not exists idx_curriculum_behavior_section_key_time
  on public.curriculum_behavior_section_events (section_key, opened_at desc);

create index if not exists idx_curriculum_behavior_section_opened_at
  on public.curriculum_behavior_section_events (opened_at desc);

alter table public.curriculum_behavior_section_events enable row level security;

drop policy if exists "Users manage own curriculum behavior section events" on public.curriculum_behavior_section_events;
create policy "Users manage own curriculum behavior section events"
  on public.curriculum_behavior_section_events
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

comment on table public.curriculum_behavior_section_events is
  'Ghi nhận từng mục/tính năng mà giáo viên mở bên trong một giáo trình (Slide, Bảng trắng, Bản chữ & Phiếu BT, Trò chơi, Ôn tập...).';
