-- Delta 4 (CHUG-55): login_account_kind. Datos sintéticos; todo se revierte con rollback.
begin;
select plan(10);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000411', 'cliente_ok@test.invalid'),
  ('00000000-0000-0000-0000-000000000412', 'cliente_a_medias@test.invalid'),
  ('00000000-0000-0000-0000-000000000413', 'caja@test.invalid'),
  ('00000000-0000-0000-0000-000000000414', 'dueno@test.invalid');
insert into public.businesses (id, name, slug) values
  ('00000000-0000-0000-0000-000000000421', 'Negocio Login', 'negocio-login');
insert into public.business_members (business_id, user_id, role) values
  ('00000000-0000-0000-0000-000000000421', '00000000-0000-0000-0000-000000000413', 'staff'),
  ('00000000-0000-0000-0000-000000000421', '00000000-0000-0000-0000-000000000414', 'owner');
update public.profiles set privacy_accepted_at = now(), privacy_notice_version = 'test'
  where id = '00000000-0000-0000-0000-000000000411';
-- Un miembro con el aviso aceptado sigue siendo 'staff'.
update public.profiles set privacy_accepted_at = now(), privacy_notice_version = 'test'
  where id = '00000000-0000-0000-0000-000000000414';

set local role service_role;
select is(public.login_account_kind('cliente_ok@test.invalid'), 'customer',
  'cliente con el aviso aceptado es customer');
select is(public.login_account_kind('  CLIENTE_OK@test.invalid '), 'customer',
  'ignora mayúsculas y espacios');
select is(public.login_account_kind('cliente_a_medias@test.invalid'), 'none',
  'registro a medias (sin aviso) es none');
select is(public.login_account_kind('caja@test.invalid'), 'staff', 'la caja es staff');
select is(public.login_account_kind('dueno@test.invalid'), 'staff',
  'el dueño es staff aunque tenga el aviso aceptado');
select is(public.login_account_kind('nadie@test.invalid'), 'none', 'correo sin cuenta es none');
reset role;

select is(has_function_privilege('anon', 'public.login_account_kind(text)', 'execute'), false,
  'anon no ejecuta login_account_kind');
select is(has_function_privilege('authenticated', 'public.login_account_kind(text)', 'execute'), false,
  'authenticated no ejecuta login_account_kind');
select is(has_function_privilege('service_role', 'public.login_account_kind(text)', 'execute'), true,
  'service_role ejecuta login_account_kind');

set local role authenticated;
select throws_ok($$select public.login_account_kind('caja@test.invalid')$$, '42501',
  null, 'authenticated recibe 42501 al llamarla');
reset role;

select * from finish();
rollback;
