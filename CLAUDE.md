# CLAUDE.md: Chugi

## Pruebas
Las credenciales de las cuentas de prueba (dueño y caja) están en @test-credentials.md. Son solo de prueba y sin valor real; las credenciales reales nunca se suben al repo.

## Qué es Chugi

Plataforma de lealtad para negocios físicos: el cliente suma una visita **sin descargar nada**.
**v1 (MVP, desde 2026-11-30):** la tarjeta es una web con un **QR fijo del cliente** que el staff escanea con la cámara de su celular; el premio se canjea con un código de 6 dígitos que el staff teclea. **El sello NFC en caja y las tarjetas de Apple/Google Wallet llegan en v1.1**; su código ya existe en el repo pero está desactivado (no se borra).
El piloto corre con **1 restaurante**, solo web, sobre una base multi-negocio.
**Estado (2026-12-08):** el MVP por QR está completo (S0 a S10). Raúl aprobó el QA desde el celular el 2026-12-08. Lo siguiente es crear la base oficial y hacer el PR `dev → main`.

**Plan vigente del MVP (léelo antes de tomar una story):** [`docs/MVP-2-DIAS.md`](docs/MVP-2-DIAS.md). Tiene las decisiones cerradas, las stories S0 a S10 con criterios y cómo retomar en otra sesión.

**Docs clave (léelos antes de proponer cambios):**

- [`docs/BRIEF.md`](docs/BRIEF.md): producto, alcance v1, MoSCoW, reglas del piloto y métricas.
- [`docs/PLAN.md`](docs/PLAN.md): arquitectura, flujos, delta del esquema, seguridad, privacidad y orden de construcción.
- [`docs/configuracion-base-datos.md`](docs/configuracion-base-datos.md): esquema de Supabase aplicado (`sellos-app`), RLS, RPC y lecciones de seguridad. Su sección 13 queda reemplazada por `PLAN.md`.

## Stack

Next.js (App Router, TypeScript strict) en Vercel · Supabase (`sellos-app`: Postgres + RLS + Auth + Vault) · código de registro por **correo en desarrollo** (Supabase email OTP; SMTP de Gmail temporal, luego otro proveedor) y por **WhatsApp en campo** (Twilio Verify; el celular con números de prueba de Supabase es un paso intermedio), aislado en `src/lib/auth/otp.ts` con `AUTH_OTP_CHANNEL` (`email` | `phone-test` | `whatsapp`) · `qrcode` (dibuja el QR del cliente en el servidor) y `qr-scanner` (cámara del staff) · v1.1: `passkit-generator` (Apple Wallet), API de Google Wallet y NFC · Tailwind · Zod · Vitest · pgTAP · Playwright · pnpm.

**Planes:** Vercel Hobby + Supabase Free hasta que Raúl indique el cambio a Pro. No propongas funciones que requieran plan de pago sin avisarlo.

## Comandos

| Para qué | Comando |
| --- | --- |
| Instalar dependencias | `pnpm install` |
| Base de datos de desarrollo | **Siempre el proyecto remoto `sellos-app`** (`czaitalplpjykopzfrak`). **No se levanta Docker ni Supabase local** (`supabase start` y `db reset` no se usan en esta máquina, por decisión de Raúl el 2026-12-06) |
| App en local | `pnpm dev` |
| Lint / formato / tipos | `pnpm lint` · `pnpm format` (`format:check` en CI) · `pnpm typecheck` |
| Pruebas unitarias | `pnpm test` |
| Pruebas de base (RLS, RPC) | pgTAP en el CI (job `database`); en dev también se pueden ejecutar pruebas contra `sellos-app` con el MCP (ver "Entornos") |
| Pruebas e2e de humo | `pnpm test:e2e` |
| Nueva migración | `pnpm supabase migration new <descripcion>` |
| Alta de negocio y cuentas (dueño + caja) | `pnpm business:create --name … --slug … --location … --owner-email … --caja-email …` (lee `.env.local`; imprime las contraseñas una sola vez) |
| Tipos de la base | MCP `generate_typescript_types` sobre `sellos-app` (`pnpm db:types` requiere Docker y no se usa) |

**Despliegue:**

- Cada PR genera un preview en Vercel, conectado a `sellos-app` (el proyecto de desarrollo).
- La rama `dev` se publica en **`chugi.rulasvrdz.com`** (DNS en Cloudflare, modo "DNS only"), con el mismo proyecto de Supabase.
- Vercel (plan Hobby) es el despliegue decidido el 2026-11-30. El proyecto `chugi` existe (equipo `rulas-vrdz-lab`, repo `rulasvrdz/chugi` conectado, rama de producción `main`) y `chugi.rulasvrdz.com` está asignado a la rama `dev`. Las variables de los tres entornos apuntan a `sellos-app` hasta que exista la base oficial.
- Un merge a `main` despliega a producción (base oficial por crear, dominio por definir).

**Entornos de base de datos (decisión de Raúl, 2026-12-06):**

- **`sellos-app` (`czaitalplpjykopzfrak`) es el entorno de desarrollo y pruebas, creado específicamente para eso.** Nunca tendrá datos reales. Claude puede ahí, con el MCP de Supabase: aplicar migraciones (después de que el CI esté en verde), ejecutar SQL de prueba (lecturas y escrituras), correr el seed demo y ejecutar pruebas. Sin Docker ni base local.
- **Producción será una base nueva y oficial que Raúl creará cuando el MVP esté listo.** Solo ahí vivirán datos reales. Sus migraciones **solo las aplica Raúl**, después del merge a `main`. Claude nunca aplica migraciones ni ejecuta SQL de escritura contra producción, ni por CLI ni por MCP.
- Antes de cualquier SQL de escritura, Claude confirma que el `project_id` es `czaitalplpjykopzfrak`. Si el proyecto es otro, se detiene y avisa.
- Al crear la base oficial, actualizar este documento, `docs/MVP-2-DIAS.md` §2 y §6 y las variables de Vercel de producción.

## Estructura de carpetas

```
src/
  app/
    (cliente)/        registro/ (QR de alta), tarjeta/ (QR, progreso, canje; ?negocio= elige la tarjeta),
                      perfil/ (mis tarjetas y "Vincular tarjeta"), privacidad/
                      NFC (desactivado en v1): t/ (validación del tap), sello/, q/ (QR rotativo de caja)
    (panel)/          login/ (login unificado de todos: correo, luego contraseña, código o registro),
                      panel/ (dueño/gerente: dashboard, toggle "1 sello por día", QR de alta; promociones/, qr-alta/),
                      caja/ (cuenta compartida: escáner de QR y canje)
    api/wallet/       v1.1: apple/ (pase + web service PassKit), google/
  lib/
    auth/             otp.ts (único lugar que sabe si el código va por correo, celular o WhatsApp)
    supabase/         server.ts, browser.ts, admin.ts (service_role: solo servidor)
    panel/            dashboard, promociones, ajustes y URL de alta del panel del dueño
    stamp/, qr/, sdm/ NFC y QR rotativo (desactivados en v1)
    wallet/           v1.1: apple/, google/, update.ts
  components/
supabase/
  migrations/         una migración por cambio, nunca editar una ya aplicada
  tests/              pgTAP
  seed.sql            solo datos sintéticos para local
scripts/              programar tags, alta de negocio, borrado ARCO
tests/e2e/            Playwright
docs/
```

## Convenciones de código

- **Idioma:** identificadores, tablas y columnas en inglés (como el esquema existente). UI, docs, commits y PRs en español.
- TypeScript `strict`, sin `any`. Toda entrada externa (query params, formularios, webhooks) se valida con Zod.
- Server Components por defecto. `"use client"` solo cuando haga falta interacción.
- Las reglas de negocio críticas (1 sello por día, anti-replay, canje) viven **en la base** (constraints y RPC). La UI solo traduce resultados.
- Los módulos que usan `service_role` empiezan con `import 'server-only'`.
- Los tipos de la base se generan (MCP `generate_typescript_types`), no se escriben a mano.
- Commits: `tipo(CHUG-XX): descripción` (`feat`, `fix`, `chore`, `docs`, `test`, `refactor`).

## Flujo de Git

- **Una story de Jira = una rama `feature/CHUG-XX-descripcion-corta`**, que se integra a `dev` **sin PR**.
- **Sprint del MVP (desde 2026-11-30, decisión de Raúl):** cada story de `docs/MVP-2-DIAS.md` va por **PR hacia `dev`**, no por integración directa. Esto prevalece sobre la regla anterior mientras dure el sprint.
- **Desde el 2026-12-08 (decisión de Raúl):** Claude abre el PR hacia `dev`, espera el CI en verde (`checks` y `database`) y **hace el merge él mismo**, sin esperar aprobación. Raúl revisa después en `chugi.rulasvrdz.com`, como QA.
- Las ramas salen de `dev` actualizado (haz `git fetch` primero: `dev` avanza entre sesiones). Para bugs: `fix/CHUG-XX-…`. Para documentación sin story: `docs/…`.
- Al terminar la tarea: commit, push a `dev` y comentario en la tarea de Jira. No hace falta pedir aprobación previa a Raúl para ese commit y push.
- **Nunca hacer push directo a `main`.** `dev → main` es un PR que aprueba Raúl.
- Las migraciones necesarias se aplican solo en el entorno de dev (`sellos-app`), con el CI en verde. Al final se informa qué migración se aplicó y qué modificó. Producción sigue siendo solo de Raúl.

## Jira (proyecto `CHUG`)

Misma forma de trabajo que en Saderma.

- Al completar una tarea, agregar un **comentario** que empiece con `Claude changes:` y diga qué se hizo, cómo se probó y qué falta. **No** editar la descripción.
- Incluir siempre la **rama y el commit**: el merge commit si ya está en `dev`; el commit de la rama si el PR está sin aprobar.
- Mezclada a `dev` → **Listo**. Con PR sin aprobar se queda en **En curso** (este proyecto no tiene "En revisión").
- Antes de pasar a Listo, comparar contra los criterios de la descripción y anotar los que no se cumplieron.
- La misma rama y merge se anotan en la tabla de stories de `docs/MVP-2-DIAS.md`.
- Lo que quede sin hacer se vuelve una tarea nueva en "Por hacer", con la etiqueta `origen-claude`, enlazada a la de origen (confirmar con Raúl antes de crearla).

## Seguridad (no negociable)

1. **RLS habilitado en todas las tablas**, incluidas las nuevas. Una tabla sin políticas queda en deny-by-default, a propósito y documentado.
2. **`service_role` solo en el servidor** (Route Handlers, Server Actions, scripts). Nunca en el cliente, en `NEXT_PUBLIC_*` ni en logs.
3. **Secretos fuera del repo:** variables de entorno de Vercel o `.env.local` (en `.gitignore`). Las llaves de los tags van en Supabase Vault. Se commitea `.env.example` sin valores.
4. **Al revocar permisos de una función, revocar también de `PUBLIC`.** Toda función nueva hereda `EXECUTE` para `PUBLIC`, y `revoke … from anon` solo no tiene efecto. Secuencia obligatoria:
   ```sql
   revoke execute on function public.fn(...) from public;
   grant execute on function public.fn(...) to authenticated; -- o service_role, solo si corresponde
   ```
5. Las funciones `SECURITY DEFINER` fijan `search_path` y validan al llamador (`auth.uid()`, `is_member_of`, `is_manager_of`).
6. Después de cada migración: `get_advisors` sin WARN nuevos y pruebas pgTAP de aislamiento, incluidos los casos negativos.

## Datos personales (LFPDPPP)

- **Chugi es el responsable** de los datos (hoy, Raúl Verduzco como persona física). El restaurante recibe una transferencia limitada a sus propios clientes.
- **Mínimo necesario:** celular (en desarrollo, correo), nombre de pila opcional y **fecha de cumpleaños** (para el regalo y la edad en estadísticas; bloqueada en la base tras capturarla). **Nunca** ubicación del cliente ni datos sensibles sin pasar por `PLAN.md` y el aviso de privacidad.
- **El correo solo existe en desarrollo**, para cuentas de prueba. Todas se borran antes de abrir el registro a clientes reales.
- **Marketing:** consentimiento separado (`profiles.marketing_opt_in`, `marketing_opt_in_at`). Los menores de 18 pueden registrarse y sumar sellos, pero la base les bloquea el marketing, y nunca se muestran individualmente en estadísticas.
- **Nada de datos personales en logs**, errores ni analítica: se registran uuids internos, nunca el teléfono, el nombre, la fecha de cumpleaños, el `qr_token` ni los códigos de canje u OTP.
- El staff (cuenta de caja) ve el teléfono enmascarado (`•••• 1234`); **el dueño y el gerente lo ven completo**. La edad solo se muestra agregada por rangos.
- El `qr_token` es un secreto del cliente: `authenticated` no lo puede leer por `select`; solo `get_my_card` se lo entrega a su dueño.
- Las cuentas se borran tras 12 meses sin visitas, con aviso previo (`PLAN.md` §6.1).
- Un dato nuevo, una finalidad nueva o un proveedor nuevo que reciba datos obliga a actualizar el inventario de `PLAN.md` §6 y el aviso.
- No se usan datos reales de clientes en local ni en preview.

## Forma de trabajo

- **Proponer antes de implementar:** al tomar una story, primero resume el enfoque (archivos, migraciones, riesgos) y espera el visto bueno.
- **Explicar antes de editar:** di qué vas a cambiar y por qué antes de tocar archivos.
- **Preguntar lo ambiguo, todo junto,** en un solo bloque.
- **Sin overengineering:** es un piloto con 1 restaurante. Nada de colas, microservicios, caches ni abstracciones "para cuando tengamos 1,000 negocios".
- **Resumir al terminar cada story:** qué cambió, cómo se probó, qué quedó pendiente o en riesgo.

## Definición de terminado (story)

- [ ] Se cumplen los criterios de aceptación de la story en Jira.
- [ ] `pnpm lint`, `pnpm typecheck` y `pnpm test` pasan en local y en CI; las pruebas pgTAP pasan en el CI (job `database`).
- [ ] Si tocó la base: migración nueva en `supabase/migrations`, RLS en tablas nuevas, `revoke … from public` en funciones nuevas, pgTAP con casos positivos y negativos, `get_advisors` sin WARN nuevos y tipos regenerados.
- [ ] Sin secretos en el diff y sin datos personales en logs.
- [ ] Probado en el preview de Vercel (flujo afectado de punta a punta).
- [ ] Docs actualizados si cambió el esquema, un flujo o un dato personal (`PLAN.md`, `configuracion-base-datos.md`).
- [ ] PR hacia `dev` con el resumen de la story, revisado y aprobado por Raúl.
