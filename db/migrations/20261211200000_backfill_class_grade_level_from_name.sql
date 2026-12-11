-- Điền bổ sung grade_level_id cho các lớp cũ bị NULL/trống dựa trên tên lớp (VD: 12A6 -> lop-12, 10A2 -> lop-10, 6 -> lop-6).
-- Không ghi đè các lớp đã có grade_level_id và không khớp chuỗi số dài như năm 2026.

update public.classes
set grade_level_id = 'lop-' || substring(trim(name) from '(?:^|[^0-9])(1[0-2]|[1-9])(?:$|[^0-9])')
where (grade_level_id is null or trim(grade_level_id) = '')
  and name is not null
  and substring(trim(name) from '(?:^|[^0-9])(1[0-2]|[1-9])(?:$|[^0-9])') is not null;
