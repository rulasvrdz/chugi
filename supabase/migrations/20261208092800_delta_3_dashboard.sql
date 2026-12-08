-- Delta 3 (S9 / CHUG-26): dashboard del dueño.
-- Ref: docs/MVP-2-DIAS.md S9 y §2 (el dueño y el gerente ven el teléfono completo; el staff, nunca).
--
-- Dos funciones de solo lectura para el panel: métricas agregadas del negocio y lista de clientes.
-- Por qué funciones y no consultas directas: el teléfono vive en auth.users y la edad sale de
-- profiles.birthdate, que el cliente no comparte con nadie. Aquí se calcula todo en la base y solo
-- salen conteos por rango de edad: ninguna función devuelve birthdate, edad individual, correo,
-- qr_token ni customer_id.
-- SECURITY DEFINER, search_path fijo, STABLE; la primera línea valida la sesión y la segunda que el
-- llamador sea dueño o gerente (is_manager_of) del negocio. Staff, clientes y dueños de otro negocio
-- reciben 42501. Los mensajes de error no llevan datos personales.
-- Permisos: revoke de PUBLIC/anon y grant explícito a authenticated (docs/configuracion-base-datos.md §11).
-- No cambia tablas ni políticas. El interruptor one_stamp_per_day (CHUG-50) ya se actualiza con la
-- política businesses_update_managers; se prueba en delta_3.test.sql.

-- 1. Métricas del negocio: siempre exactamente 1 fila ------------------------------------------------
create function public.business_dashboard(p_business_id uuid)
 returns table (
   customers_total integer,
   visits_7d integer,
   visits_30d integer,
   visits_qr_30d integer,
   visits_nfc_30d integer,
   active_stamps integer,
   redemptions_redeemed integer,
   returning_customers_30d integer,
   age_under_18 integer,
   age_18_24 integer,
   age_25_34 integer,
   age_35_44 integer,
   age_45_plus integer,
   age_unknown integer)
 language plpgsql
 stable
 security definer
 set search_path to 'public'
as $function$
#variable_conflict use_column
declare
  -- Hoy en la zona del piloto; los rangos de edad se calculan como en guard_profile_changes
  -- (comparar contra hoy - N años, sin age()).
  v_today date := (now() at time zone 'America/Mexico_City')::date;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if not public.is_manager_of(p_business_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  select
    (select count(*) from public.enrollments e
      where e.business_id = p_business_id)::integer,
    (select count(*) from public.visits v
      where v.business_id = p_business_id and v.status = 'confirmed'
        and v.created_at >= now() - interval '7 days')::integer,
    (select count(*) from public.visits v
      where v.business_id = p_business_id and v.status = 'confirmed'
        and v.created_at >= now() - interval '30 days')::integer,
    (select count(*) from public.visits v
      where v.business_id = p_business_id and v.status = 'confirmed'
        and v.created_at >= now() - interval '30 days' and v.method = 'qr')::integer,
    (select count(*) from public.visits v
      where v.business_id = p_business_id and v.status = 'confirmed'
        and v.created_at >= now() - interval '30 days' and v.method = 'nfc')::integer,
    -- Sellos vigentes: misma regla que grant_stamp y la tarjeta (libres, o amarrados a un canje
    -- que no se consumió: pending o expired).
    (select count(*) from public.visits v
      left join public.redemptions r on r.id = v.redemption_id
      where v.business_id = p_business_id and v.status = 'confirmed' and v.expires_at > now()
        and (v.redemption_id is null or r.status <> 'redeemed'))::integer,
    (select count(*) from public.redemptions r
      where r.business_id = p_business_id and r.status = 'redeemed')::integer,
    (select count(*) from (
        select v.enrollment_id from public.visits v
        where v.business_id = p_business_id and v.status = 'confirmed'
          and v.created_at >= now() - interval '30 days'
        group by v.enrollment_id
        having count(*) >= 2) r)::integer,
    a.age_under_18, a.age_18_24, a.age_25_34, a.age_35_44, a.age_45_plus, a.age_unknown
  from (
    select
      (count(*) filter (where p.birthdate > (v_today - interval '18 years')::date))::integer
        as age_under_18,
      (count(*) filter (where p.birthdate <= (v_today - interval '18 years')::date
                          and p.birthdate > (v_today - interval '25 years')::date))::integer
        as age_18_24,
      (count(*) filter (where p.birthdate <= (v_today - interval '25 years')::date
                          and p.birthdate > (v_today - interval '35 years')::date))::integer
        as age_25_34,
      (count(*) filter (where p.birthdate <= (v_today - interval '35 years')::date
                          and p.birthdate > (v_today - interval '45 years')::date))::integer
        as age_35_44,
      (count(*) filter (where p.birthdate <= (v_today - interval '45 years')::date))::integer
        as age_45_plus,
      (count(*) filter (where p.birthdate is null))::integer
        as age_unknown
    from public.enrollments e
    left join public.profiles p on p.id = e.customer_id
    where e.business_id = p_business_id
  ) a;
end;
$function$;

-- 2. Lista de clientes (hasta 500), con teléfono completo solo para dueño y gerente -------------------
create function public.business_customers(p_business_id uuid)
 returns table (
   enrollment_id uuid,
   first_name text,
   phone text,
   visits_total integer,
   active_stamps integer,
   last_visit_at timestamptz,
   enrolled_at timestamptz)
 language plpgsql
 stable
 security definer
 set search_path to 'public'
as $function$
#variable_conflict use_column
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if not public.is_manager_of(p_business_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  select
    e.id,
    p.first_name,
    u.phone::text,
    coalesce(s.total, 0)::integer,
    coalesce(s.active, 0)::integer,
    s.last_visit,
    e.created_at
  from public.enrollments e
  left join public.profiles p on p.id = e.customer_id
  left join auth.users u on u.id = e.customer_id
  left join lateral (
    select
      count(*) as total,
      count(*) filter (
        where v.expires_at > now() and (v.redemption_id is null or r.status <> 'redeemed')
      ) as active,
      max(v.created_at) as last_visit
    from public.visits v
    left join public.redemptions r on r.id = v.redemption_id
    where v.enrollment_id = e.id and v.status = 'confirmed'
  ) s on true
  where e.business_id = p_business_id
  order by s.last_visit desc nulls last, e.created_at desc
  limit 500;
end;
$function$;

-- 3. Permisos ------------------------------------------------------------------------------------------
revoke execute on function public.business_dashboard(uuid) from public;
revoke execute on function public.business_dashboard(uuid) from anon;
grant execute on function public.business_dashboard(uuid) to authenticated;

revoke execute on function public.business_customers(uuid) from public;
revoke execute on function public.business_customers(uuid) from anon;
grant execute on function public.business_customers(uuid) to authenticated;
