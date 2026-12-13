-- Cache biến thể slide Song ngữ Việt–Anh (Mức 2) theo từng tiết học.
-- Mọi học liệu được AI sinh ra đều lưu vào bảng dùng chung này để giáo viên sau và học sinh tái sử dụng ngay, không tốn AI lại.

create table if not exists public.worksheet_curriculum_lesson_slide_variants (
  id uuid primary key default gen_random_uuid(),
  curriculum_id uuid not null references public.worksheet_curricula(id) on delete cascade,
  lesson_no int not null check (lesson_no > 0),
  variant_code text not null check (variant_code in ('vi-en-bilingual')),
  source_hash text not null,
  slides_json jsonb not null,
  source_model text,
  created_by uuid references auth.users(id) on delete set null,
  usage_count int not null default 1,
  last_used_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (curriculum_id, lesson_no, variant_code, source_hash)
);

create index if not exists idx_wclsv_curriculum_lesson_variant
  on public.worksheet_curriculum_lesson_slide_variants(curriculum_id, lesson_no, variant_code, updated_at desc);

alter table public.worksheet_curriculum_lesson_slide_variants enable row level security;

drop policy if exists "Authenticated users can read slide variants" on public.worksheet_curriculum_lesson_slide_variants;
create policy "Authenticated users can read slide variants"
  on public.worksheet_curriculum_lesson_slide_variants for select
  using (auth.uid() is not null);

drop policy if exists "Authenticated users can insert slide variants" on public.worksheet_curriculum_lesson_slide_variants;
create policy "Authenticated users can insert slide variants"
  on public.worksheet_curriculum_lesson_slide_variants for insert
  with check (auth.uid() is not null);

drop policy if exists "Authenticated users can update slide variants" on public.worksheet_curriculum_lesson_slide_variants;
create policy "Authenticated users can update slide variants"
  on public.worksheet_curriculum_lesson_slide_variants for update
  using (auth.uid() is not null);

comment on table public.worksheet_curriculum_lesson_slide_variants is
  'Cache dùng chung biến thể slide Song ngữ Việt–Anh theo từng tiết + hash nội dung gốc.';
