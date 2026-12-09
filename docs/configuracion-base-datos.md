# Configuración de Base de Datos — App de Sellos y Promociones
 
**Última actualización:** 2026-08-07
**Estado:** Esquema aplicado y verificado. Fase 1 (base de datos) cerrada. Pruebas de aislamiento RLS pasadas. Hallazgos de seguridad corregidos. Datos sintéticos de prueba eliminados — proyecto en estado limpio.
 
---
 
## 1. Información del proyecto
 
| Campo | Valor |
|---|---|
| Proveedor | Supabase (PostgreSQL + Auth + RLS + Storage) |
| Organización | RulasVrdz DEV |
| Nombre del proyecto | `sellos-app` |
| Project ref (ID técnico) | `czaitalplpjykopzfrak` |
| Región | `us-east-1` |
| Costo | $0 USD/mes (plan gratuito) |
 
> **Para replicar en otro proyecto Supabase:** copiar el bloque SQL completo de la sección 8 y ejecutarlo en el SQL Editor del nuevo proyecto, o vía `apply_migration`.
 
---
 
## 2. Filosofía de seguridad del diseño
 
- **RLS (Row Level Security — seguridad a nivel de fila):** mecanismo nativo de Postgres que filtra qué filas puede leer/escribir cada usuario, evaluado directamente en la base de datos, no confiando en el frontend. Está **habilitado en las 10 tablas**.
- **Deny-by-default:** en Postgres, si una tabla tiene RLS habilitado y una tabla/acción no tiene ninguna política definida, el acceso queda **denegado automáticamente**. Se usó esto a propósito en `nfc_tags` y `audit_log` — ningún usuario `authenticated` tiene política de SELECT, por lo que nadie fuera del backend puede leerlas.
- **`SECURITY DEFINER`:** modificador de función en Postgres que hace que la función se ejecute con los permisos de quien la creó (el dueño de la base), no de quien la llama. Se usa en las funciones auxiliares y RPC para poder validar reglas de negocio con más privilegio del que tiene el usuario final, sin exponerle esos privilegios directamente.
- **`STABLE`:** modificador que le dice al optimizador de consultas de Postgres que la función no modifica datos y devuelve el mismo resultado dentro de una misma consulta, permitiendo que la cachee en vez de recalcularla en cada fila — importante para que las políticas RLS no degraden el rendimiento.
- **Ledger append-only (registro de solo-inserción):** la tabla `visits` nunca se actualiza para restar sellos; los sellos "gastados" se marcan enlazándolos a un `redemption_id`. Esto hace que el historial sea auditable y resistente a condiciones de carrera (dos escrituras simultáneas que se pisan entre sí).
---
 
## 3. Extensiones habilitadas
 
| Extensión | Uso |
|---|---|
| `pgcrypto` | Genera bytes aleatorios criptográficamente seguros (`gen_random_bytes`) para los códigos de canje, y hashea/verifica esos códigos (`crypt`, `gen_salt`) para no guardarlos en texto plano. |
 
---
 
## 4. Tipos enumerados (ENUM)
 
| Tipo | Valores | Uso |
|---|---|---|
| `member_role` | `owner`, `manager`, `staff` | Rol del empleado dentro de un negocio |
| `tag_status` | `active`, `revoked` | Estado del sello físico NFC |
| `program_status` | `active`, `inactive` | Estado del programa de sellos |
| `visit_status` | `pending_sync`, `confirmed`, `rejected`, `duplicate` | Estado de una visita (soporta registro sin internet) |
| `redemption_status` | `pending`, `redeemed`, `expired` | Estado de un canje de premio |
 
---
 
## 5. Tablas
 
### `profiles`
Extiende `auth.users` (tabla nativa de autenticación de Supabase) con datos de perfil.
| Columna | Tipo | Notas |
|---|---|---|
| `id` | uuid (PK) | = `auth.users.id` |
| `full_name` | text | |
| `phone` | text | |
| `created_at` | timestamptz | |
 
Se crea automáticamente vía trigger `on_auth_user_created` al registrarse un usuario (ver sección 7).
 
### `businesses`
Negocio afiliado a la plataforma.
| Columna | Tipo | Notas |
|---|---|---|
| `id` | uuid (PK) | |
| `name` | text | |
| `status` | text | default `'active'` |
| `created_at` | timestamptz | |
 
### `locations`
Sucursal física de un negocio, con datos de geolocalización para el geofence (perímetro geográfico validado por GPS).
| Columna | Tipo | Notas |
|---|---|---|
| `id` | uuid (PK) | |
| `business_id` | uuid (FK → businesses) | |
| `name` | text | |
| `lat`, `lng` | double precision | Coordenadas de la sucursal |
| `geofence_radius_m` | int | Radio en metros dentro del cual se acepta una visita. Default 100 |
| `created_at` | timestamptz | |
 
### `business_members`
Relación staff ↔ negocio.
| Columna | Tipo | Notas |
|---|---|---|
| `id` | uuid (PK) | |
| `business_id` | uuid (FK) | |
| `user_id` | uuid (FK → auth.users) | |
| `role` | member_role | |
| `created_at` | timestamptz | |
| Restricción | `UNIQUE(business_id, user_id)` | Un usuario no puede duplicarse como staff del mismo negocio |
 
### `enrollments`
La "tarjeta" de un cliente en un negocio específico.
| Columna | Tipo | Notas |
|---|---|---|
| `id` | uuid (PK) | |
| `business_id` | uuid (FK) | |
| `customer_id` | uuid (FK → auth.users) | |
| `created_at` | timestamptz | |
| Restricción | `UNIQUE(business_id, customer_id)` | Un cliente solo se enrola una vez por negocio |
 
### `stamp_programs`
Reglas del programa de sellos de un negocio.
| Columna | Tipo | Notas |
|---|---|---|
| `id` | uuid (PK) | |
| `business_id` | uuid (FK) | |
| `stamps_required` | int | Sellos necesarios para el premio. `CHECK > 0` |
| `stamp_ttl_days` | int | Días de vigencia de cada sello (TTL = Time To Live, tiempo de vida). `CHECK > 0` |
| `reward_description` | text | |
| `status` | program_status | |
| `created_at` | timestamptz | |
| **Restricción especial** | `UNIQUE INDEX` parcial sobre `business_id` `WHERE status = 'active'` | Garantiza **un solo programa activo por negocio**, aplicado por la base de datos, no por lógica de aplicación |
 
### `nfc_tags`
Registro de los sellos físicos NFC (Near Field Communication — comunicación de campo cercano, la tecnología del chip). **Tabla sin acceso para ningún rol `authenticated`** — solo el backend (`service_role`) la lee/escribe.
| Columna | Tipo | Notas |
|---|---|---|
| `id` | uuid (PK) | |
| `uid` | text (UNIQUE) | Identificador único de fábrica del chip |
| `business_id` | uuid (FK) | Denormalizado (repetido) a propósito para simplificar y acelerar las políticas RLS |
| `location_id` | uuid (FK) | |
| `key_ref` | text | Referencia a la llave criptográfica en Supabase Vault — la llave real NUNCA se guarda aquí |
| `last_counter` | bigint | Último contador SDM válido recibido, para detectar repeticiones/clonación |
| `status` | tag_status | |
| `created_at` | timestamptz | |
 
### `redemptions`
Canje de un premio.
| Columna | Tipo | Notas |
|---|---|---|
| `id` | uuid (PK) | |
| `business_id` | uuid (FK) | |
| `enrollment_id` | uuid (FK) | |
| `stamp_program_id` | uuid (FK) | |
| `code_hash` | text | Código de canje, guardado **hasheado** (nunca en texto plano) |
| `status` | redemption_status | |
| `redeemed_by` | uuid (FK → auth.users) | Staff que confirmó el canje |
| `redeemed_at` | timestamptz | |
| `expires_at` | timestamptz | TTL corto (5 minutos desde que se genera) |
| `created_at` | timestamptz | |
 
### `visits`
Ledger append-only de sellos otorgados. **Los clientes solo pueden leer, nunca insertar** — la única vía de escritura es `service_role` desde la futura Edge Function de validación NFC.
| Columna | Tipo | Notas |
|---|---|---|
| `id` | uuid (PK) | |
| `business_id` | uuid (FK) | Denormalizado para RLS |
| `enrollment_id` | uuid (FK) | |
| `location_id` | uuid (FK) | |
| `tag_id` | uuid (FK) | |
| `stamp_program_id` | uuid (FK) | |
| `sdm_counter` | bigint | Contador criptográfico del tag (SDM = Secure Dynamic Messaging), usado para prevenir clonación y repeticiones |
| `status` | visit_status | Soporta el flujo offline: `pending_sync` → `confirmed`/`rejected`/`duplicate` |
| `captured_at` | timestamptz | Momento real del tap NFC (puede ser offline) — usado para validar geofence y orden, NO el momento de sincronización |
| `synced_at` | timestamptz | Momento en que llegó al servidor |
| `lat`, `lng` | double precision | Ubicación capturada en el momento del tap |
| `expires_at` | timestamptz | Vencimiento del sello individual (para la lógica FIFO de canje) |
| `redemption_id` | uuid (FK, nullable) | Se llena cuando el sello se reserva/consume en un canje |
| `created_at` | timestamptz | |
| Restricción | `UNIQUE(tag_id, sdm_counter)` | Bloquea a nivel de base de datos que el mismo contador de un tag se use dos veces (anti-replay) |
 
### `audit_log`
Trazabilidad de acciones sensibles. Sin políticas de SELECT (solo accesible por `service_role`).
| Columna | Tipo | Notas |
|---|---|---|
| `id` | uuid (PK) | |
| `actor` | uuid (FK → auth.users) | |
| `action` | text | |
| `target_table` | text | |
| `target_id` | uuid | |
| `metadata` | jsonb | |
| `created_at` | timestamptz | |
 
---
 
## 6. Funciones auxiliares (RLS)
 
### `is_member_of(p_business_id uuid) → boolean`
`SECURITY DEFINER`, `STABLE`. Verifica si `auth.uid()` (el usuario autenticado actual) pertenece a `business_members` de ese negocio, sin importar el rol. Se usa como bloque base en casi todas las políticas de staff.
 
### `is_manager_of(p_business_id uuid) → boolean`
Igual que la anterior, pero exige rol `owner` o `manager`. Se usa para las políticas de escritura (crear/editar sucursales, programas, staff).
 
---
 
## 7. Triggers
 
### `on_auth_user_created`
Se dispara `AFTER INSERT` en `auth.users`. Ejecuta `handle_new_user()`, que crea automáticamente la fila correspondiente en `profiles`. Así el cliente nunca tiene que crear su perfil manualmente tras registrarse.
 
---
 
## 8. Funciones RPC (lógica de negocio expuesta a la app)
 
### `request_redemption(p_enrollment_id uuid) → (redemption_id, code, expires_at)`
Llamada por el **cliente** desde la app cuando quiere canjear su premio.
 
Lógica:
1. Verifica que el `enrollment_id` pertenezca al usuario que llama (`auth.uid()`).
2. Libera reservas propias previas que hayan expirado sin usarse (devuelve esos sellos al pool disponible).
3. Cuenta sellos válidos: `status = 'confirmed' AND redemption_id IS NULL AND expires_at > now()`.
4. Si no alcanza el mínimo del programa activo, lanza error.
5. Genera un código aleatorio, lo guarda **hasheado** con TTL de 5 minutos.
6. Bloquea (`FOR UPDATE`) y reserva los **N sellos más antiguos** (orden FIFO — First In, First Out) asignándoles el `redemption_id`.
7. Devuelve el código en texto plano **solo esta vez**, para mostrarlo como QR/código en la app.
Esto corre en una sola transacción, por lo que dos solicitudes simultáneas del mismo cliente no pueden reservar los mismos sellos dos veces.
 
### `confirm_redemption(p_redemption_id uuid, p_code text) → boolean`
Llamada por el **staff** al escanear el código en mostrador.
 
Lógica:
1. Verifica que quien llama sea `is_member_of` del negocio dueño del canje.
2. Verifica que el canje siga `pending` y no haya expirado.
3. Compara el código recibido contra el hash guardado.
4. Si todo es válido, marca `status = 'redeemed'`, guarda quién y cuándo.
---
 
## 9. Matriz de políticas RLS (resumen)
 
| Tabla | Cliente (dueño) | Staff del negocio | `service_role` (backend) |
|---|---|---|---|
| `profiles` | SELECT/UPDATE/INSERT propio | — | acceso total |
| `businesses` | SELECT si enrolado | SELECT si miembro, UPDATE si manager/owner | acceso total |
| `locations` | SELECT si enrolado | CRUD si manager/owner | acceso total |
| `business_members` | — | SELECT si miembro, CRUD si manager/owner | acceso total |
| `enrollments` | SELECT/INSERT propio | SELECT si miembro | acceso total |
| `stamp_programs` | SELECT solo si `active` | SELECT si miembro, CRUD si manager/owner | acceso total |
| `nfc_tags` | **sin acceso** | **sin acceso** | acceso total (única vía de lectura/escritura) |
| `visits` | SELECT propio, **sin INSERT/UPDATE** | SELECT si miembro | INSERT (único escritor real) |
| `redemptions` | SELECT propio, sin INSERT/UPDATE directo (usa RPC) | SELECT si miembro | acceso total |
| `audit_log` | — | — | acceso total |
 
---
 
## 10. Resultados de las pruebas de aislamiento RLS
 
Se simuló cada rol asignando manualmente `request.jwt.claim.sub` (el identificador de usuario que Postgres usa para resolver `auth.uid()`) dentro de transacciones que se revirtieron (`ROLLBACK`) al final, para no dejar rastro en la base real.
 
| # | Prueba | Esperado | Obtenido | Resultado |
|---|---|---|---|---|
| 1 | Cliente ajeno a Negocio X (`cliente_b`) intenta leer `visits`, `enrollments`, `nfc_tags`, `businesses` | 0 filas en todo | 0 filas en todo | ✅ |
| 2 | Dueño real de la visita (`cliente_a`) lee sus propios datos | 1 visita, 1 enrollment visibles; `nfc_tags` en 0 | Igual | ✅ |
| 3 | Staff de Negocio X lee datos de su negocio | 1 visita, 1 enrollment visibles; `nfc_tags` en 0 | Igual | ✅ |
| 4 | Cliente intenta `INSERT` directo en `visits` (bypaseando el backend) | Rechazado por RLS, 0 filas insertadas | Rechazado, 0 filas | ✅ |
 
**Conclusión:** ni el dueño de una visita ni el staff del negocio pueden leer `nfc_tags` bajo ninguna circunstancia — solo `service_role` (el backend) tiene acceso, confirmando que el diseño "deny-by-default" funciona como se esperaba. Ningún cliente puede escribir directamente en `visits`; la única vía de escritura es la futura Edge Function con `service_role`.
 
## 11. Hallazgos de seguridad (`get_advisors`) y corrección aplicada
 
Se corrió el linter (analizador automático de reglas de seguridad) de Supabase después del esquema inicial. Resultado y acción tomada:
 
| Hallazgo | Nivel | Diagnóstico | Acción |
|---|---|---|---|
| `nfc_tags` / `audit_log` sin políticas | INFO | Intencional — deny-by-default | Ninguna, es el diseño correcto |
| `handle_new_user` ejecutable por `anon`/`authenticated` vía RPC | WARN | Es un trigger, nunca debería llamarse manualmente | **Corregido:** `REVOKE EXECUTE ... FROM anon, authenticated, public` |
| `is_member_of` / `is_manager_of` ejecutable por `anon` | WARN | No deberían ser invocables sin sesión | **Corregido:** revocado de `anon` y `public`; se conserva en `authenticated` porque las políticas RLS lo necesitan para evaluarse |
| `request_redemption` / `confirm_redemption` ejecutable por `anon` | WARN | Nadie sin sesión debería poder solicitar o confirmar un canje | **Corregido:** revocado de `anon` y de `public` |
| `auth_leaked_password_protection` deshabilitada | WARN | Supabase puede rechazar contraseñas ya filtradas en brechas públicas (validado contra HaveIBeenPwned) | **Pendiente — acción manual:** activar en el dashboard, Authentication → Policies. No es un cambio de SQL |
 
### Nota técnica importante para el futuro (lección aprendida)
 
Al revocar permisos de ejecución de una función en Postgres, **no basta con `REVOKE EXECUTE ... FROM anon`**. Toda función nueva otorga automáticamente permiso de ejecución a `PUBLIC` (el rol implícito al que pertenecen todos los roles, incluido `anon`). Si no se revoca también de `PUBLIC`, el rol `anon` conserva el acceso heredado y el `REVOKE` específico no tiene efecto real, aunque no arroje ningún error. La secuencia correcta y ya aplicada en este proyecto es:
 
```sql
revoke execute on function public.mi_funcion(...) from public;
grant execute on function public.mi_funcion(...) to authenticated; -- solo si corresponde
```
 
## 12. Estado final del proyecto
 
- Todos los datos sintéticos de prueba (3 usuarios, 2 negocios, 1 sucursal, 1 tag, 1 programa, 1 enrollment, 1 visita) **fueron eliminados**. El proyecto quedó en estado limpio, listo para datos reales.
- Verificación posterior a la limpieza: `visits: 0, businesses: 0, auth.users: 0`.
## 13. Próximas fases (no ejecutado aún)
 
- 🔜 **Fase 2:** Edge Function de validación de tap NFC — verifica firma CMAC contra la llave en Vault, valida contador (`sdm_counter` > `last_counter`), geofence y rate limit; es la única que puede insertar en `visits` con `service_role`.
- 🔜 **Fase 2:** Herramienta de aprovisionamiento (provisioning) de tags NTAG 424 DNA — programa la plantilla NDEF con SDM, diversifica llaves AES por UID, bloquea configuración.
- 🔜 **Fase 3:** App React Native (Expo dev build) — enrolamiento, lectura NFC, cola offline cifrada (SQLite/MMKV) con sincronización en background.
- 🔜 **Fase 4:** App de staff (escáner de código de canje) + panel web Next.js para gestión desde PC.
- 🔜 **Fase 5:** Notificaciones push (sellos por vencer) + métricas para negocios.

## 14. Baseline en el repo y diferencias con este documento (CHUG-10)

El esquema aplicado en `sellos-app` vive ahora en `supabase/migrations/20260807000000_baseline.sql` (equivale a las tres migraciones ya aplicadas en producción: `initial_schema`, `tighten_function_permissions` y `fix_public_grant_on_rpc_functions`). Se reconstruyó desde el catálogo de producción con consultas de solo lectura y se verificó con una huella por categoría (columnas, constraints, índices, políticas, funciones, permisos, RLS, enums, trigger y extensiones): coincide con producción. Las pruebas viven en `supabase/tests/` y corren con `pnpm supabase test db`.

Al escribir las pruebas aparecieron diferencias entre este documento y lo que realmente corre en producción. El baseline las reproduce sin corregirlas; las corrige una migración posterior.

| # | Diferencia | Efecto | Dónde se corrige |
| --- | --- | --- | --- |
| 1 | `request_redemption` declara `RETURNS TABLE(redemption_id, code, expires_at)`, y esos nombres chocan con columnas de las consultas internas (`expires_at`, `redemption_id`). | Tras autorizar, la función falla con `42702` (referencia ambigua). **El canje no funciona hoy.** Las pruebas de la sección 10 nunca la ejercieron. | Reescritura de `request_redemption` (CHUG-19), o antes en CHUG-13 |
| 2 | `request_redemption` y `confirm_redemption` llaman `gen_random_bytes`, `crypt` y `gen_salt` sin calificar, pero `pgcrypto` vive en el esquema `extensions` y las funciones fijan `search_path = public`. | Una vez corregido el punto 1, fallarían con `42883` (la función no existe). `confirm_redemption` ya falla así con un código válido. | Mismo cambio: calificar como `extensions.crypt(...)` o añadir `extensions` al `search_path` |
| 3 | El código de canje es `base64` de 6 bytes (8 caracteres con `+`, `/` y `=`), no el código de 6 dígitos de `PLAN.md` §3.4. | Código poco amable para teclearlo en caja. | CHUG-19 |
| 4 | Las políticas de `visits`, `enrollments`, `businesses`, `redemptions`, `business_members`, `locations` y `stamp_programs` aplican al rol `public` y llaman `is_member_of()`, que `anon` no puede ejecutar. | `anon` no recibe 0 filas: recibe un error de permiso (`42501`). Los datos siguen protegidos. `nfc_tags` y `audit_log` devuelven 0 filas (sin políticas). | Sin cambio necesario; queda cubierto por las pruebas |
| 5 | La sección 9 describe "cliente" y "staff", pero las políticas están creadas `TO public`, no `TO authenticated`. | Funciona porque `auth.uid()` es nulo sin sesión; no es una barrera adicional. | Opcional, en una migración futura |
| 6 | Las tablas conceden todos los privilegios a `anon`, `authenticated` y `service_role` (default privileges de Supabase). | La protección real es RLS, no los permisos de tabla. | Sin cambio |

## 15. Delta 1 en el repo y diferencias con PLAN.md (CHUG-13)

La migración `supabase/migrations/20261105025021_delta_1.sql` adapta el esquema al piloto web (`PLAN.md` §4.1 a §4.4). Se aplicó en `sellos-app` el 2026-11-05 (el entorno de desarrollo mientras no exista `sellos-app-dev`) y quedó registrada con la versión `20261105025021`. Las pruebas viven en `supabase/tests/delta_1.test.sql`.

**Qué cambió**

- `visit_status` = (`confirmed`, `voided`). Se eliminan `visits.captured_at`, `synced_at`, `lat`, `lng`, `locations.geofence_radius_m` y `profiles.phone`. `profiles.full_name` pasa a `first_name`. `handle_new_user` guarda `first_name` (recortado a 50 caracteres) desde la metadata.
- `businesses`: `timezone` (validada al guardar), `slug` (único, solo minúsculas, números y guiones), `brand_color`, `logo_path` y `google_review_url` (solo `https://`). `profiles`: `privacy_notice_version`, `privacy_accepted_at`, `last_activity_at` y `deletion_notice_sent_at`.
- `visits.stamp_date` calculado por trigger en la zona del negocio e índice único parcial `visits_one_per_day (enrollment_id, stamp_date) WHERE status = 'confirmed'`.
- Tabla `tap_claims` y RPCs `create_tap_claim`, `create_qr_claim`, `get_sdm_keys` y `grant_stamp`, ejecutables solo por `service_role`.

**Decisiones que difieren de `PLAN.md`**

| # | Decisión | Razón |
| --- | --- | --- |
| 1 | El trigger de `stamp_date` calcula con `created_at` (default `now()`), no con `now()` directo. | Es el mismo valor en producción y permite probar 23:59 contra 00:01 en pgTAP. Solo `service_role` escribe `visits` y `grant_stamp` nunca manda `created_at`. El trigger también dispara en `UPDATE OF created_at, business_id`. |
| 2 | `visits.sdm_counter` también es nullable, con `CHECK ((tag_id is null) = (sdm_counter is null))`. | Los sellos por QR no tienen tag ni contador. |
| 3 | `grant_stamp` devuelve `(claim_result, stamps_count, stamps_target, reward)`, no `(result, …, stamps_required, …)`. | Los nombres de salida chocan con columnas de las tablas y provocan el error `42702` (referencia ambigua) descrito en §14. |
| 4 | `anon` y `authenticated` no tienen permisos de tabla sobre `tap_claims`. | Leerla da `42501` (permiso denegado) en lugar de 0 filas. |
| 5 | Nombres de las llaves SDM en Vault: `sdm_meta_<key_ref>` y `sdm_file_master_<key_ref>`. | Convención que lee `get_sdm_keys`. Si falta alguna, lanza `sdm keys not found`. |
| 6 | CHECKs adicionales: `tap_claims (consumed_at is null) = (result is null)` y los de forma por `source` (`nfc` exige tag y contador; `qr` exige `qr_jti` y prohíbe tag). | Estados imposibles se rechazan en la base. |
| 7 | `grant_stamp` no consume el claim si no hay programa activo y solo traduce a `already_today` el choque de `visits_one_per_day`; cualquier otro `unique_violation` se relanza. | Un claim no se pierde por un error de configuración, y un replay de contador no se disfraza de tope diario. |

**Pendiente de §14** (no se tocó en CHUG-13): los defectos 1 a 3 de `request_redemption` y `confirm_redemption` siguen vigentes; se corrigen en CHUG-20 y CHUG-21 junto con el código de 6 dígitos.

**`get_advisors` después de la migración:** sin WARN nuevos. Siguen los 4 WARN de `authenticated_security_definer_function_executable` (`is_member_of`, `is_manager_of`, `request_redemption`, `confirm_redemption`), que son intencionales. Aparece un INFO nuevo, `rls_enabled_no_policy` en `tap_claims`, también intencional (deny-by-default). Los WARN de rendimiento `auth_rls_initplan` y `multiple_permissive_policies` vienen del baseline.

**Versiones de migración.** `sellos-app` registra tres migraciones con los timestamps originales (`20260807204143`, `20260808000234`, `20260808035003`), mientras que el repo las agrupa en `20260807000000_baseline.sql`. Antes del primer `supabase db push` contra un proyecto ya migrado hay que alinear el historial con `supabase migration repair`.

## 16. Llave 0 de los tags en Vault (CHUG-14)

La migración `supabase/migrations/20261105065324_sdm_app_key.sql` agrega `get_sdm_app_key(p_key_ref text)`, que lee el secreto `sdm_app_master_<key_ref>` de Vault. Es la llave maestra de aplicación (key 0) de los tags NTAG 424 DNA: la única que permite reconfigurarlos. Va en un secreto aparte de `sdm_meta_<ref>` y `sdm_file_master_<ref>` (los que lee `/t` en cada tap), de modo que filtrar lo que usa el servidor no basta para reprogramar tags.

- `SECURITY DEFINER`, `search_path` fijo, `revoke … from public, anon, authenticated` y `grant … to service_role`. Solo la usa `scripts/program-tag.ts`.
- Si falta el secreto, lanza `sdm app key not found`.
- Pruebas: `supabase/tests/sdm_app_key.test.sql`.
- Se aplicó en `sellos-app` el 2026-11-05 con el MCP de Supabase; allí quedó registrada con la versión `20261105073132` (en el repo es `20261105065324`). `get_advisors`: sin WARN nuevos.

**Secretos por versión de llaves (`<ref>`)**, cada uno de 32 caracteres hexadecimales (AES-128). Se crean una vez, desde el SQL editor del proyecto, sin pasar por el repo ni por la terminal:

```sql
select vault.create_secret('<32 hex aleatorios>', 'sdm_meta_<ref>');
select vault.create_secret('<32 hex aleatorios>', 'sdm_file_master_<ref>');
select vault.create_secret('<32 hex aleatorios>', 'sdm_app_master_<ref>');
```

Genera cada valor con `openssl rand -hex 16`. Respalda las tres llaves en un gestor de contraseñas: sin ellas los tags programados con esa versión no se pueden volver a configurar.

## 17. Delta 2: sello por QR del cliente (CHUG-47)

Migración `20261201021001_delta_2_mvp_qr.sql`, aplicada en `sellos-app` el 2026-11-30 (PR #5). Detalle del producto en [`MVP-2-DIAS.md`](./MVP-2-DIAS.md).

**Qué cambió**

- `businesses.one_stamp_per_day` (default `false`). El índice único `visits_one_per_day` se reemplazó por el trigger `visits_stamp_limit`, que bloquea la fila del `enrollment` y lanza el mismo 23505 con el constraint `visits_one_per_day` (así `grant_stamp_nfc` no cambia).
- `enrollments.qr_token` (64 hex, único). `authenticated` ya no tiene `SELECT` de tabla sobre `enrollments`, solo sobre `(id, business_id, customer_id, created_at)`: un `select *` da 42501. Tampoco puede insertar `qr_token`. El cliente obtiene su token con `get_my_card` y lo revoca con `rotate_qr_token`.
- `visits.method` es una columna generada (con `tag_id` = `nfc`, sin tag = `qr`) y `visits.granted_by` guarda al staff que escaneó.
- `profiles.birthdate` (se captura una vez; solo `service_role` la corrige), `marketing_opt_in` y `marketing_opt_in_at`, con el trigger `profiles_guard_changes` (los menores de 18 no activan marketing).
- `grant_stamp(p_qr_token, p_location_id)` es el sello por QR para el staff; el NFC pasó a `grant_stamp_nfc` (solo `service_role`, sin llamadores en v1).
- `request_redemption` y `confirm_redemption_by_code` reemplazan a `request_redemption`/`confirm_redemption`: código de 6 dígitos, `extensions.*` calificado y nombres de salida sin choque. Quedan resueltos los defectos de la §14. `redemptions.type` (`program` | `birthday`).
- Tabla `promotions` con RLS: una política por comando; gerente y dueño escriben, el staff lee, el cliente enrolado solo ve las vigentes.

**Advisors (`get_advisors`)**: sin cambios en INFO. En WARN, `authenticated_security_definer_function_executable` pasa a 7: `is_member_of`, `is_manager_of` y las 5 funciones de esta delta (`get_my_card`, `rotate_qr_token`, `grant_stamp`, `request_redemption`, `confirm_redemption_by_code`). Son intencionales: cada una valida `auth.uid()` o la membresía. `auth_leaked_password_protection` ya estaba.

**Nota:** el trigger de tope diario corre antes de la política de INSERT de `visits`. Un cliente que intenta insertar un sello propio recibe 42501, salvo que ya tenga un sello ese día en su propio `enrollment`, caso en que ve 23505. No filtra datos ajenos.

## 18. Conteo de `grant_stamp` (CHUG-49)

Migración `20261208000218_grant_stamp_count.sql`, aplicada en `sellos-app` el 2026-12-07 (PR #11).

`grant_stamp` contaba solo los sellos sin canje asociado, así que tras pedir un código de 6 dígitos la caja veía menos sellos que el cliente. Ahora cuenta los sellos libres y los amarrados a un canje `pending` o `expired`, igual que `src/lib/card/stamps.ts`. Solo cambia ese conteo: misma firma, mismos permisos y mismos tipos.

**Advisors (`get_advisors`)**: sin cambios.

## 19. Delta 3 (S9): dashboard del dueño (CHUG-26)

Migración `20261208092800_delta_3_dashboard.sql` (aplicada en `sellos-app` el 2026-12-08; advisors: 2 WARN nuevos intencionales, 9 en total) (pruebas en `supabase/tests/delta_3.test.sql`). Detalle del producto en [`MVP-2-DIAS.md`](./MVP-2-DIAS.md) S9.

**Funciones nuevas** (solo lectura, sin cambios de tablas ni políticas)

- `business_dashboard(p_business_id)`: siempre 1 fila con clientes inscritos, visitas confirmadas a 7 y 30 días (y su desglose QR/NFC), sellos activos, canjes `redeemed`, clientes recurrentes (2 o más visitas en 30 días) y clientes por rango de edad.
- `business_customers(p_business_id)`: lista de clientes (`enrollment_id`, nombre de pila, teléfono, visitas, sellos activos, última visita, fecha de alta), de la visita más reciente a la más antigua, con límite de 500.

**Quién las ejecuta**: `authenticated`, y dentro de la función solo el dueño o el gerente del negocio (`is_manager_of`). Staff (cuenta de caja), clientes, dueños de otro negocio y llamadas sin sesión reciben 42501. `anon` no tiene `EXECUTE` (se revocó de `PUBLIC` y de `anon`).

**Decisiones**

- `SECURITY DEFINER`, `STABLE` y `search_path` fijo: el teléfono vive en `auth.users` y la fecha de cumpleaños en `profiles`, que el rol `authenticated` no puede leer en conjunto.
- El teléfono sale completo porque `MVP-2-DIAS.md` §2 lo permite a dueño y gerente; el staff sigue viendo solo `•••• 1234` (`grant_stamp`).
- La edad solo sale en rangos (menos de 18, 18-24, 25-34, 35-44, 45 o más, sin fecha), calculados como en `guard_profile_changes` (comparar contra hoy menos N años, con la fecha de hoy en `America/Mexico_City`; sin `age()`). Ninguna función devuelve `birthdate`, edad individual, correo, `qr_token` ni `customer_id`.
- "Sellos activos" usan la misma regla que `grant_stamp` (§18) y la tarjeta: confirmados, no vencidos, y libres o amarrados a un canje `pending` o `expired`. Así el dueño ve los mismos números que el cliente y la caja.
- Las visitas se cuentan por `created_at`; las anuladas (`voided`) no cuentan. Los mensajes de error no llevan datos personales.
- El interruptor `businesses.one_stamp_per_day` (CHUG-50) no necesita función: lo cubre la política `businesses_update_managers`. Las pruebas confirman que el staff y el dueño de otro negocio no lo cambian (0 filas) y que dueño y gerente sí.

**Advisors (`get_advisors`)**: sin cambios en INFO. En WARN, `authenticated_security_definer_function_executable` sube en 2 (`business_dashboard` y `business_customers`), intencionales: cada una valida `auth.uid()` y `is_manager_of`.

## 20. Delta 4: login unificado (CHUG-55)

Migración `20261209042527_delta_4_login_account_kind.sql` (aplicada en `sellos-app` el 2026-12-08; pruebas en `supabase/tests/delta_4.test.sql`). Flujo en [`PLAN.md`](./PLAN.md) §3.2.

**Función nueva**: `login_account_kind(p_email text) returns text`. Devuelve `staff` (tiene membresía en `business_members`, con cualquier rol), `customer` (perfil con `privacy_accepted_at`) o `none` (sin cuenta, o con el registro a medias). Compara el correo sin mayúsculas ni espacios. La membresía se revisa primero porque toda cuenta tiene perfil (`handle_new_user`).

**Quién la ejecuta**: solo `service_role`, desde la Server Action del login con el cliente admin. Se revocó de `PUBLIC`, `anon` y `authenticated`: desde el navegador no sirve para enumerar correos. `authenticated` recibe 42501.

**Decisiones**

- `SECURITY DEFINER`, `STABLE` y `search_path` fijo, porque `auth.users` no se expone por la API.
- No devuelve ids, nombres ni roles concretos, solo el tipo de cuenta. El correo no se registra en logs.
- Revelar el tipo de cuenta en la pantalla de login es una decisión de Raúl (2026-12-08).

**Advisors (`get_advisors`)**: sin cambios (9 WARN, los mismos que en §19). La función no aparece en `authenticated_security_definer_function_executable` porque ni `anon` ni `authenticated` la pueden ejecutar.
