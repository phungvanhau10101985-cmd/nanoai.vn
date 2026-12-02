-- Không tạo thêm auth.users dạng guest-trial-*@guest.nanoai.local.
-- Email đã có vẫn trả về id. Tài khoản mới phải là email thật (OTP).
-- Dùng thử khách vẫn đi cookie + guest_credit_trial_sessions, không mint user.

create or replace function public.nanoai_ensure_user_by_email(p_email text)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_id uuid;
  v_inst uuid;
  v_hash text;
  v_email text := lower(trim(p_email));
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'invalid_email';
  end if;

  select u.id into v_id from auth.users u where lower(u.email) = v_email limit 1;
  if v_id is not null then
    return v_id;
  end if;

  if v_email ~ '^guest-trial-[a-z0-9]+@guest\.nanoai\.local$' then
    raise exception 'guest_trial_signup_closed';
  end if;

  select i.id into v_inst from auth.instances i limit 1;
  if v_inst is null then
    raise exception 'auth.instances_empty';
  end if;

  v_id := gen_random_uuid();
  v_hash := crypt(encode(gen_random_bytes(24), 'hex'), gen_salt('bf'));

  insert into auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at
  ) values (
    v_inst,
    v_id,
    'authenticated',
    'authenticated',
    v_email,
    v_hash,
    now(),
    '{}',
    '{}',
    now(),
    now()
  );

  return v_id;
exception
  when unique_violation then
    select u.id into v_id from auth.users u where lower(u.email) = v_email limit 1;
    if v_id is null then
      raise;
    end if;
    return v_id;
end;
$$;
