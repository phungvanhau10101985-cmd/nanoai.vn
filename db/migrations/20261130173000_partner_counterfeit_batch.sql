-- Trạng thái batch kiểm hàng giả theo workspace. Không đụng job bản địa hóa.

alter table public.messaging_partner_image_localization_settings
  add column if not exists counterfeit_batch jsonb;

comment on column public.messaging_partner_image_localization_settings.counterfeit_batch is
  'Hàng đợi và batch Gemini đang kiểm logo hàng giả cho kho của workspace.';
