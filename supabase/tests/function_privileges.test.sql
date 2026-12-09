-- Permisos de ejecución de las funciones de public y RLS activo en todas las tablas.
begin;
select plan(27);

select is(has_function_privilege('anon', 'public.handle_new_user()', 'execute'), false,
  'anon no ejecuta handle_new_user');
select is(has_function_privilege('anon', 'public.is_member_of(uuid)', 'execute'), false,
  'anon no ejecuta is_member_of');
select is(has_function_privilege('anon', 'public.is_manager_of(uuid)', 'execute'), false,
  'anon no ejecuta is_manager_of');
select is(has_function_privilege('anon', 'public.request_redemption(uuid)', 'execute'), false,
  'anon no ejecuta request_redemption');
select is(has_function_privilege('anon', 'public.confirm_redemption_by_code(uuid, text)', 'execute'), false,
  'anon no ejecuta confirm_redemption_by_code');
select is(has_function_privilege('anon', 'public.grant_stamp(text, uuid)', 'execute'), false,
  'anon no ejecuta grant_stamp');
select is(has_function_privilege('anon', 'public.get_my_card(uuid)', 'execute'), false,
  'anon no ejecuta get_my_card');
select is(has_function_privilege('anon', 'public.rotate_qr_token(uuid)', 'execute'), false,
  'anon no ejecuta rotate_qr_token');
select is(has_function_privilege('anon', 'public.business_dashboard(uuid)', 'execute'), false,
  'anon no ejecuta business_dashboard');
select is(has_function_privilege('anon', 'public.business_customers(uuid)', 'execute'), false,
  'anon no ejecuta business_customers');
select is(has_function_privilege('anon', 'public.login_account_kind(text)', 'execute'), false,
  'anon no ejecuta login_account_kind');

-- grantee 0 = PUBLIC: ninguna función de public hereda EXECUTE de PUBLIC
select is(
  (select count(*)
     from pg_proc p
    cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
    where p.pronamespace = 'public'::regnamespace
      and a.grantee = 0
      and a.privilege_type = 'EXECUTE')::int,
  0, 'ninguna función de public es ejecutable por PUBLIC');

select is(has_function_privilege('authenticated', 'public.is_member_of(uuid)', 'execute'), true,
  'authenticated ejecuta is_member_of (lo necesitan las políticas)');
select is(has_function_privilege('authenticated', 'public.is_manager_of(uuid)', 'execute'), true,
  'authenticated ejecuta is_manager_of');
select is(has_function_privilege('authenticated', 'public.request_redemption(uuid)', 'execute'), true,
  'authenticated ejecuta request_redemption');
select is(has_function_privilege('authenticated', 'public.confirm_redemption_by_code(uuid, text)', 'execute'), true,
  'authenticated ejecuta confirm_redemption_by_code');
select is(has_function_privilege('authenticated', 'public.grant_stamp(text, uuid)', 'execute'), true,
  'authenticated ejecuta grant_stamp');
select is(has_function_privilege('authenticated', 'public.get_my_card(uuid)', 'execute'), true,
  'authenticated ejecuta get_my_card');
select is(has_function_privilege('authenticated', 'public.rotate_qr_token(uuid)', 'execute'), true,
  'authenticated ejecuta rotate_qr_token');
select is(has_function_privilege('authenticated', 'public.business_dashboard(uuid)', 'execute'), true,
  'authenticated ejecuta business_dashboard');
select is(has_function_privilege('authenticated', 'public.business_customers(uuid)', 'execute'), true,
  'authenticated ejecuta business_customers');
select is(has_function_privilege('authenticated', 'public.login_account_kind(text)', 'execute'), false,
  'authenticated no ejecuta login_account_kind (solo service_role)');
select is(has_function_privilege('authenticated', 'public.guard_profile_changes()', 'execute'), false,
  'authenticated no ejecuta guard_profile_changes (es un trigger)');
select is(has_function_privilege('authenticated', 'public.enforce_one_stamp_per_day()', 'execute'), false,
  'authenticated no ejecuta enforce_one_stamp_per_day (es un trigger)');
select is(has_function_privilege('authenticated', 'public.handle_new_user()', 'execute'), false,
  'authenticated no ejecuta handle_new_user (es un trigger)');
select is(has_function_privilege('service_role', 'public.handle_new_user()', 'execute'), true,
  'service_role ejecuta handle_new_user');

select is_empty(
  $$select tablename from pg_tables where schemaname = 'public' and not rowsecurity$$,
  'todas las tablas de public tienen RLS activo');

select * from finish();
rollback;
