-- El conteo de grant_stamp debe coincidir con el de la tarjeta del cliente (CHUG-49): un sello
-- amarrado a un canje pendiente o vencido sigue contando; uno canjeado, no.
-- Datos sintéticos; todo se revierte con rollback.
begin;
select plan(5);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000011', 'cliente_a@test.invalid'),
  ('00000000-0000-0000-0000-000000000013', 'staff_x@test.invalid');
insert into public.businesses (id, name, slug) values
  ('00000000-0000-0000-0000-000000000021', 'Negocio X', 'negocio-x');
insert into public.business_members (business_id, user_id, role) values
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000013', 'staff');
insert into public.locations (id, business_id, name) values
  ('00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000021', 'Sucursal X');
insert into public.stamp_programs (id, business_id, stamps_required, stamp_ttl_days, reward_description) values
  ('00000000-0000-0000-0000-000000000033', '00000000-0000-0000-0000-000000000021', 2, 90, 'Café gratis');
insert into public.enrollments (id, business_id, customer_id, qr_token) values
  ('00000000-0000-0000-0000-000000000034', '00000000-0000-0000-0000-000000000021',
   '00000000-0000-0000-0000-000000000011', repeat('a', 64));
insert into public.visits (business_id, enrollment_id, location_id, stamp_program_id, status, expires_at)
select '00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000034',
       '00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000033',
       'confirmed', now() + interval '30 days'
from generate_series(1, 2);

-- El cliente pide un código: sus 2 sellos quedan amarrados a un canje pendiente.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
select count(*) from public.request_redemption('00000000-0000-0000-0000-000000000034');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000013', true);
select is((select stamps_count from public.grant_stamp(repeat('a', 64))), 3,
  'con un canje pendiente, sus sellos siguen contando');
reset role;

update public.redemptions set status = 'expired';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000013', true);
select is((select stamps_count from public.grant_stamp(repeat('a', 64))), 4,
  'con el canje vencido, sus sellos siguen contando');
reset role;

update public.redemptions set status = 'redeemed', redeemed_at = now(),
  redeemed_by = '00000000-0000-0000-0000-000000000013';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000013', true);
-- 5 visitas en total, 2 consumidas por el canje.
select is((select stamps_count from public.grant_stamp(repeat('a', 64))), 3,
  'los sellos canjeados ya no cuentan');
reset role;

select is(has_function_privilege('anon', 'public.grant_stamp(text, uuid)', 'execute'), false,
  'anon no puede ejecutar grant_stamp');
select is(has_function_privilege('authenticated', 'public.grant_stamp(text, uuid)', 'execute'), true,
  'authenticated puede ejecutar grant_stamp');

select * from finish();
rollback;
