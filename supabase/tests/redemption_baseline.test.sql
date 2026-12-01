-- Canje (delta 2): los defectos 42702 y 42883 del baseline quedan corregidos (ver
-- docs/configuracion-base-datos.md §14). El ciclo completo (FIFO, expiración, bloqueo) es de S3.
begin;
select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000011', 'cliente_a@test.invalid'),
  ('00000000-0000-0000-0000-000000000012', 'cliente_b@test.invalid'),
  ('00000000-0000-0000-0000-000000000013', 'staff_x@test.invalid');

insert into public.businesses (id, name, slug) values
  ('00000000-0000-0000-0000-000000000021', 'Negocio X', 'negocio-x');
insert into public.business_members (business_id, user_id, role) values
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000013', 'staff');
insert into public.locations (id, business_id, name, lat, lng) values
  ('00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000021', 'Sucursal X', 19.43, -99.13);
insert into public.nfc_tags (id, uid, business_id, location_id, key_ref) values
  ('00000000-0000-0000-0000-000000000032', '04AABBCCDDEE80', '00000000-0000-0000-0000-000000000021',
   '00000000-0000-0000-0000-000000000031', 'test-key');
insert into public.stamp_programs (id, business_id, stamps_required, stamp_ttl_days, reward_description) values
  ('00000000-0000-0000-0000-000000000033', '00000000-0000-0000-0000-000000000021', 2, 90, 'Café gratis');
insert into public.enrollments (id, business_id, customer_id) values
  ('00000000-0000-0000-0000-000000000034', '00000000-0000-0000-0000-000000000021',
   '00000000-0000-0000-0000-000000000011');

-- Una visita confirmada: no alcanza para el premio (se requieren 2)
insert into public.visits (business_id, enrollment_id, location_id, tag_id, stamp_program_id,
                           sdm_counter, status, expires_at) values
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000034',
   '00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000032',
   '00000000-0000-0000-0000-000000000033', 1, 'confirmed', now() + interval '90 days');

set local role authenticated;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000012', true);
select throws_ok(
  $$select * from public.request_redemption('00000000-0000-0000-0000-000000000034')$$,
  '42501', 'not authorized', 'request_redemption: otro cliente no puede pedir el canje');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
select throws_ok(
  $$select * from public.request_redemption('00000000-0000-0000-0000-000000000034')$$,
  'P0001', 'not enough stamps: 1 of 2', 'request_redemption: con un sello de dos no alcanza');

reset role;
-- Segunda visita, de otro día.
insert into public.visits (business_id, enrollment_id, location_id, tag_id, stamp_program_id,
                           sdm_counter, status, created_at, expires_at) values
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000034',
   '00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000032',
   '00000000-0000-0000-0000-000000000033', 2, 'confirmed', now() - interval '2 days',
   now() + interval '90 days');

-- El código se guarda en una tabla temporal para poder usarlo después.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
create temp table issued as
  select * from public.request_redemption('00000000-0000-0000-0000-000000000034');
grant select on issued to authenticated;
select matches((select out_code from issued), '^[0-9]{6}$',
  'request_redemption: con sellos suficientes devuelve un código de 6 dígitos');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000012', true);
select throws_ok(
  $$select * from public.confirm_redemption_by_code('00000000-0000-0000-0000-000000000021', '000000')$$,
  '42501', 'not authorized', 'confirm_redemption_by_code: quien no es del negocio no puede confirmar');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000013', true);
select is((select confirm_result from public.confirm_redemption_by_code(
    '00000000-0000-0000-0000-000000000021', '12ab56')),
  'invalid_or_expired', 'confirm_redemption_by_code: un código mal formado se rechaza');
select is((select confirm_result from public.confirm_redemption_by_code(
    '00000000-0000-0000-0000-000000000021', (select out_code from issued))),
  'redeemed', 'confirm_redemption_by_code: el staff canjea con el código correcto');
select is((select confirm_result from public.confirm_redemption_by_code(
    '00000000-0000-0000-0000-000000000021', (select out_code from issued))),
  'invalid_or_expired', 'confirm_redemption_by_code: el código no se puede usar dos veces');

reset role;
select is((select count(*)::int from public.visits where redemption_id is not null), 2,
  'los dos sellos quedaron consumidos por el canje');

select * from finish();
rollback;
