-- Delta 2 (CHUG-47): QR del cliente, tope diario opcional, cumpleaños, marketing y promociones.
-- Datos sintéticos; todo se revierte con rollback.
-- ids fijos: usuarios 1x, negocios 2x, resto 3x, promociones 6x
begin;
select plan(52);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000011', 'cliente_a@test.invalid'),
  ('00000000-0000-0000-0000-000000000012', 'cliente_b@test.invalid'),
  ('00000000-0000-0000-0000-000000000013', 'staff_x@test.invalid'),
  ('00000000-0000-0000-0000-000000000014', 'manager_x@test.invalid'),
  ('00000000-0000-0000-0000-000000000015', 'staff_y@test.invalid'),
  ('00000000-0000-0000-0000-000000000016', 'cliente_c@test.invalid');
update auth.users set phone = '5512345678' where id = '00000000-0000-0000-0000-000000000011';

insert into public.businesses (id, name, slug) values
  ('00000000-0000-0000-0000-000000000021', 'Negocio X', 'negocio-x'),
  ('00000000-0000-0000-0000-000000000022', 'Negocio Y', 'negocio-y');
insert into public.business_members (business_id, user_id, role) values
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000013', 'staff'),
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000014', 'manager'),
  ('00000000-0000-0000-0000-000000000022', '00000000-0000-0000-0000-000000000015', 'staff');
insert into public.locations (id, business_id, name) values
  ('00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000021', 'Sucursal X');
insert into public.stamp_programs (id, business_id, stamps_required, stamp_ttl_days, reward_description) values
  ('00000000-0000-0000-0000-000000000033', '00000000-0000-0000-0000-000000000021', 3, 90, 'Café gratis');

-- Esquema -------------------------------------------------------------------------------
select has_column('public', 'enrollments', 'qr_token', 'enrollments.qr_token existe');
select has_column('public', 'businesses', 'one_stamp_per_day', 'businesses.one_stamp_per_day existe');
select has_column('public', 'profiles', 'birthdate', 'profiles.birthdate existe');
select col_default_is('public', 'businesses', 'one_stamp_per_day', 'false', 'varios sellos por día por defecto');

-- get_my_card ---------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
create temp table card_a as select * from public.get_my_card('00000000-0000-0000-0000-000000000021');
grant select on card_a to authenticated;
select is((select count(*)::int from card_a), 1, 'get_my_card crea el enrollment y devuelve la tarjeta');
select matches((select card_qr_token from card_a), '^[0-9a-f]{64}$', 'el qr_token es opaco: 64 caracteres hex');
select is((select card_qr_token from public.get_my_card('00000000-0000-0000-0000-000000000021')),
  (select card_qr_token from card_a), 'get_my_card es idempotente: el mismo token');
select isnt((select card_qr_token from card_a), '00000000-0000-0000-0000-000000000011',
  'el token no es el user_id');

set local role authenticated;
select throws_ok($$select * from public.enrollments$$, '42501', null,
  'el cliente no puede hacer select * sobre enrollments (qr_token protegido)');
select lives_ok($$select id, business_id, customer_id from public.enrollments$$,
  'el cliente sí lee las columnas que no son el token');
select throws_ok(
  $$insert into public.enrollments (business_id, customer_id, qr_token)
    values ('00000000-0000-0000-0000-000000000022', '00000000-0000-0000-0000-000000000011', 'mio')$$,
  '42501', null, 'el cliente no puede elegir su propio qr_token al insertar');
select lives_ok(
  $$update public.enrollments set qr_token = 'mio' where customer_id = '00000000-0000-0000-0000-000000000011'$$,
  'update del token: sin política de UPDATE, no cambia nada');
reset role;
select is((select qr_token from public.enrollments where customer_id = '00000000-0000-0000-0000-000000000011'),
  (select card_qr_token from card_a), 'el token del cliente no cambió');

set local role anon;
select throws_ok($$select * from public.get_my_card('00000000-0000-0000-0000-000000000021')$$,
  '42501', null, 'anon no ejecuta get_my_card');
reset role;

-- grant_stamp (QR del cliente) ----------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000013', true);
select is((select stamp_result from public.grant_stamp((select card_qr_token from card_a))),
  'granted', 'el staff otorga el primer sello');
select is((select stamp_result from public.grant_stamp((select card_qr_token from card_a))),
  'granted', 'con el tope apagado, un segundo sello el mismo día también se otorga');
select is((select customer_phone_masked from public.grant_stamp((select card_qr_token from card_a))),
  '•••• 5678', 'el staff ve el teléfono enmascarado');
reset role;
select is((select count(*)::int from public.visits
            where enrollment_id = (select card_enrollment_id from card_a)
              and method = 'qr' and granted_by = '00000000-0000-0000-0000-000000000013'
              and tag_id is null and sdm_counter is null),
  3, 'los sellos quedan con method=qr y granted_by=staff');
select is((select count(*)::int from public.audit_log
            where action = 'grant_stamp' and actor = '00000000-0000-0000-0000-000000000013'),
  3, 'cada sello escribe en audit_log');
select is((select count(*)::int from public.audit_log
            where metadata::text like '%' || (select card_qr_token from card_a) || '%'
               or metadata::text like '%5678%'),
  0, 'audit_log no guarda el token ni el teléfono');

update public.businesses set one_stamp_per_day = true
  where id = '00000000-0000-0000-0000-000000000021';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000013', true);
select is((select stamp_result from public.grant_stamp((select card_qr_token from card_a))),
  'already_today', 'con el tope encendido, el segundo del día es already_today');
reset role;
select is((select count(*)::int from public.visits
            where enrollment_id = (select card_enrollment_id from card_a)),
  3, 'already_today no inserta un sello');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000015', true);
select throws_ok($$select * from public.grant_stamp((select card_qr_token from card_a))$$,
  '42501', 'invalid qr token', 'staff de otro negocio: invalid qr token');
select throws_ok($$select * from public.grant_stamp('no-existe')$$,
  '42501', 'invalid qr token', 'token inexistente: el mismo error (no enumera tokens)');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
select throws_ok($$select * from public.grant_stamp((select card_qr_token from card_a))$$,
  '42501', 'invalid qr token', 'el propio cliente no puede otorgarse sellos');
select set_config('request.jwt.claim.sub', '', true);
select throws_ok($$select * from public.grant_stamp((select card_qr_token from card_a))$$,
  '42501', 'not authenticated', 'sin sesión no se otorga');
reset role;
set local role anon;
select throws_ok($$select * from public.grant_stamp('x')$$, '42501', null, 'anon no ejecuta grant_stamp');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
select throws_ok(
  $$insert into public.visits (business_id, enrollment_id, location_id, stamp_program_id, expires_at, created_at)
    values ('00000000-0000-0000-0000-000000000021', (select card_enrollment_id from card_a),
            '00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000033', '2027-01-01',
            '2026-01-01')$$,
  '42501', null, 'el cliente no puede insertar visits directamente');
reset role;

-- rotate_qr_token -----------------------------------------------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000012', true);
create temp table card_b as select * from public.get_my_card('00000000-0000-0000-0000-000000000021');
set local role authenticated;
select throws_ok(
  $$select public.rotate_qr_token((select card_enrollment_id from card_a))$$,
  '42501', 'not authorized', 'otro cliente no puede rotar mi token');
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
create temp table new_tok as select public.rotate_qr_token((select card_enrollment_id from card_a)) as tok;
grant select on new_tok to authenticated;
select isnt((select tok from new_tok), (select card_qr_token from card_a), 'rotate_qr_token devuelve un token nuevo');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000013', true);
select throws_ok($$select * from public.grant_stamp((select card_qr_token from card_a))$$,
  '42501', 'invalid qr token', 'el token anterior deja de funcionar');
select is((select stamp_result from public.grant_stamp((select tok from new_tok))),
  'already_today', 'el token nuevo funciona');
reset role;

-- birthdate y marketing -----------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
select lives_ok($$update public.profiles set birthdate = '2000-05-17' where id = '00000000-0000-0000-0000-000000000011'$$,
  'el cliente captura su cumpleaños una vez');
select throws_ok($$update public.profiles set birthdate = '2001-01-01' where id = '00000000-0000-0000-0000-000000000011'$$,
  '42501', 'birthdate is locked', 'el cliente no puede cambiar su cumpleaños');
select lives_ok($$update public.profiles set marketing_opt_in = true where id = '00000000-0000-0000-0000-000000000011'$$,
  'un adulto puede activar el marketing');
select isnt((select marketing_opt_in_at from public.profiles where id = '00000000-0000-0000-0000-000000000011'),
  null, 'marketing_opt_in_at se llena solo al dar el consentimiento');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000012', true);
select throws_ok($$update public.profiles set birthdate = current_date + 1 where id = '00000000-0000-0000-0000-000000000012'$$,
  '22023', 'invalid birthdate', 'no se acepta una fecha futura');
select throws_ok(
  $$update public.profiles set birthdate = (current_date - interval '10 years')::date, marketing_opt_in = true
    where id = '00000000-0000-0000-0000-000000000012'$$,
  '22023', 'marketing requires age 18+', 'un menor no puede activar el marketing');
select throws_ok(
  $$update public.profiles set birthdate = (current_date - interval '18 years' + interval '1 day')::date,
      marketing_opt_in = true where id = '00000000-0000-0000-0000-000000000012'$$,
  '22023', 'marketing requires age 18+', 'el día antes de cumplir 18 todavía es menor');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000016', true);
select lives_ok(
  $$update public.profiles set birthdate = (current_date - interval '18 years')::date, marketing_opt_in = true
    where id = '00000000-0000-0000-0000-000000000016'$$,
  'el día que cumple 18 ya es adulto');
reset role;
set local role service_role;
select lives_ok($$update public.profiles set birthdate = '1999-01-01' where id = '00000000-0000-0000-0000-000000000011'$$,
  'service_role sí puede corregir el cumpleaños (ARCO)');
reset role;

-- promotions ----------------------------------------------------------------------------
insert into public.promotions (id, business_id, title, starts_at, ends_at, active) values
  ('00000000-0000-0000-0000-000000000061', '00000000-0000-0000-0000-000000000021', 'Vigente', now() - interval '1 day', null, true),
  ('00000000-0000-0000-0000-000000000062', '00000000-0000-0000-0000-000000000021', 'Pausada', now() - interval '1 day', null, false),
  ('00000000-0000-0000-0000-000000000063', '00000000-0000-0000-0000-000000000021', 'Vencida', now() - interval '2 days', now() - interval '1 day', true),
  ('00000000-0000-0000-0000-000000000064', '00000000-0000-0000-0000-000000000022', 'Otro negocio', now() - interval '1 day', null, true);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
select is((select array_agg(title) from public.promotions), array['Vigente'],
  'el cliente enrolado ve solo las promociones vigentes de su negocio');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000016', true);
select is((select count(*)::int from public.promotions), 0, 'un cliente no enrolado no ve promociones');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000013', true);
select is((select count(*)::int from public.promotions), 3, 'el staff lee todas las promociones de su negocio');
select throws_ok(
  $$insert into public.promotions (business_id, title) values ('00000000-0000-0000-0000-000000000021', 'Nueva')$$,
  '42501', null, 'el staff no puede crear promociones');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000014', true);
select lives_ok(
  $$insert into public.promotions (business_id, title) values ('00000000-0000-0000-0000-000000000021', 'Nueva')$$,
  'el gerente crea promociones');
select lives_ok(
  $$update public.promotions set active = false where id = '00000000-0000-0000-0000-000000000061'$$,
  'el gerente pausa una promoción');
select is((select active from public.promotions where id = '00000000-0000-0000-0000-000000000061'), false,
  'la promoción quedó pausada');
select throws_ok(
  $$insert into public.promotions (business_id, title) values ('00000000-0000-0000-0000-000000000022', 'Ajena')$$,
  '42501', null, 'el gerente no crea promociones en otro negocio');
select throws_ok(
  $$insert into public.promotions (business_id, title, starts_at, ends_at)
    values ('00000000-0000-0000-0000-000000000021', 'Mal', now(), now() - interval '1 day')$$,
  '23514', null, 'ends_at debe ser posterior a starts_at');
select lives_ok($$delete from public.promotions where id = '00000000-0000-0000-0000-000000000063'$$,
  'el gerente borra una promoción');
reset role;
set local role anon;
select throws_ok($$select * from public.promotions$$, '42501', null, 'anon no lee promociones');
reset role;

select * from finish();
rollback;
