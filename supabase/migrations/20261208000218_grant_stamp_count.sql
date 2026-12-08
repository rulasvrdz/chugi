-- grant_stamp (S7, CHUG-49): el conteo que ve la caja debe coincidir con el de la tarjeta.
-- Antes contaba solo los sellos libres, así que tras pedir un código de canje la caja
-- mostraba menos sellos que el cliente. Misma firma: no cambian los tipos.
create or replace function public.grant_stamp(p_qr_token text, p_location_id uuid default null)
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

  -- Sellos disponibles: libres, o amarrados a un canje que no se consumió (pending o expired).
  -- Es la misma regla que muestra la tarjeta del cliente (src/lib/card/stamps.ts).
  select count(*)::integer into v_count
    from public.visits v
    left join public.redemptions r on r.id = v.redemption_id
    where v.enrollment_id = v_enrollment.id
      and v.status = 'confirmed'
      and v.expires_at > now()
      and (v.redemption_id is null or r.status <> 'redeemed');

  select p.first_name into v_first_name from public.profiles p where p.id = v_enrollment.customer_id;
  select u.phone into v_phone from auth.users u where u.id = v_enrollment.customer_id;

  return query select v_result, v_count, v_program.stamps_required, v_program.reward_description,
    v_first_name, case when v_phone is null then null else '•••• ' || right(v_phone, 4) end;
end;
$function$;

revoke execute on function public.grant_stamp(text, uuid) from public, anon;
grant execute on function public.grant_stamp(text, uuid) to authenticated, service_role;
