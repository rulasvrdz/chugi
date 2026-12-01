# Chugi — Brief de producto v1 (piloto)

Oct 27, 2026 · @Raul Verduzco · **Actualizado el 2026-11-30:** el sello de v1 es por **QR del cliente escaneado por el staff**; NFC y Wallet pasan a v1.1. Detalle en [`MVP-2-DIAS.md`](./MVP-2-DIAS.md).

## Problema

Los restaurantes no saben quién regresa ni tienen una forma simple de hacer que regrese. Hoy tienen tres caminos y los tres fallan:

- **Tarjetas de cartón:** se pierden, se falsifican y no dejan ningún dato.
- **Apps de lealtad:** nadie descarga una app para un solo restaurante.
- **Reseñas en Google:** pedirlas es incómodo, y las herramientas que las "impulsan" con premios o filtros ponen en riesgo el perfil del negocio.

Chugi convierte cada visita en un sello digital, sin descargar nada, y le da al dueño datos reales de recurrencia. En v1 el cliente muestra su QR y el staff lo escanea; el tap NFC llega en v1.1.

## Usuarios

| Usuario | Quién es | Qué necesita de Chugi |
| --- | --- | --- |
| Cliente | Comensal del restaurante, con celular | Sumar sellos sin descargar nada y cobrar su premio sin fricción |
| Dueño o gerente | Quien decide y paga | Configurar premio y promociones, y ver quién regresa |
| Staff de caja | Mesero o cajero | Validar canjes en segundos, sin trabajo extra en hora pico |

## Flujo principal

&#91;embedded content: Flujo del cliente · del tap al premio\]

La primera vez el cliente se registra (incluye su fecha de cumpleaños); en cada visita el staff escanea su QR y suma el sello. El dueño define N, el premio y las promociones desde el panel. *(El diagrama muestra el tap NFC, que llega en v1.1.)*

## Alcance v1

El piloto corre con 1 restaurante, solo en web (la tarjeta en Apple/Google Wallet llega en v1.1), sin app nativa. La ruta crítica es registro → sello → recompensa.

| Prioridad | Feature | Módulo |
| --- | --- | --- |
| Must | Sello por **QR fijo del cliente**, que escanea el staff con la cámara de su celular (NFC en v1.1) | Stamp |
| Must | Registro de clientes con código (correo en desarrollo; celular y WhatsApp en campo) y fecha de cumpleaños | Pass |
| Must | Tarjeta de sellos del cliente en la web: QR, progreso, promociones y canje | Pass |
| v1.1 | Tarjeta de sellos en Apple/Google Wallet y sello NFC en caja (el código ya existe, desactivado) | Pass + Stamp |
| Should | Regalo de cumpleaños (la semana de ±3 días alrededor de la fecha), canjeado con el mismo flujo de premios | Rewards |
| Should | Notificaciones por actualización del pase de Wallet (máximo 1 por semana a demanda; recordatorio semanal solo a inactivos de 7+ días), con consentimiento de marketing | Promociones |
| Must | Recompensa al acumular N visitas, configurable en el panel y validada por el staff | Rewards + Business |
| Must | Plataforma multi-negocio (operando con 1) | Fundaciones |
| Should | Placa física 3D que abre directo la reseña en Google | Reviews |
| Should | Banner de promociones administrado desde el panel | Promociones + Business |
| Could | Aviso de cercanía al negocio a través del pase de Wallet | Promociones |
| Could | Carta digital editable por el restaurante, con pedido armado por WhatsApp (sin pagos) | Menú |

**Reglas del piloto:**

- **Varios sellos por día por defecto.** El negocio puede activar "1 sello por cliente por día" desde el panel.
- Solo el staff otorga sellos, escaneando el QR del cliente. El QR contiene un token opaco y revocable, nunca el identificador del cliente.
- El premio se canjea con un código que valida el staff en caja.
- El restaurante se da de alta por nosotros; no hay registro de negocios por autoservicio.

## Fuera de alcance

- **App nativa:** llega cuando el producto ya tenga tracción.
- **Premios o sellos a cambio de reseñas**, y cualquier filtro por calificación: Google lo prohíbe.
- **Pagos en línea** en los pedidos por WhatsApp.
- **Notificaciones propias basadas en la ubicación del cliente:** solo usamos las de Wallet, así que nunca recibimos su ubicación.
- **Alta de negocios por autoservicio** y operación con más de un restaurante.

## Por qué Chugi

1. **Un sello que el cliente no puede falsificar.** Las tarjetas de cartón se falsifican. En Chugi solo el staff otorga sellos al escanear el QR del cliente, con un token opaco y revocable, y cada sello queda en una bitácora de auditoría. *(Con el NFC de v1.1, además, cada tap genera un link de un solo uso.)*
2. **Cero descargas.** La tarjeta vive en el navegador del celular (y en el Wallet desde v1.1). Sin "baja la app", que es donde mueren casi todos los programas de lealtad.
3. **Reseñas limpias.** Muchas herramientas filtran clientes molestos o regalan cosas por reseñar, y eso arriesga el perfil de Google del negocio. Chugi cumple las políticas: el dueño gana reseñas sin arriesgar las que ya tiene.
4. **Privacidad como argumento de venta.** No rastreamos la ubicación del cliente, pedimos el mínimo de datos y cumplimos la LFPDPPP desde el diseño.
5. **Hecho para cómo vende un negocio en México.** Lealtad, reseñas, promociones y pedidos por WhatsApp en un solo lugar.

## Métricas de éxito del piloto

El piloto es un éxito si los clientes se registran sin fricción, regresan y el dueño decide seguir. Las metas son una propuesta inicial, a ajustar con el restaurante cuando conozcamos su volumen de clientes.

| Métrica | Qué valida | Meta propuesta |
| --- | --- | --- |
| Clientes que completan el registro tras su primer tap | Adopción del cliente | 60% o más |
| Tiempo del primer registro en caja | Que el staff no lo abandone | Menos de 30 segundos |
| Registrados que guardan la tarjeta en Wallet (desde v1.1) | Retención de la tarjeta | 50% o más |
| Registrados con 2 o más visitas en 30 días | Recurrencia | 30% o más |
| Recompensas canjeadas y validadas en caja | Ciclo completo funcionando | 10 o más |
| Sellos duplicados o fraudulentos aceptados | Antifraude | 0 |
| Reseñas nuevas en Google vs. el mismo periodo anterior | Valor visible para el dueño | Aumento |
| El dueño decide continuar al terminar | Adopción del restaurante | Sí |

**Pendiente:** definir la duración del piloto con el restaurante.

## Riesgos y pendientes

| Riesgo | Dónde pega | Cómo lo cubrimos |
| --- | --- | --- |
| Fraude o sellos duplicados | Sello por QR, recompensa | Solo el staff sella, token revocable, bitácora de auditoría, tope diario opcional y canje validado por el staff. Riesgo residual: colusión del staff con la cuenta compartida |
| Privacidad (LFPDPPP) | Registro, cumpleaños, marketing, Wallet, pedidos por WhatsApp | Datos mínimos; la fecha de cumpleaños se captura una vez y se muestra solo por rangos; consentimiento de marketing separado y bloqueado para menores de 18; el staff ve el teléfono enmascarado y el dueño completo; sin rastreo de ubicación; el pedido por WhatsApp revela el número al restaurante y se informa |
| Adopción del restaurante | Registro en caja, reseñas, promociones | Registro de menos de 30 segundos y beneficios visibles para el dueño desde el día 1 |

- [ ] Iniciar los trámites de Apple Wallet (cuenta de desarrollador) y Google Wallet (aprobación como emisor). Es tiempo de espera, no código.
- [ ] Redactar el aviso de privacidad.
- [ ] Acordar con el restaurante la duración del piloto.

**Estacionamiento v2** (ideas, no compromisos):

- Resumen semanal para el dueño por WhatsApp.
- Referidos: un cliente invita a un amigo y ambos ganan un sello.
- App nativa y alta de negocios por autoservicio.
