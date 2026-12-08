-- Delta 3 (S9 / CHUG-26): business_dashboard, business_customers y el interruptor one_stamp_per_day.
-- Datos sintéticos; todo se revierte con rollback.
-- ids fijos: usuarios 1x-2x, negocios 21 (A) y 22 (B), resto 3x-5x
begin;
select plan(31);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000011', 'cliente_1@test.invalid'),
  ('00000000-0000-0000-0000-000000000012', 'cliente_2@test.invalid'),
  ('00000000-0000-0000-0000-000000000013', 'staff_a@test.invalid'),
  ('00000000-0000-0000-0000-000000000014', 'manager_a@test.invalid'),
  ('00000000-0000-0000-0000-000000000015', 'owner_a@test.invalid'),
  ('00000000-0000-0000-0000-000000000016', 'owner_b@test.invalid'),
  ('00000000-0000-0000-0000-000000000017', 'cliente_3@test.invalid'),
  ('00000000-0000-0000-0000-000000000018', 'cliente_b@test.invalid'),
  ('00000000-0000-0000-0000-000000000019', 'cliente_4@test.invalid'),
  ('00000000-0000-0000-0000-000000000020', 'cliente_5@test.invalid'),
  ('00000000-0000-0000-0000-000000000023', 'cliente_6@test.invalid');
update auth.users set phone = '5512345678' where id = '00000000-0000-0000-0000-000000000011';
update auth.users set phone = '5598765432' where id = '00000000-0000-0000-0000-000000000012';

insert into public.businesses (id, name, slug) values
  ('00000000-0000-0000-0000-000000000021', 'Negocio A', 'negocio-a'),
  ('00000000-0000-0000-0000-000000000022', 'Negocio B', 'negocio-b');
insert into public.business_members (business_id, user_id, role) values
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000013', 'staff'),
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000014', 'manager'),
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000015', 'owner'),
  ('00000000-0000-0000-0000-000000000022', '00000000-0000-0000-0000-000000000016', 'owner');
insert into public.locations (id, business_id, name) values
  ('00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000021', 'Sucursal A'),
  ('00000000-0000-0000-0000-000000000036', '00000000-0000-0000-0000-000000000022', 'Sucursal B');
insert into public.stamp_programs (id, business_id, stamps_required, stamp_ttl_days, reward_description) values
  ('00000000-0000-0000-0000-000000000033', '00000000-0000-0000-0000-000000000021', 3, 90, 'Café gratis'),
  ('00000000-0000-0000-0000-000000000039', '00000000-0000-0000-0000-000000000022', 3, 90, 'Postre gratis');
insert into public.nfc_tags (id, uid, business_id, location_id, key_ref) values
  ('00000000-0000-0000-0000-000000000032', '04AABBCCDDEE90', '00000000-0000-0000-0000-000000000021',
   '00000000-0000-0000-0000-000000000031', 'v1');

-- Nombre y cumpleaños (hoy en America/Mexico_City): cliente 1 = el día antes de cumplir 18 (menor),
-- 2 = cumple 18 hoy, 3 = sin fecha, 4 = 25 años, 6 = 35 años, 5 = 45 años.
update public.profiles set first_name = 'Ana' where id = '00000000-0000-0000-0000-000000000011';
update public.profiles set birthdate =
  ((now() at time zone 'America/Mexico_City')::date - interval '18 years')::date + 1
  where id = '00000000-0000-0000-0000-000000000011';
update public.profiles set birthdate =
  ((now() at time zone 'America/Mexico_City')::date - interval '18 years')::date
  where id = '00000000-0000-0000-0000-000000000012';
update public.profiles set birthdate =
  ((now() at time zone 'America/Mexico_City')::date - interval '25 years')::date
  where id = '00000000-0000-0000-0000-000000000019';
update public.profiles set birthdate =
  ((now() at time zone 'America/Mexico_City')::date - interval '45 years')::date
  where id = '00000000-0000-0000-0000-000000000020';
update public.profiles set birthdate =
  ((now() at time zone 'America/Mexico_City')::date - interval '35 years')::date
  where id = '00000000-0000-0000-0000-000000000023';

insert into public.enrollments (id, business_id, customer_id, created_at) values
  ('00000000-0000-0000-0000-000000000041', '00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000011', now() - interval '60 days'),
  ('00000000-0000-0000-0000-000000000042', '00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000012', now() - interval '50 days'),
  ('00000000-0000-0000-0000-000000000043', '00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000017', now() - interval '45 days'),
  ('00000000-0000-0000-0000-000000000044', '00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000019', now() - interval '40 days'),
  ('00000000-0000-0000-0000-000000000045', '00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000020', now() - interval '1 day'),
  ('00000000-0000-0000-0000-000000000046', '00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000023', now() - interval '2 days'),
  ('00000000-0000-0000-0000-000000000047', '00000000-0000-0000-0000-000000000022', '00000000-0000-0000-0000-000000000018', now() - interval '3 days');

-- Canjes: uno canjeado y uno pendiente en A; uno canjeado en B (no debe contar en A).
insert into public.redemptions (id, business_id, enrollment_id, stamp_program_id, code_hash, status, expires_at) values
  ('00000000-0000-0000-0000-000000000051', '00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000041',
   '00000000-0000-0000-0000-000000000033', 'x', 'redeemed', now() + interval '1 day'),
  ('00000000-0000-0000-0000-000000000052', '00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000042',
   '00000000-0000-0000-0000-000000000033', 'x', 'pending', now() + interval '1 day'),
  ('00000000-0000-0000-0000-000000000053', '00000000-0000-0000-0000-000000000022', '00000000-0000-0000-0000-000000000047',
   '00000000-0000-0000-0000-000000000039', 'x', 'redeemed', now() + interval '1 day');

-- Visitas de A (one_stamp_per_day = false: caben varias por día).
insert into public.visits (business_id, enrollment_id, location_id, stamp_program_id, status, created_at, expires_at, redemption_id) values
  -- cliente 1: 2 activas (ayer y antier), 1 consumida en un canje, 1 anulada
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000041', '00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000033', 'confirmed', now() - interval '1 day', now() + interval '30 days', null),
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000041', '00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000033', 'confirmed', now() - interval '2 days', now() + interval '30 days', null),
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000041', '00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000033', 'confirmed', now() - interval '10 days', now() + interval '30 days', '00000000-0000-0000-0000-000000000051'),
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000041', '00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000033', 'voided', now() - interval '1 hour', now() + interval '30 days', null),
  -- cliente 2: una por QR hace 3 días, amarrada al canje pendiente (sigue vigente, como en la tarjeta); la otra por NFC (con tag) hace 20 días
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000042', '00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000033', 'confirmed', now() - interval '3 days', now() + interval '30 days', '00000000-0000-0000-0000-000000000052'),
  -- cliente 3: una de hace 40 días (fuera de los 30)
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000043', '00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000033', 'confirmed', now() - interval '40 days', now() + interval '30 days', null),
  -- cliente 4: una de hace 5 días, ya vencida
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000044', '00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000033', 'confirmed', now() - interval '5 days', now() - interval '1 day', null);
insert into public.visits (business_id, enrollment_id, location_id, tag_id, sdm_counter, stamp_program_id, status, created_at, expires_at) values
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000042', '00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000032', 1, '00000000-0000-0000-0000-000000000033', 'confirmed', now() - interval '20 days', now() + interval '30 days');
-- Visitas de B (no deben contar en A).
insert into public.visits (business_id, enrollment_id, location_id, stamp_program_id, status, created_at, expires_at) values
  ('00000000-0000-0000-0000-000000000022', '00000000-0000-0000-0000-000000000047', '00000000-0000-0000-0000-000000000036', '00000000-0000-0000-0000-000000000039', 'confirmed', now() - interval '1 day', now() + interval '30 days'),
  ('00000000-0000-0000-0000-000000000022', '00000000-0000-0000-0000-000000000047', '00000000-0000-0000-0000-000000000036', '00000000-0000-0000-0000-000000000039', 'confirmed', now() - interval '2 days', now() + interval '30 days');

-- Dueño de A: business_dashboard -----------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000015', true);
select is((select count(*)::int from public.business_dashboard('00000000-0000-0000-0000-000000000021')), 1,
  'el dueño recibe exactamente 1 fila del dashboard');
select is((select to_jsonb(d) from public.business_dashboard('00000000-0000-0000-0000-000000000021') d),
  '{"customers_total":6,"visits_7d":4,"visits_30d":6,"visits_qr_30d":5,"visits_nfc_30d":1,
    "active_stamps":5,"redemptions_redeemed":1,"returning_customers_30d":2,
    "age_under_18":1,"age_18_24":1,"age_25_34":1,"age_35_44":1,"age_45_plus":1,"age_unknown":1}'::jsonb,
  'las cifras del dashboard coinciden con el fixture (sin visitas anuladas, vencidas, consumidas ni de B)');
select is((select count(*)::int
             from (select to_jsonb(d) as j from public.business_dashboard('00000000-0000-0000-0000-000000000021') d) t,
                  jsonb_object_keys(t.j) as k(key)
            where k.key in ('customer_id', 'birthdate', 'email', 'qr_token', 'age', 'phone')),
  0, 'el dashboard no expone cumpleaños, edad individual, correo, token ni customer_id');

-- business_customers ---------------------------------------------------------------------------------------
select is((select count(*)::int from public.business_customers('00000000-0000-0000-0000-000000000021')), 6,
  'business_customers devuelve los 6 clientes de A');
select is((select array_agg(c.enrollment_id)
             from public.business_customers('00000000-0000-0000-0000-000000000021') c),
  array['00000000-0000-0000-0000-000000000041', '00000000-0000-0000-0000-000000000042',
        '00000000-0000-0000-0000-000000000044', '00000000-0000-0000-0000-000000000043',
        '00000000-0000-0000-0000-000000000045', '00000000-0000-0000-0000-000000000046']::uuid[],
  'orden: última visita confirmada primero; sin visitas al final, el más reciente inscrito antes');
select is((select jsonb_build_object('first_name', c.first_name, 'phone', c.phone,
                                     'visits_total', c.visits_total, 'active_stamps', c.active_stamps)
             from public.business_customers('00000000-0000-0000-0000-000000000021') c
            where c.enrollment_id = '00000000-0000-0000-0000-000000000041'),
  '{"first_name":"Ana","phone":"5512345678","visits_total":3,"active_stamps":2}'::jsonb,
  'el dueño ve el teléfono completo; visitas totales y sellos activos correctos (la anulada no cuenta)');
select is((select c.last_visit_at from public.business_customers('00000000-0000-0000-0000-000000000021') c
            where c.enrollment_id = '00000000-0000-0000-0000-000000000041'),
  now() - interval '1 day', 'last_visit_at ignora la visita anulada más reciente');
select is((select c.last_visit_at from public.business_customers('00000000-0000-0000-0000-000000000021') c
            where c.enrollment_id = '00000000-0000-0000-0000-000000000045'),
  null::timestamptz, 'un cliente sin visitas tiene last_visit_at nulo');
select is((select count(*)::int
             from (select to_jsonb(c) as j
                     from public.business_customers('00000000-0000-0000-0000-000000000021') c limit 1) t,
                  jsonb_object_keys(t.j) as k(key)
            where k.key in ('customer_id', 'birthdate', 'email', 'qr_token', 'age')),
  0, 'business_customers no expone customer_id, cumpleaños, correo ni token');
select is((select count(*)::int from public.business_customers('00000000-0000-0000-0000-000000000021') c
            where c.enrollment_id = '00000000-0000-0000-0000-000000000047'),
  0, 'ningún cliente de B aparece en la lista de A');

-- Gerente de A -------------------------------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000014', true);
select lives_ok($$select * from public.business_dashboard('00000000-0000-0000-0000-000000000021')$$,
  'el gerente ejecuta business_dashboard');
select lives_ok($$select * from public.business_customers('00000000-0000-0000-0000-000000000021')$$,
  'el gerente ejecuta business_customers');

-- Staff (caja) de A -------------------------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000013', true);
select throws_ok($$select * from public.business_dashboard('00000000-0000-0000-0000-000000000021')$$,
  '42501', 'forbidden', 'el staff no ejecuta business_dashboard');
select throws_ok($$select * from public.business_customers('00000000-0000-0000-0000-000000000021')$$,
  '42501', 'forbidden', 'el staff no ejecuta business_customers');

-- Dueño de B sobre A --------------------------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000016', true);
select throws_ok($$select * from public.business_dashboard('00000000-0000-0000-0000-000000000021')$$,
  '42501', 'forbidden', 'el dueño de B no ve el dashboard de A');
select throws_ok($$select * from public.business_customers('00000000-0000-0000-0000-000000000021')$$,
  '42501', 'forbidden', 'el dueño de B no ve los clientes de A');
select is((select array_agg(c.enrollment_id) from public.business_customers('00000000-0000-0000-0000-000000000022') c),
  array['00000000-0000-0000-0000-000000000047']::uuid[], 'el dueño de B solo ve a sus propios clientes');

-- Cliente inscrito en A -------------------------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
select throws_ok($$select * from public.business_dashboard('00000000-0000-0000-0000-000000000021')$$,
  '42501', 'forbidden', 'un cliente no ve el dashboard');
select throws_ok($$select * from public.business_customers('00000000-0000-0000-0000-000000000021')$$,
  '42501', 'forbidden', 'un cliente no ve la lista de clientes');

-- Sin sesión ----------------------------------------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', '', true);
select throws_ok($$select * from public.business_dashboard('00000000-0000-0000-0000-000000000021')$$,
  '42501', 'not authenticated', 'sin sesión no hay dashboard');
select throws_ok($$select * from public.business_customers('00000000-0000-0000-0000-000000000021')$$,
  '42501', 'not authenticated', 'sin sesión no hay lista de clientes');
reset role;

-- anon -------------------------------------------------------------------------------------------------------------------
select is(has_function_privilege('anon', 'public.business_dashboard(uuid)', 'execute'), false,
  'anon no ejecuta business_dashboard');
select is(has_function_privilege('anon', 'public.business_customers(uuid)', 'execute'), false,
  'anon no ejecuta business_customers');

-- Interruptor one_stamp_per_day (CHUG-50): solo dueño y gerente del negocio lo cambian -----------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000013', true);
select lives_ok(
  $$update public.businesses set one_stamp_per_day = true where id = '00000000-0000-0000-0000-000000000021'$$,
  'el staff intenta cambiar el tope diario (RLS: 0 filas, sin error)');
reset role;
select is((select one_stamp_per_day from public.businesses where id = '00000000-0000-0000-0000-000000000021'),
  false, 'el staff no cambió one_stamp_per_day');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000016', true);
select lives_ok(
  $$update public.businesses set one_stamp_per_day = true where id = '00000000-0000-0000-0000-000000000021'$$,
  'el dueño de B intenta cambiar el tope de A (RLS: 0 filas, sin error)');
reset role;
select is((select one_stamp_per_day from public.businesses where id = '00000000-0000-0000-0000-000000000021'),
  false, 'el dueño de B no cambió one_stamp_per_day de A');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000014', true);
select lives_ok(
  $$update public.businesses set one_stamp_per_day = true where id = '00000000-0000-0000-0000-000000000021'$$,
  'el gerente cambia el tope diario');
reset role;
select is((select one_stamp_per_day from public.businesses where id = '00000000-0000-0000-0000-000000000021'),
  true, 'one_stamp_per_day quedó en true tras el cambio del gerente');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000015', true);
select lives_ok(
  $$update public.businesses set one_stamp_per_day = false where id = '00000000-0000-0000-0000-000000000021'$$,
  'el dueño cambia el tope diario');
reset role;
select is((select one_stamp_per_day from public.businesses where id = '00000000-0000-0000-0000-000000000021'),
  false, 'one_stamp_per_day quedó en false tras el cambio del dueño');

select * from finish();
rollback;
