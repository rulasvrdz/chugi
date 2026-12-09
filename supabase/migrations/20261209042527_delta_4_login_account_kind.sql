-- Delta 4 (CHUG-55): login unificado. /login pide primero el correo y, según el tipo de
-- cuenta, pide contraseña (dueño, gerente o caja), código (cliente registrado) o registro
-- (correo sin cuenta o con el registro a medias).
--
-- Solo la ejecuta service_role (la Server Action del login, con el cliente admin): auth.users
-- no se expone por la API y la función no debe servir para enumerar correos desde el navegador.
-- Revela si un correo tiene cuenta en la pantalla de login: decisión de Raúl (2026-12-08).
create function public.login_account_kind(p_email text)
 returns text
 language plpgsql
 stable
 security definer
 set search_path to 'public'
as $function$
declare
  v_user_id uuid;
begin
  select u.id into v_user_id
    from auth.users u
   where lower(u.email) = lower(trim(p_email))
   limit 1;

  if v_user_id is null then
    return 'none';
  end if;

  -- La membresía va primero: toda cuenta tiene perfil (handle_new_user), también la caja.
  if exists (select 1 from public.business_members m where m.user_id = v_user_id) then
    return 'staff';
  end if;

  if exists (select 1 from public.profiles p
              where p.id = v_user_id and p.privacy_accepted_at is not null) then
    return 'customer';
  end if;

  return 'none';
end;
$function$;

revoke execute on function public.login_account_kind(text) from public;
revoke execute on function public.login_account_kind(text) from anon;
revoke execute on function public.login_account_kind(text) from authenticated;
grant execute on function public.login_account_kind(text) to service_role;
