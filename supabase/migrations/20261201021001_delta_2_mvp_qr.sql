-- Delta 2 (MVP realineado): sello por QR del cliente, cumpleaños, promociones y canje por código.
-- Ref: docs/MVP-2-DIAS.md y docs/PLAN.md §4.5.
--
-- visits, redemptions y enrollments están vacías (0 filas en sellos-app al 2026-11-30), por eso
-- se pueden agregar columnas NOT NULL y endurecer CHECKs sin backfill.
-- Toda función nueva: SECURITY DEFINER (salvo el trigger de profiles), search_path fijo,
-- revoke de PUBLIC/anon y grant explícito (docs/configuracion-base-datos.md §11).
-- Pruebas a actualizar con esta migración: delta_1 (grant_stamp_nfc y one_stamp_per_day = true),
-- function_privileges, redemption_baseline y rls_isolation (sin select * sobre enrollments).

-- 1. businesses: tope de 1 sello por día, opcional --------------------------------------------
alter table public.businesses
  add column one_stamp_per_day boolean not null default false;

-- 2. enrollments.qr_token: token opaco, aleatorio y revocable ----------------------------------
-- 2 x gen_random_uuid() = 244 bits aleatorios, 64 hex. Nunca el user_id.
alter table public.enrollments
  add column qr_token text not null
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  add constraint enrollments_qr_token_key unique (qr_token);

-- El staff puede leer enrollments por RLS; el token no debe viajar por ahí. Se quita SELECT de
-- tabla y se concede solo sobre el resto de columnas. El cliente obtiene su token con get_my_card.
-- Consecuencia: `select *` sobre enrollments da 42501 para authenticated (hay que listar columnas).
revoke select on public.enrollments from anon, authenticated;
grant select (id, business_id, customer_id, created_at) on public.enrollments to authenticated;
-- El cliente no elige su token: solo puede insertar estas columnas (qr_token usa su default).
revoke insert on public.enrollments from anon, authenticated;
grant insert (business_id, customer_id) on public.enrollments to authenticated;

-- Crea (si hace falta) el enrollment del cliente y devuelve su tarjeta.
create function public.get_my_card(p_business_id uuid)
 returns table (card_enrollment_id uuid, card_qr_token text)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if not exists (select 1 from public.businesses b where b.id = p_business_id and b.status = 'active') then
    raise exception 'business not found';
  end if;

  insert into public.enrollments (business_id, customer_id)
  values (p_business_id, v_uid)
  on conflict (business_id, customer_id) do nothing;

  return query
    select e.id, e.qr_token from public.enrollments e
    where e.business_id = p_business_id and e.customer_id = v_uid;
end;
$function$;

-- Revoca el QR anterior (por ejemplo, si el cliente lo compartió).
create function public.rotate_qr_token(p_enrollment_id uuid)
 returns text
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_token text;
begin
  update public.enrollments e
    set qr_token = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
    where e.id = p_enrollment_id and e.customer_id = auth.uid()
    returning e.qr_token into v_token;

  if v_token is null then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  return v_token;
end;
$function$;

-- 3. profiles: cumpleaños bloqueado y consentimiento de marketing ------------------------------
alter table public.profiles
  add column birthdate date,
  add column marketing_opt_in boolean not null default false,
  add column marketing_opt_in_at timestamptz;

-- SECURITY INVOKER a propósito: current_user es el rol de la sesión (authenticated, service_role).
-- La fecha se captura una vez (null -> valor); después solo service_role (ARCO) puede cambiarla.
-- Menores de 18: sin marketing (bloqueado aquí, no solo en la UI).
create function public.guard_profile_changes()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
begin
  if new.birthdate is not null
     and (new.birthdate > current_date or new.birthdate < date '1900-01-01') then
    raise exception 'invalid birthdate' using errcode = '22023';
  end if;

  if tg_op = 'UPDATE'
     and old.birthdate is not null
     and new.birthdate is distinct from old.birthdate
     and current_user not in ('service_role', 'postgres', 'supabase_admin') then
    raise exception 'birthdate is locked' using errcode = '42501';
  end if;

  -- Menor de 18: nació después de (hoy - 18 años).
  if new.marketing_opt_in and new.birthdate is not null
     and new.birthdate > (current_date - interval '18 years')::date then
    raise exception 'marketing requires age 18+' using errcode = '22023';
  end if;

  -- marketing_opt_in_at = momento del último cambio de consentimiento (alta o revocación).
  if tg_op = 'INSERT' then
    new.marketing_opt_in_at := case when new.marketing_opt_in then now() end;
  elsif new.marketing_opt_in is distinct from old.marketing_opt_in then
    new.marketing_opt_in_at := now();
  else
    new.marketing_opt_in_at := old.marketing_opt_in_at;
  end if;

  return new;
end;
$function$;

create trigger profiles_guard_changes
  before insert or update on public.profiles
  for each row execute function public.guard_profile_changes();

-- 4. visits: método y quién otorgó el sello -----------------------------------------------------
-- method se calcula: con tag es NFC, sin tag es QR. Así grant_stamp_nfc y los insert existentes no
-- cambian y nadie puede declarar un método falso. tag y contador ya van juntos (delta 1).
alter table public.visits
  add column method text generated always as (case when tag_id is null then 'qr' else 'nfc' end) stored,
  add column granted_by uuid references auth.users (id) on delete set null;
-- granted_by lo exige la RPC del QR del cliente, no un check: on delete set null lo dejaría nulo.

create index visits_granted_by_idx on public.visits (granted_by);
-- Gancho para el recordatorio de "inactivos 7+ días" (notificaciones, después del corte).
create index visits_enrollment_created_idx on public.visits (enrollment_id, created_at desc);

-- 5. Tope de 1 sello por día: de índice único a regla por negocio -------------------------------
drop index public.visits_one_per_day;

-- Dispara DESPUÉS de visits_set_stamp_date (los triggers BEFORE corren en orden alfabético:
-- "visits_set_stamp_date" < "visits_stamp_limit"). Bloquea la fila del enrollment para que dos
-- sellos simultáneos se serialicen. Lanza el mismo 23505 / constraint 'visits_one_per_day' que el
-- índice anterior, así que grant_stamp_nfc (delta 1) sigue funcionando sin cambios.
create function public.enforce_one_stamp_per_day()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if new.status <> 'confirmed' then
    return new;
  end if;
  if not exists (
    select 1 from public.businesses b where b.id = new.business_id and b.one_stamp_per_day
  ) then
    return new;
  end if;

  perform 1 from public.enrollments e where e.id = new.enrollment_id for update;

  if exists (
    select 1 from public.visits v
    where v.enrollment_id = new.enrollment_id
      and v.stamp_date = new.stamp_date
      and v.status = 'confirmed'
      and v.id <> new.id
  ) then
    raise exception 'one stamp per day'
      using errcode = '23505', constraint = 'visits_one_per_day';
  end if;
  return new;
end;
$function$;

create trigger visits_stamp_limit
  before insert or update of status, stamp_date on public.visits
  for each row execute function public.enforce_one_stamp_per_day();

-- 6. grant_stamp: NFC pasa a grant_stamp_nfc (desactivado para v1, sin ruta que lo llame) -------
alter function public.grant_stamp(uuid, uuid) rename to grant_stamp_nfc;

-- grant_stamp por QR: lo llama el staff autenticado con el token que escaneó.
-- Un token inexistente y uno de otro negocio dan el mismo error, para no enumerar tokens.
create function public.grant_stamp(p_qr_token text, p_location_id uuid default null)
 returns table (
   stamp_result text, stamps_count integer, stamps_target integer, reward text,
   customer_first_name text, customer_phone_masked text)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_enrollment public.enrollments%rowtype;
  v_program public.stamp_programs%rowtype;
  v_location_id uuid;
  v_visit_id uuid;
  v_result text;
  v_constraint text;
  v_count integer;
  v_first_name text;
  v_phone text;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  select * into v_enrollment from public.enrollments e
    where e.qr_token = p_qr_token and length(p_qr_token) <= 128;
  if not found or not public.is_member_of(v_enrollment.business_id) then
    raise exception 'invalid qr token' using errcode = '42501';
  end if;

  select * into v_program from public.stamp_programs sp
    where sp.business_id = v_enrollment.business_id and sp.status = 'active';
  if not found then
    raise exception 'no active stamp program';
  end if;

  if p_location_id is null then
    select l.id into v_location_id from public.locations l
      where l.business_id = v_enrollment.business_id order by l.created_at limit 1;
  else
    select l.id into v_location_id from public.locations l
      where l.id = p_location_id and l.business_id = v_enrollment.business_id;
  end if;
  if v_location_id is null then
    raise exception 'location not found';
  end if;

  begin
    insert into public.visits (
      business_id, enrollment_id, location_id, stamp_program_id,
      granted_by, status, expires_at)
    values (
      v_enrollment.business_id, v_enrollment.id, v_location_id, v_program.id,
      v_uid, 'confirmed', now() + make_interval(days => v_program.stamp_ttl_days))
    returning id into v_visit_id;
    v_result := 'granted';
  exception when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint is distinct from 'visits_one_per_day' then
      raise;
    end if;
    v_result := 'already_today';
    v_visit_id := null;
  end;

  if v_result = 'granted' then
    update public.profiles set last_activity_at = now() where id = v_enrollment.customer_id;
  end if;

  -- Solo uuids y resultado: nada de teléfono, nombre ni token.
  insert into public.audit_log (actor, action, target_table, target_id, metadata)
  values (v_uid, 'grant_stamp', 'enrollments', v_enrollment.id,
    jsonb_build_object('business_id', v_enrollment.business_id, 'method', 'qr',
      'result', v_result, 'visit_id', v_visit_id));

  select count(*)::integer into v_count
    from public.visits v
    where v.enrollment_id = v_enrollment.id
      and v.status = 'confirmed'
      and v.redemption_id is null
      and v.expires_at > now();

  select p.first_name into v_first_name from public.profiles p where p.id = v_enrollment.customer_id;
  select u.phone into v_phone from auth.users u where u.id = v_enrollment.customer_id;

  return query select v_result, v_count, v_program.stamps_required, v_program.reward_description,
    v_first_name, case when v_phone is null then null else '•••• ' || right(v_phone, 4) end;
end;
$function$;

-- 7. redemptions: tipo (program | birthday) ------------------------------------------------------
-- El regalo de cumpleaños no consume sellos, así que no tiene programa.
alter table public.redemptions
  add column type text not null default 'program' check (type in ('program', 'birthday')),
  alter column stamp_program_id drop not null,
  add constraint redemptions_type_program check ((type = 'program') = (stamp_program_id is not null));

-- 8. Canje: se corrigen los defectos 1 a 3 de configuracion-base-datos.md §14 ---------------------
-- Cambian los nombres de salida (42702), pgcrypto se califica (42883) y el código es de 6 dígitos.
-- Ningún cliente llama estas funciones todavía, así que cambiar la firma no rompe nada.
drop function public.request_redemption(uuid);
drop function public.confirm_redemption(uuid, text);

create function public.request_redemption(p_enrollment_id uuid)
 returns table (out_redemption_id uuid, out_code text, out_expires_at timestamptz)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_enrollment public.enrollments%rowtype;
  v_program public.stamp_programs%rowtype;
  v_count integer;
  v_code text;
  v_redemption_id uuid;
  v_expires timestamptz := now() + interval '5 minutes';
begin
  select * into v_enrollment from public.enrollments e where e.id = p_enrollment_id for update;
  if not found then
    raise exception 'enrollment not found';
  end if;
  if v_enrollment.customer_id is distinct from auth.uid() then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  -- El código solo se muestra una vez: pedir otro cancela el anterior y libera sus sellos.
  update public.visits v set redemption_id = null
    where v.enrollment_id = p_enrollment_id
      and v.redemption_id in (
        select r.id from public.redemptions r
        where r.enrollment_id = p_enrollment_id and r.type = 'program'
          and r.status in ('pending', 'expired'));
  update public.redemptions r set status = 'expired'
    where r.enrollment_id = p_enrollment_id and r.type = 'program' and r.status = 'pending';

  select * into v_program from public.stamp_programs sp
    where sp.business_id = v_enrollment.business_id and sp.status = 'active';
  if not found then
    raise exception 'no active stamp program';
  end if;

  select count(*)::integer into v_count from public.visits v
    where v.enrollment_id = p_enrollment_id and v.status = 'confirmed'
      and v.redemption_id is null and v.expires_at > now();
  if v_count < v_program.stamps_required then
    raise exception 'not enough stamps: % of %', v_count, v_program.stamps_required;
  end if;

  v_code := lpad((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint
                  % 1000000)::text, 6, '0');

  insert into public.redemptions (
    business_id, enrollment_id, stamp_program_id, type, code_hash, status, expires_at)
  values (
    v_enrollment.business_id, p_enrollment_id, v_program.id, 'program',
    extensions.crypt(v_code, extensions.gen_salt('bf')), 'pending', v_expires)
  returning id into v_redemption_id;

  -- FIFO: los N sellos que vencen primero.
  update public.visits set redemption_id = v_redemption_id
    where id in (
      select v.id from public.visits v
      where v.enrollment_id = p_enrollment_id and v.status = 'confirmed'
        and v.redemption_id is null and v.expires_at > now()
      order by v.expires_at, v.created_at
      limit v_program.stamps_required
      for update);

  return query select v_redemption_id, v_code, v_expires;
end;
$function$;

-- El staff teclea los 6 dígitos. Las fallas devuelven resultado (no excepción) para que el
-- registro en audit_log sobreviva; 10 fallas en 10 minutos bloquean al usuario (anti fuerza bruta).
create function public.confirm_redemption_by_code(p_business_id uuid, p_code text)
 returns table (
   confirm_result text, confirm_type text, confirm_reward text, confirm_customer_first_name text)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_r public.redemptions%rowtype;
  v_failures integer;
  v_reward text;
  v_first_name text;
begin
  if v_uid is null or not public.is_member_of(p_business_id) then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  select count(*)::integer into v_failures from public.audit_log a
    where a.actor = v_uid and a.action = 'confirm_redemption_failed'
      and a.created_at > now() - interval '10 minutes';
  if v_failures >= 10 then
    return query select 'rate_limited'::text, null::text, null::text, null::text;
    return;
  end if;

  if p_code ~ '^[0-9]{6}$' then
    select r.* into v_r from public.redemptions r
      where r.business_id = p_business_id and r.status = 'pending' and r.expires_at > now()
        and r.code_hash = extensions.crypt(p_code, r.code_hash)
      order by r.created_at
      limit 1
      for update;
  end if;

  if v_r.id is null then
    insert into public.audit_log (actor, action, target_table, metadata)
    values (v_uid, 'confirm_redemption_failed', 'redemptions',
      jsonb_build_object('business_id', p_business_id));
    return query select 'invalid_or_expired'::text, null::text, null::text, null::text;
    return;
  end if;

  update public.redemptions
    set status = 'redeemed', redeemed_by = v_uid, redeemed_at = now()
    where id = v_r.id;

  select sp.reward_description into v_reward from public.stamp_programs sp
    where sp.id = v_r.stamp_program_id;
  select p.first_name into v_first_name from public.profiles p
    join public.enrollments e on e.customer_id = p.id where e.id = v_r.enrollment_id;
  update public.profiles set last_activity_at = now()
    where id = (select e.customer_id from public.enrollments e where e.id = v_r.enrollment_id);

  insert into public.audit_log (actor, action, target_table, target_id, metadata)
  values (v_uid, 'confirm_redemption', 'redemptions', v_r.id,
    jsonb_build_object('business_id', p_business_id, 'type', v_r.type));

  return query select 'redeemed'::text, v_r.type, v_reward, v_first_name;
end;
$function$;

-- 9. promotions ---------------------------------------------------------------------------------
create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 80),
  body text check (body is null or length(body) <= 280),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  constraint promotions_dates check (ends_at is null or ends_at > starts_at)
);

create index promotions_business_id_idx on public.promotions (business_id);
create index promotions_created_by_idx on public.promotions (created_by);

alter table public.promotions enable row level security;
revoke all on public.promotions from anon;

-- Una política por comando (no FOR ALL) y (select auth.uid()): evita los WARN de
-- multiple_permissive_policies y auth_rls_initplan que ya arrastra el baseline.
create policy promotions_select on public.promotions
  for select to authenticated using (
    is_member_of(business_id)
    or (
      active and starts_at <= now() and (ends_at is null or ends_at > now())
      and exists (
        select 1 from public.enrollments e
        where e.business_id = promotions.business_id and e.customer_id = (select auth.uid())
      )
    )
  );
create policy promotions_insert on public.promotions
  for insert to authenticated with check (is_manager_of(business_id));
create policy promotions_update on public.promotions
  for update to authenticated
  using (is_manager_of(business_id)) with check (is_manager_of(business_id));
create policy promotions_delete on public.promotions
  for delete to authenticated using (is_manager_of(business_id));

-- 10. Permisos de funciones ----------------------------------------------------------------------
revoke execute on function public.get_my_card(uuid) from public, anon;
grant execute on function public.get_my_card(uuid) to authenticated, service_role;

revoke execute on function public.rotate_qr_token(uuid) from public, anon;
grant execute on function public.rotate_qr_token(uuid) to authenticated, service_role;

revoke execute on function public.grant_stamp(text, uuid) from public, anon;
grant execute on function public.grant_stamp(text, uuid) to authenticated, service_role;

revoke execute on function public.request_redemption(uuid) from public, anon;
grant execute on function public.request_redemption(uuid) to authenticated, service_role;

revoke execute on function public.confirm_redemption_by_code(uuid, text) from public, anon;
grant execute on function public.confirm_redemption_by_code(uuid, text) to authenticated, service_role;

-- Funciones de trigger: nadie las llama directamente.
revoke execute on function public.guard_profile_changes() from public, anon, authenticated;
grant execute on function public.guard_profile_changes() to service_role;

revoke execute on function public.enforce_one_stamp_per_day() from public, anon, authenticated;
grant execute on function public.enforce_one_stamp_per_day() to service_role;

-- grant_stamp_nfc conserva los permisos de delta 1 (solo service_role): ALTER ... RENAME no los toca.
