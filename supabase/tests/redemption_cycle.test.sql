-- Ciclo completo del canje (CHUG-20): sellos FIFO, código de 6 dígitos, reemplazo del código,
-- vencimiento, doble canje, aislamiento entre negocios y bloqueo por fallas.
-- Datos sintéticos; todo se revierte con rollback.
-- ids fijos: usuarios 1x, negocios 2x, resto 3x, visitas 5x
begin;
select plan(24);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000011', 'cliente_a@test.invalid'),
  ('00000000-0000-0000-0000-000000000013', 'staff_x@test.invalid'),
  ('00000000-0000-0000-0000-000000000015', 'staff_y@test.invalid');
insert into public.businesses (id, name, slug) values
  ('00000000-0000-0000-0000-000000000021', 'Negocio X', 'negocio-x'),
  ('00000000-0000-0000-0000-000000000022', 'Negocio Y', 'negocio-y');
insert into public.business_members (business_id, user_id, role) values
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000013', 'staff'),
  ('00000000-0000-0000-0000-000000000022', '00000000-0000-0000-0000-000000000015', 'staff');
insert into public.locations (id, business_id, name) values
  ('00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000021', 'Sucursal X');
insert into public.stamp_programs (id, business_id, stamps_required, stamp_ttl_days, reward_description) values
  ('00000000-0000-0000-0000-000000000033', '00000000-0000-0000-0000-000000000021', 2, 90, 'Café gratis');
insert into public.enrollments (id, business_id, customer_id) values
  ('00000000-0000-0000-0000-000000000034', '00000000-0000-0000-0000-000000000021',
   '00000000-0000-0000-0000-000000000011');

-- Tres sellos que vencen en orden: 51 (+10 días), 52 (+20), 53 (+30)
insert into public.visits (id, business_id, enrollment_id, location_id, stamp_program_id, status, expires_at) values
  ('00000000-0000-0000-0000-000000000053', '00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000034',
   '00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000033', 'confirmed', now() + interval '30 days'),
  ('00000000-0000-0000-0000-000000000051', '00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000034',
   '00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000033', 'confirmed', now() + interval '10 days'),
  ('00000000-0000-0000-0000-000000000052', '00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000034',
   '00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000033', 'confirmed', now() + interval '20 days');

-- 1. Primer código: toma los 2 sellos que vencen primero (FIFO) ------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
create temp table code1 as select * from public.request_redemption('00000000-0000-0000-0000-000000000034');
grant select on code1 to authenticated;
select matches((select out_code from code1), '^[0-9]{6}$', 'el código es de 6 dígitos');
select is((select out_expires_at > now() and out_expires_at <= now() + interval '5 minutes' from code1),
  true, 'el código vence en 5 minutos como máximo');
select is((select array_agg(id order by id) from public.visits where redemption_id is not null),
  array['00000000-0000-0000-0000-000000000051', '00000000-0000-0000-0000-000000000052']::uuid[],
  'FIFO: se reservan los 2 sellos que vencen primero');
select isnt((select code_hash from public.redemptions), (select out_code from code1),
  'el código no se guarda en claro (solo su hash)');

-- 2. Pedir otro código cancela el anterior y libera sus sellos ----------------------------------
create temp table code2 as select * from public.request_redemption('00000000-0000-0000-0000-000000000034');
grant select on code2 to authenticated;
select is((select count(*)::int from public.redemptions where status = 'expired'), 1,
  'el código anterior queda expirado');
select is((select count(*)::int from public.redemptions where status = 'pending'), 1,
  'solo hay un código pendiente');
select is((select count(*)::int from public.visits
            where redemption_id = (select out_redemption_id from code2)), 2,
  'los sellos liberados se reservan para el código nuevo');
select is((select count(*)::int from public.visits where redemption_id is not null), 2,
  'ningún sello queda reservado por dos códigos');

-- 3. El código anterior ya no sirve; el cliente no puede confirmar ------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000013', true);
select is((select confirm_result from public.confirm_redemption_by_code(
    '00000000-0000-0000-0000-000000000021', (select out_code from code1))),
  'invalid_or_expired', 'el código anterior es rechazado');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
select throws_ok(
  $$select * from public.confirm_redemption_by_code('00000000-0000-0000-0000-000000000021', (select out_code from code2))$$,
  '42501', 'not authorized', 'el cliente no puede confirmar su propio canje');
reset role;

-- 4. Un código vencido se rechaza --------------------------------------------------------------
update public.redemptions set expires_at = now() - interval '1 minute' where status = 'pending';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000013', true);
select is((select confirm_result from public.confirm_redemption_by_code(
    '00000000-0000-0000-0000-000000000021', (select out_code from code2))),
  'invalid_or_expired', 'un código vencido es rechazado');
reset role;

-- 5. Tras vencer, el cliente pide otro y se liberan los sellos ---------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
create temp table code3 as select * from public.request_redemption('00000000-0000-0000-0000-000000000034');
grant select on code3 to authenticated;
select is((select count(*)::int from public.visits
            where redemption_id = (select out_redemption_id from code3)), 2,
  'después de vencer, el código nuevo vuelve a reservar los 2 sellos');

-- 6. Aislamiento entre negocios ----------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000015', true);
select is((select confirm_result from public.confirm_redemption_by_code(
    '00000000-0000-0000-0000-000000000022', (select out_code from code3))),
  'invalid_or_expired', 'el staff de otro negocio no puede canjear un código ajeno');
select throws_ok(
  $$select * from public.confirm_redemption_by_code('00000000-0000-0000-0000-000000000021', (select out_code from code3))$$,
  '42501', 'not authorized', 'el staff de otro negocio no puede usar el negocio ajeno');

-- 7. Canje correcto y doble canje --------------------------------------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000013', true);
select is((select confirm_result from public.confirm_redemption_by_code(
    '00000000-0000-0000-0000-000000000021', (select out_code from code3))),
  'redeemed', 'el staff canjea con el código vigente');
select is((select confirm_result from public.confirm_redemption_by_code(
    '00000000-0000-0000-0000-000000000021', (select out_code from code3))),
  'invalid_or_expired', 'el mismo código no se puede canjear dos veces');
reset role;
select is((select status::text from public.redemptions where id = (select out_redemption_id from code3)),
  'redeemed', 'el canje queda en estado redeemed');
select is((select redeemed_by from public.redemptions where id = (select out_redemption_id from code3)),
  '00000000-0000-0000-0000-000000000013'::uuid, 'queda registrado quién canjeó');
select is((select count(*)::int from public.audit_log
            where action = 'confirm_redemption' and metadata::text like '%' || (select out_code from code3) || '%'),
  0, 'audit_log no guarda el código');

-- 8. Con 1 sello restante ya no alcanza ---------------------------------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
select throws_ok(
  $$select * from public.request_redemption('00000000-0000-0000-0000-000000000034')$$,
  'P0001', 'not enough stamps: 1 of 2', 'tras canjear, 1 sello de 2 no alcanza');

-- 9. Bloqueo tras 10 fallas (el código depende de g para que se ejecute una vez por fila) ----------------------------------------------------------------------
insert into public.visits (business_id, enrollment_id, location_id, stamp_program_id, status, expires_at) values
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000034',
   '00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000033', 'confirmed', now() + interval '40 days');
create temp table code4 as select * from public.request_redemption('00000000-0000-0000-0000-000000000034');
grant select on code4 to authenticated;
delete from public.audit_log where action = 'confirm_redemption_failed';

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000013', true);
select is((select count(*)::int from generate_series(1, 10) g,
            lateral public.confirm_redemption_by_code('00000000-0000-0000-0000-000000000021', lpad(g::text, 6, '0'))
            where confirm_result = 'invalid_or_expired'), 10,
  'las primeras 10 fallas se responden invalid_or_expired');
select is((select confirm_result from public.confirm_redemption_by_code(
    '00000000-0000-0000-0000-000000000021', (select out_code from code4))),
  'rate_limited', 'tras 10 fallas, ni el código correcto se acepta (rate_limited)');
reset role;
select is((select status::text from public.redemptions where id = (select out_redemption_id from code4)),
  'pending', 'el canje bloqueado sigue pendiente');
select is((select count(*)::int from public.audit_log where action = 'confirm_redemption_failed'), 10,
  'las fallas quedaron en audit_log (y el bloqueo no agrega más)');

select * from finish();
rollback;
