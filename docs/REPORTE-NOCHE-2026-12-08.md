# Reporte del turno nocturno, 2026-12-08

Orquestador: Claude Opus 5.5. Agentes: Claude Sonnet 5.5. Modo auto, sin supervisión.

## 1. Estado del proyecto

**Terminado lo que se pidió, pendiente de tu QA.**

- S9 (CHUG-26, CHUG-32, CHUG-50) y S10 (CHUG-51) están en `dev` y desplegadas en `chugi.rulasvrdz.com`.
- El MVP por QR quedó completo en código (S0 a S10).
- No hubo errores fatales. Todos los PR pasaron el CI (`checks` y `database`) antes del merge.

| Tarea | Estado en Jira | Por qué |
| --- | --- | --- |
| CHUG-26 dashboard | Listo | En `dev`, probado en `sellos-app` |
| CHUG-32 promociones | Listo | En `dev`, incluye borrar |
| CHUG-50 toggle 1 sello/día | Listo | Los 3 criterios verificados |
| CHUG-51 cierre (S10) | **En curso** | Su primer criterio es tu recorrido desde el celular |

## 2. Resumen de lo hecho

| PR | Qué | Merge |
| --- | --- | --- |
| #13 | Convención de Jira (lo dejaste abierto anoche; CI en verde) | `7b9aaaf` |
| #14 | S9: delta 3, dashboard, lista de clientes, QR de alta, promociones, toggle | `6b624d9` |
| #15 | Borrar promociones (faltaba según tu comentario de alcance en CHUG-32) | `5648a46` |
| #16 | S10: humo en Playwright y docs finales | `6d1b725` |
| (este) | Este reporte y la fila de S10 en `MVP-2-DIAS.md` | ver `git log` |

**Migración aplicada en `sellos-app`:** `20261208092800_delta_3_dashboard`.
- Agrega dos funciones de solo lectura: `business_dashboard` y `business_customers`.
- No cambia tablas ni políticas.
- Solo las pueden ejecutar el dueño o el gerente.
- Advisors: 2 WARN nuevos intencionales (`authenticated_security_definer_function_executable`), 9 en total. El de contraseñas filtradas ya estaba.
- Tipos regenerados. Detalle en `configuracion-base-datos.md` §19 y `PLAN.md` §4.6.

**Pantallas nuevas:**
- `/panel`: métricas, QR de alta, enlace a promociones, toggle y lista de clientes.
- `/panel/promociones`: crear, editar, pausar, reactivar y borrar promociones.
- `/panel/qr-alta`: el QR listo para imprimir.

**Pruebas:**
- pgTAP: `delta_3.test.sql` (31) y `function_privileges.test.sql`.
- Vitest: 169 pruebas.
- Playwright: `smoke.spec.ts` (7 de 7 en local) y `panel.spec.ts`, que se salta si no hay credenciales.

**Lo que verifiqué yo en `sellos-app`** (SQL como cada rol, en transacciones revertidas):
- Staff, cliente, dueño de otro negocio y sin sesión reciben `42501`. `anon` no puede ejecutar las funciones.
- Con el toggle encendido, el segundo escaneo da `already_today`; apagado, vuelve a dar `granted`.
- La caja no puede cambiar el toggle, ni crear o borrar promociones.
- Las cifras de Café Demo coinciden con la base: 3 clientes, 12 visitas, 0 sellos vigentes y 3 canjes.
- En `chugi.rulasvrdz.com`, sin sesión, las rutas nuevas redirigen a `/login` y el link de alta carga el registro.

## 3. Decisiones que tomé sin ti

1. **Merge del PR #13.**
   - *Qué:* lo integré a `dev`.
   - *Motivo:* tenía el CI en verde y la regla nueva lo permite.
2. **Sellos vigentes con la misma regla que la caja y la tarjeta.**
   - *Qué:* cuentan los sellos libres y los amarrados a un canje `pending` o `expired`.
   - *Motivo:* el agente de base había usado "solo libres". Con eso, el dueño habría visto menos sellos que el cliente justo después de pedir un código.
   - *Cómo revertirlo:* una línea en cada función.
3. **Teléfono completo en la lista de clientes.**
   - *Qué:* se muestra completo al dueño y al gerente.
   - *Motivo:* es lo que dicen tu comentario de alcance de CHUG-26 y `MVP-2-DIAS.md` §2. La descripción original de Jira pedía enmascararlo.
4. **Métricas de NFC fuera.**
   - *Qué:* no se muestran "taps rechazados" ni "% que completa registro tras el primer tap".
   - *Motivo:* son del flujo NFC (v1.1). Sí queda el desglose QR/NFC de visitas, que solo aparece si hay visitas NFC.
5. **Promociones en una ruta propia.**
   - *Qué:* van en `/panel/promociones`, como pide el criterio de Jira, con un enlace desde `/panel`.
   - *Detalle:* borrar pide confirmación dentro de la página, sin ventana emergente.
6. **El dominio del QR de alta sale de la petición.**
   - *Consecuencia:* si abres el panel desde un preview, el QR apunta al preview. **Imprímelo desde `chugi.rulasvrdz.com`.**
7. **Lista de clientes limitada a 500.**
   - *Qué:* se corta sin avisar.
   - *Motivo:* no importa en el piloto.
8. **`PLAN.md` §2 "Entornos" alineado.**
   - *Qué:* ahora dice `sellos-app` = dev, sin Docker, y producción = base nueva.
   - *Motivo:* era lo que decidiste el 2026-12-06. La tabla de costos (§9) y las rebanadas originales (§8) todavía mencionan `sellos-app-dev`; las dejé como historia.

## 4. Insights

- **La regla de sellos vigentes debe vivir en un solo lugar.** Hoy está repetida en `grant_stamp`, `src/lib/card/stamps.ts` y la delta 3. Si cambia, hay que tocar los tres. Para el piloto está bien; si vuelve a cambiar, conviene una función SQL compartida.
- **Contradicciones de documentos.** `PLAN.md` tenía tres lugares que decían "teléfono enmascarado" en el panel, al revés de §6.1. El agente de docs los corrigió.
- **Playwright local:** el Chromium instalado (1234) no coincide con el que espera Playwright (1248). Para correrlo hace falta `PLAYWRIGHT_CHROMIUM_PATH`. El CI no corre e2e.
- **Conector de Atlassian:** usa el endpoint V1, que se retira el **2027-03-01**.
  - Si usas el conector oficial, quítalo y agrégalo de nuevo desde el directorio de conectores de Claude.
  - Si es un conector propio, recréalo con `https://mcp.atlassian.com/v2/mcp` y autorízalo.
- **Límite de mi prueba en el navegador.** No inicio sesión con contraseñas en `chugi.rulasvrdz.com`: el dominio no está marcado como entorno de prueba. Por eso las pantallas con sesión quedaron probadas por SQL y por las pruebas, no con clics. Si quieres que yo las pruebe, una opción es un subdominio como `staging.chugi.rulasvrdz.com` o `dev.chugi.rulasvrdz.com`.

## 5. Tus pendientes

### QA desde el celular (en `chugi.rulasvrdz.com`, cuentas de `test-credentials.md`)

1. **Dashboard:** entra como dueño de Café Demo a `/panel`. Deberías ver 3 clientes, 12 visitas, 0 sellos vigentes y 3 canjes (más lo que hagas hoy), la edad por rangos y la lista de clientes.
2. **QR de alta:** abre "Imprimir" (`/panel/qr-alta`). Escanéalo con otro celular y regístrate con un correo: debes llegar a `/tarjeta`. Después, el dashboard debe sumar un cliente.
3. **Promociones:** en `/panel/promociones`, crea una (con fecha de fin), edítala, páusala, reactívala y bórrala. La promoción activa debe verse en la `/tarjeta` del cliente.
4. **Toggle:** activa "1 sello por día". Desde la cuenta de caja, escanea la tarjeta dos veces: la segunda debe decir "Ya tiene sello hoy". Apágalo y vuelve a escanear: debe sumar.
5. **Recorrido completo (criterio de CHUG-51):** registro, escaneo, juntar 4 sellos, Canjear, que la caja teclee los 6 dígitos y que el canje quede confirmado y los sellos consumidos. Si todo va bien, pasa CHUG-51 a Listo, o dime y lo hago yo.
6. **Caja:** entrar a `/panel` con la cuenta de caja debe regresarte a `/caja`.

### Para confirmar (no creé tareas en Jira sin ti)

- ¿Creo una tarea "Playwright con sesión en CI" (las variables `E2E_*` como secretos de GitHub)?
- ¿Creo una tarea para la limpieza de `PLAN.md` §8 y §9 (menciones a `sellos-app-dev`)?
- ¿Creo un entorno `staging.` para que yo pueda probar con sesión?

### Sin probar

- Las pantallas con sesión, con clics reales (ver la sección 4).
- `panel.spec.ts` contra `sellos-app`. Para correrlo hacen falta las variables `E2E_*` de `.env.example`.
- La impresión del QR en papel.
