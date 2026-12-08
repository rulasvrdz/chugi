# Chugi: plan de acción definitivo del MVP (QR en v1, corte de 2 días)

**Estado:** aprobado por Raúl el 2026-11-30 · **S0 a S9 hechas (2026-12-08); S10 en curso: falta el QA de Raúl desde el celular** (actualizar al avanzar) · Punto de partida del plan: `origin/dev` en `ecf8b1c`, que ya incluía el NFC (CHUG-14, 15, 16) y el QR rotativo de caja (CHUG-22)
**Fuente de verdad** para retomar el trabajo en otra sesión. La delta 2 ya es la migración [`20261201021001_delta_2_mvp_qr.sql`](../supabase/migrations/20261201021001_delta_2_mvp_qr.sql) (S2 ✅ 2026-11-30, aplicada en `sellos-app`).

---

## 1. Contexto

El repo (Next.js + Supabase, fundaciones CHUG-10, 12 y 13, y el flujo NFC de la épica CHUG-2 ya construido) nació para un sello **NFC**. El MVP aprobado cambia el alcance: **sello por QR en v1 (NFC en v1.1)**, varios sellos por día por defecto, cumpleaños, promociones, y un corte testeable en **2 días**. Meta: que Raúl pueda, desde su celular, *registrarse → el staff lo escanea → ver el sello → juntar N → canjear → el staff confirma*.

Riesgos siempre presentes: fraude o duplicación de sellos, privacidad (LFPDPPP), adopción del restaurante. Piloto de 1 restaurante: sin overengineering.

## 2. Decisiones cerradas

| Tema | Decisión |
| --- | --- |
| Alta del cliente | El cliente se inscribe escaneando el **QR de alta del negocio**, que el dueño genera en su dashboard (S9): abre `/registro?negocio=<business_id>`. El id es un uuid público (no un secreto). Al terminar el registro se llama `get_my_card(business_id)`, que crea la inscripción, y el cliente llega a `/tarjeta`. Decidido por Raúl el 2026-12-07. |
| Sello | QR fijo del cliente (`enrollments.qr_token`, opaco, aleatorio, revocable; nunca el `user_id`). Lo escanea el staff y llama `grant_stamp(p_qr_token)`. |
| NFC | **No se borra, se desactiva.** El código ya existe en `dev` (ver §4 y §12). Para v1 no se enlaza ni se prueba: la caja deja de mostrar el QR rotativo, nadie programa tags y `QR_SECRET` deja de ser necesario. Las rutas `/t`, `/q` y `/sello` y las tablas y RPC quedan. `grant_stamp(uuid, uuid)` pasa a `grant_stamp_nfc` y se actualiza su único llamador (`/sello`). Sin feature flags (piloto): "desactivado" significa que nada lo enlaza. Regresa en v1.1. |
| Sellos por día | Varios por defecto. `businesses.one_stamp_per_day` (default `false`) lo limita; zona `America/Mexico_City` (ya existe `stamp_date`). |
| Cumpleaños | `profiles.birthdate`, bloqueada tras capturarla (trigger en la base). Regalo: semana = **±3 días** alrededor del cumpleaños, zona del negocio (29-feb → 28-feb en años no bisiestos). Regalo automático = backlog; se canjea con `redemptions.type='birthday'`. |
| Menores de 18 | **Pueden registrarse y sumar sellos**, con `marketing_opt_in` bloqueado en la base, casilla "mi tutor autoriza" en la UI y nunca individualizados en estadísticas. Revisión legal pendiente. |
| Despliegue | **Vercel Hobby** (decidido 2026-11-30). Rama `dev` en `chugi.rulasvrdz.com`, HTTPS necesario para la cámara del escáner. Proyecto `chugi` creado el 2026-12-06 (ver S0). |
| OTP del cliente en desarrollo | **Correo** (Supabase email OTP, SMTP de Gmail temporal y luego otro proveedor). El celular con números de prueba queda para antes de campo (junto con WhatsApp). Consecuencia: en desarrollo `auth.users.phone` es null y el teléfono enmascarado/completo aparece como null. |
| Git | Una story = rama `feature/CHUG-XX-…` = **PR hacia `dev`** (decisión de Raúl el 2026-11-30). Esto sustituye, para este sprint, la regla "sin PR" que `CLAUDE.md` tenía desde el 2026-11-05. Las stories en paralelo no se pisan. `main` solo se actualiza con el PR `dev → main` que aprueba Raúl. **Desde el 2026-12-08:** Claude hace el merge a `dev` cuando el CI está en verde, sin esperar aprobación; Raúl revisa después como QA. |
| Entorno | `sellos-app` es el entorno de desarrollo y pruebas, creado para eso (decisión de Raúl del 2026-12-06), sin datos reales y **sin Docker local**: Claude aplica migraciones con el MCP **después de CI en verde**, ejecuta pruebas y SQL de escritura ahí y registra la versión (ver §6). La base de producción será otra, nueva, que creará Raúl al cerrar el MVP. |
| Privacidad | Staff ve el teléfono enmascarado; dueño/gerente lo ve completo; edad solo por rangos; consentimiento de marketing separado (`marketing_opt_in`, `marketing_opt_in_at`). |
| Fuera del corte | Wallet (Apple/Google), notificaciones, regalo automático, alertas antifraude, estadísticas por edad, NFC. Se dejan ganchos de base (ver §4). |
| Jira | La clave es **`CHUG`** (no `CHUGI`). Crear las stories S1 a S10 en el proyecto antes de ramificar. |

## 3. Revisión de la propuesta anterior: qué se corrigió

Releí el SQL y el plan contra el repo y la base. Correcciones frente a lo que dije antes:

1. **Cálculo de edad (bug):** `age(birthdate) < interval '18 years'` es inexacto el día anterior al cumpleaños 18 (la comparación de intervalos normaliza 30 días/mes). Se reemplaza por `birthdate > (current_date - interval '18 years')::date`.
2. **WARN de advisors:** dije "5 nuevos"; son **3 nuevos netos** (`get_my_card`, `rotate_qr_token`, `grant_stamp(text,uuid)`). `request_redemption` y `confirm_redemption_by_code` reemplazan a `request_redemption` y `confirm_redemption`. Total esperado de `authenticated_security_definer_function_executable`: 7 (`is_member_of`, `is_manager_of`, las 5 nuevas/reescritas). Todos intencionales (cada RPC valida `auth.uid()` o la membresía).
3. **Pruebas pgTAP que rompe la migración** (no las había listado completas):
   - `delta_1.test.sql`: renombrar `grant_stamp` → `grant_stamp_nfc`; y como `one_stamp_per_day` ahora es `false`, las pruebas de `already_today` y del cambio de día **deben hacer `update businesses set one_stamp_per_day = true`** antes.
   - `function_privileges.test.sql`: `confirm_redemption(uuid,text)` desaparece; agregar las funciones nuevas.
   - `redemption_baseline.test.sql`: hoy afirma el defecto 42702; se reescribe para afirmar que el canje funciona.
   - `rls_isolation.test.sql`: revisar que ninguna consulta use `select *` sobre `enrollments` (ahora da 42501 para `authenticated`).
4. **Seed antes de la UI:** sin un programa activo `grant_stamp` falla. El seed demo pasa al **Día 1** (S4), no al Día 2.
5. **Cumpleaños al Día 1:** se captura en el registro (S5), no en el Día 2.
6. **Prerrequisito de OTP por correo:** el SMTP integrado de Supabase solo envía a miembros del equipo y con ~2 correos/hora, así que Raúl configuró **Gmail como SMTP temporal** en `sellos-app`. Límites de Gmail: unos 500 correos/día en cuentas personales y remitente fijo a la cuenta de Gmail (posible spam). Alcanza para pruebas; antes de campo se cambia de proveedor (Resend u otro) y se actualiza el inventario de proveedores de `PLAN.md` §6. Las plantillas con `{{ .Token }}` quedaron confirmadas el 2026-12-07 (ver las lecciones de S0). No hay Supabase local: las pruebas usan correos reales contra `sellos-app`.
7. **Credenciales de prueba en git (decisión de Raúl, 2026-12-07, que sustituye la del 2026-11-30):** `test-credentials.md` se versiona a propósito, también después de rotarlas, para poder probar desde otro equipo. Solo cuentas de prueba de `sellos-app`; las llaves de entorno nunca van al repo. Rotadas el 2026-12-07. No repetir las contraseñas en docs, PRs ni comentarios de Jira.
8. **Deriva de migraciones (resuelta al actualizar `dev`):** `get_sdm_app_key` ya está en el repo como `20261105065324_sdm_app_key.sql` (la base la registra como `20261105073132`; la diferencia está documentada en `configuracion-base-datos.md` §16). No hay nada que traer.
9. **Mi análisis inicial usaba un checkout de `dev` desfasado 13 commits.** Por eso dije que no había código NFC en `src/`. Sí lo hay (§12). Consecuencias: el renombre `grant_stamp` → `grant_stamp_nfc` obliga a tocar `/sello` y `tests/e2e/stamp.spec.ts`; la sección de la delta 2 en `configuracion-base-datos.md` es **§17** (la §16 ya está ocupada); y `/registro` ya existe como marcador de posición.

## 4. Brecha actual → MVP (resumen)

*Foto del 2026-11-30, antes de empezar. El avance vigente está en las notas de cada story (§7).*

| Pieza | Estado |
| --- | --- |
| Next.js, `@supabase/ssr`, login caja/dueño, `business:create`, CI, `proxy.ts`, RLS, helpers, `audit_log`, baseline + delta 1 con pgTAP | **Se conserva** |
| `/panel` | Cascarón → **se modifica** (S9) |
| `/caja` | Hoy muestra el QR rotativo de respaldo (`QrPanel`) y "aquí se validarán los canjes" → **se modifica**: escáner (S7) y canje (S8); `QrPanel` deja de usarse |
| `/registro` | Marcador de posición ("El registro llega pronto") → **se reemplaza** (S5) |
| `visits`, `profiles`, `enrollments`, `businesses`, `redemptions`, índice `visits_one_per_day`, `request_redemption`, `confirm_redemption`, `grant_stamp` | **Se modifican** (migración delta 2) |
| `get_my_card`, `rotate_qr_token`, `confirm_redemption_by_code`, `promotions`, `business_dashboard` | **Faltan** |
| `lib/auth/otp.ts`, `/tarjeta`, `/privacidad`, escáner, dashboard, seed demo | **Faltan** |
| NFC: tablas y RPC (`nfc_tags`, `tap_claims`, `create_tap_claim`, `get_sdm_keys`, `get_sdm_app_key`) y código (`/t`, `/sello`, `lib/sdm`, `lib/stamp`, `scripts/ntag424`, `scripts/program-tag.ts`, `tests/e2e/stamp.spec.ts`) | **Se conserva, desactivado** (ver §2 y §12) |
| QR rotativo de caja (CHUG-22: `/q`, `lib/qr`, `caja/qr-panel.tsx`, `caja/qr-actions.ts`, RPC `create_qr_claim`, `tap_claims.source='qr'`) | **Queda sin uso** en v1: el QR fijo del cliente lo reemplaza. No se borra; `/caja` deja de renderizarlo |
| Ganchos para después del corte | `marketing_opt_in(_at)`, `last_activity_at`, índice `visits(enrollment_id, created_at desc)` para "inactivos 7+ días". Límites (1/semana on demand) irán en `notification_log` más adelante. |

## 5. Migraciones

- **Delta 2** `20261201021001_delta_2_mvp_qr.sql` (S2 ✅ 2026-11-30, PR #5): ya está en `supabase/migrations/` y aplicada en `sellos-app`. Correcciones frente al borrador: `visits.method` es columna generada (con tag = nfc, sin tag = qr) y `authenticated` solo puede insertar `(business_id, customer_id)` en `enrollments`.
- **`grant_stamp_count`** `20261208000218_grant_stamp_count.sql` (S7 ✅ 2026-12-07, PR #11): el conteo de `grant_stamp` coincide con el de la tarjeta. Aplicada en `sellos-app`.
- **Delta 3** `20261208092800_delta_3_dashboard.sql` (S9 ✅ 2026-12-08, PR #14): `business_dashboard(p_business_id)` y `business_customers(p_business_id)`, `SECURITY DEFINER`, `is_manager_of`, `authenticated`. Aplicada en `sellos-app`; detalle en `configuracion-base-datos.md` §19.
  - Dashboard: registrados, visitas (7/30 días), sellos vigentes, canjes validados, con 2+ visitas en 30 días, edad **solo por rangos** (<18, 18-24, 25-34, 35-44, 45+).
  - Clientes: nombre de pila, teléfono **completo** (de `auth.users.phone`, null en desarrollo), visitas, última visita.
- Después de cada migración: `get_advisors` (security y performance), tipos regenerados con el MCP `generate_typescript_types` (si cambió alguna firma) y una sección nueva en `docs/configuracion-base-datos.md`.

## 6. Procedimiento para aplicar migraciones (sellos-app como dev)

1. Rama de la story, migración + pgTAP. No hay base local: las pruebas pgTAP corren en el CI (job `database`).
2. PR → CI verde (`checks` y `database`).
3. Aplicar con el MCP `apply_migration` (proyecto `czaitalplpjykopzfrak`). El MCP registra su propia versión: **renombrar el archivo a la versión registrada** (`list_migrations`), como se hizo en CHUG-13 (commit `90ebaff`).
4. `get_advisors`, regenerar tipos, comentar en Jira, merge del PR.
5. Producción real (`main`): solo Raúl aplica migraciones. `sellos-app` seguirá siendo el entorno de desarrollo y nunca tendrá datos reales; la producción vivirá en una base nueva que crea Raúl.

## 7. Stories (cada una completable en una sesión)

Leyenda: **Dep** = depende de. Las que comparten dep pueden correr **en paralelo en sesiones separadas**, tocando archivos distintos.

**Mapeo a Jira (proyecto `CHUG`, 2026-11-30).** Las stories nuevas llevan la etiqueta `mvp-qr`. Las existentes se reutilizaron con un comentario de alcance.

| Story | Jira | Épica | Origen | Rama y merge |
| --- | --- | --- | --- | --- |
| S0 | CHUG-11 (parte Vercel) | CHUG-1 | Existente | `chore/CHUG-11-vercel` · `bcf805e` (#9) |
| S1 | CHUG-46 | CHUG-1 | Nueva | en `dev` · `02d5da5`, `3fe2979` |
| S2 | CHUG-47 | CHUG-1 | Nueva | `feature/CHUG-47-delta-2-mvp-qr` · `fa61882` (#5) |
| S3 | CHUG-20 (pgTAP del canje) | CHUG-5 | Existente | `feature/CHUG-20-pgtap-canje` · `bbcf44d` (#6) |
| S4 | CHUG-48 | CHUG-1 | Nueva | `feature/CHUG-48-seed-demo` · `bccffcf` (#7) |
| S5 | CHUG-17 | CHUG-3 | Existente | `feature/CHUG-17-registro-cliente` · `8c0cfcc` (#8) |
| S6 | CHUG-18 | CHUG-3 | Existente | `feature/CHUG-18-tarjeta` · `06296e2` (#10) |
| S7 | CHUG-49 | CHUG-2 | Nueva | `feature/CHUG-49-escaner-caja` · `71a9449` (#11) |
| S8 | CHUG-21 | CHUG-5 | Existente | `feature/CHUG-21-canje-caja` · `5181767` (#12) |
| S9 | CHUG-26 (dashboard), CHUG-32 (promociones), CHUG-50 (toggle diario) | CHUG-4, CHUG-6 | Existentes y nueva | `feature/CHUG-26-dashboard-dueno` · `6b624d9` (#14); borrar promociones: `fix/CHUG-32-borrar-promocion` · `5648a46` (#15) |
| S10 | CHUG-51 | CHUG-1 | Nueva | `feature/CHUG-51-cierre-e2e` · `6d1b725` (#16); falta el QA de Raúl desde el celular |

CHUG-22 (QR rotativo) queda sin uso en v1. CHUG-14, 15, 16 y 22 tienen el código hecho pero siguen en "Por hacer"; Raúl decide cuándo moverlas.

**Pendientes que el corte dejó fuera** (criterios originales de stories ya en Listo; creados el 2026-12-08):

| Jira | Qué | Viene de | Antes de |
| --- | --- | --- | --- |
| CHUG-52 | Turnstile en el registro y proveedor de correo definitivo (hoy Gmail); verificar espera entre envíos y vigencia del código | CHUG-17 | Abrir el registro a clientes reales |
| CHUG-53 | Mostrar en `/tarjeta` cuándo vencen los sellos | CHUG-18 | Que venzan los primeros sellos reales |

### Día 0 (paralelo, Raúl, sin código)

**S0 · Prerrequisitos de entorno.** SMTP en Supabase Auth de `sellos-app` **con Gmail, temporal (hecho por Raúl; cambio de proveedor pendiente, p. ej. Resend con dominio verificado)** + plantilla de OTP con `{{ .Token }}` (código de 6 dígitos, no magic link). Site URL y redirects de `chugi.rulasvrdz.com` (y `http://127.0.0.1:3000` para local).
**Vercel (por confirmar si existe; Raúl no lo recordaba):** crear el proyecto (plan Hobby), importar `rulasvrdz/chugi`, asignar la rama `dev` al dominio `chugi.rulasvrdz.com` (CNAME en Cloudflare, modo "DNS only"), y cargar las variables `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (sensible) y `AUTH_OTP_CHANNEL=email`, todas apuntando a `sellos-app`. `QR_SECRET` ya no hace falta en v1.
*Listo cuando:* `https://chugi.rulasvrdz.com/login` carga por HTTPS y llega un correo OTP real a tu bandeja desde el entorno de desarrollo.
*Avance 2026-12-06:* proyecto `chugi` creado en Vercel (Hobby, equipo `rulas-vrdz-lab`), repo conectado, 11 variables cargadas (las 3 de Supabase y `AUTH_OTP_CHANNEL` en los tres entornos; `SUPABASE_SECRET_KEY` solo en Production y Preview, como secreta), dominio agregado y asignado a la rama `dev`, CNAME `chugi` en Cloudflare en modo "DNS only". ✅ 2026-12-07: `https://chugi.rulasvrdz.com` sirve la rama `dev` por HTTPS, Vercel Authentication desactivada (hay un socio que también prueba; solo datos de prueba) y el CI pasa a Node 26 para coincidir con Vercel. El código llega por correo y el registro de punta a punta funciona.
*Lecciones de S0:* (1) en PowerShell 5.1, pasar un valor por tubería a la CLI de Vercel le antepone un BOM (U+FEFF): cargar las variables por la API (`vercel api /v10/projects/chugi/env`) con el cuerpo en UTF-8 sin BOM y verificar la longitud al bajarlas. (2) `signInWithOtp` de un correo nuevo usa la plantilla **Confirm sign up**, y la de un correo existente usa **Magic Link**: las dos deben llevar `{{ .Token }}`. (3) Si el correo sigue llegando con la plantilla de fábrica tras guardar, reiniciar el SMTP personalizado en Auth.

### Día 1

**S1 · Documentación** (`docs/mvp-qr`). Guardar este plan como `docs/MVP-2-DIAS.md` y el SQL como `docs/mvp/delta-2.draft.sql`; actualizar `CLAUDE.md`, `docs/PLAN.md` y `docs/BRIEF.md` (lista en §8). Sin código ni migraciones. *Criterios:* los tres documentos coinciden con §2; `pnpm format:check` pasa; el plan indica el estado real de `dev`. ✅ 2026-11-30.

**S2 · Delta 2** (`feature/CHUG-XX-delta-2-mvp-qr`). Dep: S1. Mover el borrador a `supabase/migrations/`, actualizar las 4 suites pgTAP de §3.3 (más `sdm_app_key.test.sql` si lista funciones), **cambiar `rpc('grant_stamp')` por `grant_stamp_nfc` en `src/app/(cliente)/sello/page.tsx` y en `tests/e2e/stamp.spec.ts`**, y añadir `supabase/tests/delta_2.test.sql`:
  - El cliente **no puede** insertar en `visits` ni actualizar `qr_token`; no lee `qr_token` de `enrollments` (42501).
  - Staff de **otro** negocio no puede otorgar (`invalid qr token`); sin sesión no puede; un token inexistente da el mismo error.
  - `grant_stamp`: varios sellos el mismo día con el toggle apagado; con el toggle encendido el segundo es `already_today`; 23:59 vs 00:01 CDMX dan dos sellos; escribe en `audit_log` sin PII.
  - `birthdate`: se captura una vez, el cliente no puede cambiarla ni poner fecha futura; `service_role` sí puede; menor de 18 no puede activar marketing; `marketing_opt_in_at` se mueve solo al cambiar el consentimiento.
  - `rotate_qr_token`: el token anterior deja de funcionar; otro cliente no puede rotar el mío.
  - `promotions`: manager/owner CRUD; staff solo lee; cliente enrolado lee solo activas y vigentes; cliente no enrolado no ve nada.
  - Privilegios: `anon` no ejecuta ninguna función nueva; `grant_stamp_nfc` solo `service_role`.
  *Listo cuando:* CI verde, aplicada en `sellos-app`, advisors explicados (§3.2), tipos regenerados, `configuracion-base-datos.md` §17 escrita.

**S3 · pgTAP del canje.** Dep: S2. Ciclo completo: sellos FIFO, código de 6 dígitos, pedir otro código cancela el anterior y libera sellos, código vencido, doble canje, canje de otro negocio rechazado, bloqueo tras 10 fallas, el cliente no puede confirmar. Corregir lo que salga. *Listo:* defectos 1 a 3 de §14 marcados como resueltos en la doc. ✅ 2026-11-30: `supabase/tests/redemption_cycle.test.sql` (24 pruebas).

**S4 · Seed demo.** Dep: S2. `scripts/seed-demo.ts` (`pnpm demo:seed`, reutiliza `scripts/create-business.ts`): 1 negocio, sucursal, **programa activo** (N=4, TTL 90 días, premio de ejemplo), 1 owner, 1 staff, 2 clientes (correo, `email_confirm`). Idempotente, imprime credenciales una sola vez, nunca datos reales, solo Supabase local o `sellos-app`. *Listo:* corre dos veces sin duplicar. ✅ 2026-11-30: `scripts/seed-demo.ts` (`pnpm demo:seed`); negocio `cafe-demo`, programa de 4 sellos, dueño, caja y 2 clientes.

**S5 · Registro del cliente.** Dep: S2 (tipos), S0. Reemplaza el marcador de `src/app/(cliente)/registro/page.tsx`. `src/lib/auth/otp.ts` con `AUTH_OTP_CHANNEL=email` (el módulo aísla el canal), `/registro` (correo → código de 6 dígitos con `autocomplete="one-time-code"`), captura de **cumpleaños** (única vez; aviso de que no se podrá cambiar), consentimiento del aviso de privacidad (`privacy_*`), casilla de marketing separada (oculta/forzada en `false` para menores) y casilla de tutor para menores; añadir `/tarjeta` al `matcher` de `src/proxy.ts` (`/registro` y `/sello` ya están); `/privacidad` con aviso simplificado. Validación con Zod. *Listo:* un cliente nuevo se registra de punta a punta; cambiar la fecha desde el cliente de Supabase falla. 2026-11-30: código y pruebas unitarias listos (PR de CHUG-17); ✅ 2026-12-07: probado a mano en `chugi.rulasvrdz.com` con un correo real; al terminar el registro redirige a `/tarjeta`, que es S6 y aún no existe (404 esperado).

**S6 · `/tarjeta`.** Dep: S2, S4. Server Component: llama `get_my_card`, dibuja el QR **en el servidor** con `qrcode` (ya instalado por CHUG-22; SVG, contenido `chugi:<token>`), progreso `k de N`, promociones activas, botón **Canjear** (llama `request_redemption`, muestra los 6 dígitos grandes con cuenta regresiva de 5 min) y "Generar QR nuevo" (`rotate_qr_token`). Sin PII en logs. *Listo:* con un cliente del seed se ve el QR y el progreso.
*Avance 2026-12-07 (CHUG-18):* implementada. `/registro` acepta `?negocio=<uuid>` (validado con Zod, campo oculto en los dos pasos) e inscribe al terminar; `/tarjeta` lee la primera inscripción del cliente (piloto de 1 negocio), cuenta como disponibles los sellos libres o amarrados a un canje `pending` o `expired` (si no, un código vencido dejaría al cliente en "0 sellos" y sin poder pedir otro), y redirige a `/registro` sin sesión. El texto de estado vive en `src/lib/card/status.ts` (provisional; se afina cuando Raúl quiera). Sin migraciones.
✅ 2026-12-07 (PR #10): probado por Raúl en el preview con el link del negocio y 4 sellos de prueba: alta, QR, progreso, código de 6 dígitos, generar otro código y generar QR nuevo. El código no sobrevive a una recarga (la base solo guarda su hash); se pide otro. No se probó en pantalla el vencimiento a los 5 min (cubierto por pruebas unitarias).

### Día 2

**S7 · `/caja` escáner.** Dep: S2, S4. Escáner con la cámara del navegador (`qr-scanner`; requiere HTTPS; manejar permiso denegado con mensaje claro), ignora QR sin prefijo `chugi:`, llama `grant_stamp` (mensajes nuevos en `lib/stamp`, junto a `describeStampOutcome`, que lee `claim_result`; el nuevo RPC devuelve `stamp_result`), quita `QrPanel` de `/caja` y muestra "✅ Sello k de N · <nombre de pila> · •••• 1234" (null en desarrollo) o "Ya tiene sello hoy". Un tap para escanear el siguiente. *Listo:* desde un celular, escanear la tarjeta de un cliente suma un sello.
*Avance 2026-12-07 (CHUG-49, PR #11):* implementado en `/caja` (`scanner.tsx`, `scan-actions.ts`, `src/lib/stamp/scan.ts`). Una lectura da un solo sello. Incluye la migración `20261208000218_grant_stamp_count.sql` (aplicada en `sellos-app`). Las cuentas de Café Demo están en `test-credentials.md`. 
✅ 2026-12-07: probado por Raúl desde un celular contra el preview: se registra el sello, se ve el conteo y aumenta con cada registro. Verificado en `audit_log`: 3 escaneos, sin sellos dobles y solo uuids. No se probaron en pantalla el QR ajeno ni el permiso de cámara negado (cubiertos por pruebas unitarias).

**S8 · `/caja` canje.** Dep: S2, S3. Teclado numérico de 6 dígitos → `confirm_redemption_by_code` → "✅ Premio válido: <premio>" o el motivo; mensaje de `rate_limited`. *Listo:* el canje del cliente se confirma y sus sellos quedan consumidos.
*Avance 2026-12-07 (CHUG-21):* implementado en `/caja` (`redeem-form.tsx`, `redeem-actions.ts`, `src/lib/redemption/confirm.ts`). El negocio sale de la sesión del staff. Sin migraciones.
✅ 2026-12-07 (PR #12): probado por Raúl de punta a punta: el código sirve una sola vez y al canjear se consumen los sellos. Verificado en `sellos-app`: canje `redeemed` confirmado por la caja, 4 sellos por canje y auditoría sin código ni datos personales. No se probó en pantalla el bloqueo por 10 fallas (cubierto por pgTAP).

**S9 · Dashboard del dueño.** Dep: S2. Migración delta 3 (después de `grant_stamp_count`) + pgTAP (el staff **no** puede ejecutarlas; otro negocio tampoco), `/panel` con métricas de solo lectura, lista de clientes (teléfono completo para owner/manager), **CRUD de promociones** y el **toggle "1 sello por día"** (`update businesses`, ya cubierto por RLS de managers). Edad solo por rangos. **QR de alta del negocio:** `/panel` muestra el QR (y el link para imprimir) de `https://<dominio>/registro?negocio=<business_id>`, solo para owner y manager; es la única forma de que un cliente se inscriba. *Listo:* el dueño ve cifras que coinciden con el seed, puede crear/pausar una promoción, activar el toggle y descargar el QR de alta, y un cliente nuevo que lo escanea llega a su tarjeta.
*Avance 2026-12-08 (turno nocturno con agentes; CHUG-26, 32 y 50):* implementada y en `dev`. Delta 3 con pgTAP (`delta_3.test.sql`, 31 pruebas) aplicada en `sellos-app`; los sellos vigentes del dashboard usan la misma regla que `grant_stamp` y la tarjeta. `/panel` muestra métricas, QR de alta (con `/panel/qr-alta` para imprimir), enlace a promociones, toggle y lista de clientes; `/panel/promociones` crea, edita, pausa, reactiva y borra. Probado en `sellos-app` con SQL como cada rol (transacciones revertidas): staff, cliente, otro negocio y sin sesión dan 42501; el toggle encendido da `already_today` en el segundo escaneo; la caja no cambia el toggle ni crea o borra promociones; cifras de Café Demo coinciden. Sin sesión, las rutas nuevas redirigen a `/login`. **No probado con sesión en el navegador** (Claude no escribe contraseñas en `chugi.rulasvrdz.com`): queda para el QA de Raúl. El QR de alta toma el dominio de la petición: imprimirlo desde `chugi.rulasvrdz.com`, no desde un preview.

**S10 · Cierre y prueba punta a punta.** Dep: S5 a S9. Recorrido real desde el celular (§9), Playwright de humo mínimo (login de caja y dueño + carga de `/tarjeta`), `PLAN.md`/`CLAUDE.md` finales, comentarios en Jira. *Listo:* se cumple la definición de terminado.

**Orden y recortes.** S1 → S2 → (S3, S4, S5 en paralelo) → S6 → (S7, S8, S9 en paralelo) → S10. El Día 1 es apretado: si se atrasa, el CRUD de promociones y las métricas de S9 pasan al final del Día 2 sin afectar la ruta crítica.

## 8. Cambios de documentación (S1)

- **`CLAUDE.md`:** descripción (QR en v1, NFC en v1.1 desactivado); stack (`qrcode`, `qr-scanner`); `AUTH_OTP_CHANNEL=email|phone-test|whatsapp`; datos personales (cumpleaños, `marketing_opt_in`, staff enmascarado / dueño completo, edad por rangos, menores); estructura de rutas (`tarjeta/`, `registro/`, escáner en `caja/`); comandos nuevos (`pnpm demo:seed`); `/t` y `lib/sdm` pasan a "NFC, desactivado en v1"; Flujo de Git con la regla del sprint (PR hacia `dev`); apuntar a `docs/MVP-2-DIAS.md`. (La clave `CHUG` y la frase rota de `main` ya se corrigieron en `dev`.)
- **`docs/PLAN.md`:** marcar §3.1 (tap NFC) y §3.5 (QR rotativo) como **diferidos a v1.1 / reemplazados**; nuevo flujo del QR del cliente y registro por correo; **§4.5** con la delta 2; §5 con las capas del QR fijo (token opaco revocable, solo el staff otorga, auditoría, toggle diario) y el riesgo residual de **colusión del staff** (cuenta compartida "Caja"); §6 con cumpleaños, marketing, menores, teléfono completo para el dueño y rangos de edad; §8 con el orden de este documento.
- **`docs/BRIEF.md`:** alcance v1 (sello QR Must, NFC v1.1), regla "1 sello por día" configurable, reescribir el argumento "el sello que no se puede falsificar" (ya no es un link de un solo uso por tap), Wallet y notificaciones al siguiente corte, cumpleaños y promociones, métricas ajustadas.
- **`docs/configuracion-base-datos.md`:** §17 con la delta 2 (qué cambió, decisiones, advisors). Se escribe en S2, no en S1.

## 9. Verificación punta a punta (definición de terminado)

1. `pnpm lint`, `pnpm format:check`, `pnpm typecheck` y `pnpm test` en verde en local y en CI; pgTAP en verde en el CI.
2. `get_advisors` sin WARN nuevos más allá de los 3 explicados (§3.2).
3. En `chugi.rulasvrdz.com` (o preview), desde el celular de Raúl: registrarse con correo → el staff (cuenta Caja, otro celular) escanea el QR → "Sello 1 de N" → repetir hasta N → **Canjear** → el staff teclea los 6 dígitos → confirmado; los sellos se consumen.
4. Con el toggle "1 sello por día" encendido, el segundo escaneo del día responde "Ya tiene sello hoy".
5. Un staff de otro negocio y un cliente no pueden otorgar sellos (cubierto por pgTAP).
6. Sin PII en logs, sin secretos en el diff, y `CLAUDE.md` + `PLAN.md` actualizados.

## 10. Riesgos abiertos

| Riesgo | Mitigación |
| --- | --- |
| Colusión del staff (cuenta compartida "Caja": `audit_log` dice "Caja") | Aceptado en el piloto; el toggle diario ayuda; alertas antifraude y cuentas por persona en backlog |
| Cámara en iOS Safari (HTTPS, permiso) | Usar el dominio HTTPS; mensaje claro si se niega el permiso |
| QR filtrado por el cliente | `rotate_qr_token`; solo el staff puede sellar |
| Fuerza bruta del código de canje | 10 fallas / 10 min por usuario, código de 5 min, `audit_log` |
| Menores de 18 | Marketing bloqueado en la base + revisión legal del aviso antes de campo |
| SMTP de Gmail temporal (límite diario, posible spam, remitente personal) | Aceptado para pruebas; cambiar de proveedor antes de campo |
| Credenciales de prueba en git (repo público) | Decisión de Raúl (§3.7): son cuentas de prueba sin datos reales. Producción será otra base, con credenciales que nunca van al repo |
| Deriva de versiones de migración | §6 paso 3 |
| Límite de canje por cuenta compartida: 10 fallas en 10 min frenan a toda la caja | Aceptado en el piloto; el mensaje en pantalla lo explica |
| El renombre `grant_stamp` rompe `/sello` y su e2e si se olvida | S2 los actualiza en el mismo PR; CI (`typecheck` y e2e) lo detecta |

## 11. Cómo retomar en otra sesión

1. Leer `CLAUDE.md` y este documento (`docs/MVP-2-DIAS.md`); no re-descubrir lo ya decidido en §2.
2. `git log --oneline -15` y `list_migrations` del proyecto `czaitalplpjykopzfrak` para saber qué story va.
3. Tomar la siguiente story sin dependencias pendientes de §7; **proponer el enfoque antes de implementar** (regla de `CLAUDE.md`).
4. Al terminar: resumen (qué cambió, cómo se probó, qué falta), comentario en Jira, y marcar la story aquí (añadir `✅ <fecha> <PR>`).

---

## 12. Inventario del NFC existente en `dev` (desactivado en v1)

No se borra nada. Sirve para reactivarlo en v1.1 sin redescubrirlo.

| Qué | Dónde | Estado |
| --- | --- | --- |
| Validación del tap (descifrado PICC, CMAC, contador) | `src/app/(cliente)/t/route.ts`, `src/lib/sdm/*` | Hecho (CHUG-15); sin enlaces desde la UI |
| Cobro del claim y pantalla de resultado | `src/app/(cliente)/sello/page.tsx`, `src/lib/stamp/*`, `src/components/stamp-card.tsx` | Hecho (CHUG-16); llama `grant_stamp`, pasa a `grant_stamp_nfc` en S2 |
| QR rotativo de respaldo | `src/app/(cliente)/q/route.ts`, `src/lib/qr/*`, `src/app/(panel)/caja/qr-panel.tsx`, `qr-actions.ts` | Hecho (CHUG-22); `/caja` deja de renderizarlo en S7; `QR_SECRET` ya no se necesita |
| Programar tags NTAG 424 DNA | `scripts/program-tag.ts`, `scripts/ntag424/*`, `pnpm tag:program`, `get_sdm_app_key` | Hecho pero **sin probar con un chip real** (`scripts/ntag424/LEEME.md`) |
| e2e del flujo `/sello` | `tests/e2e/stamp.spec.ts` | 4 pruebas se saltan sin variables `E2E_SUPABASE_*` |
| Pendientes de hardware y llaves en Vault | `PENDIENTES-CHUG-2.md` (secciones 2 a 5) | **Aplazados a v1.1** |

De `PENDIENTES-CHUG-2.md`, la sección 6 (`/registro` es un marcador de posición) es justo S5. Los demás pendientes de ese archivo no bloquean el MVP por QR.

**Reactivar el NFC (v1.1):** volver a enlazar `/t`, programar tags con `pnpm tag:program`, crear las llaves en Vault y decidir si el QR rotativo de caja se conserva como respaldo.

---

## Apéndice A: delta 2

Vive en [`supabase/migrations/20261201021001_delta_2_mvp_qr.sql`](../supabase/migrations/20261201021001_delta_2_mvp_qr.sql). Validada con `supabase db reset` y `supabase test db` (192 pruebas) y aplicada en `sellos-app`.
