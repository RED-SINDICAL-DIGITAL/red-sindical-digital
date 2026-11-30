# PR #85 · Puertas de seguridad para publicar un Worker (UADAV Stream)

**Estado: BLOQUEADO / NO MERGE / NO DEPLOY**. Este documento no acredita por sí solo permisos, backups, disponibilidad de versiones ni rollback ensayado. El control existente `tests/staging-profile-preservation.test.cjs` **no se cambia** ni se desactiva para aprobar un cambio de Worker como si fuera un PR solo de interfaz.

## A. Evidencias existentes

- Versión del código analizada: PR #85, HEAD **verificar nuevamente** antes del ensayo; `worker.js` de la rama, no asumir que coincide con el Worker desplegado en Cloudflare.
- Worker revisado previo en main: blob `cb2df152bcdf01e659624b409461429ceceb39f9`. **No es un Cloudflare deployment ID**.
- QA aislada de propiedad y revocación con dos cuentas sintéticas: comprobación favorable, documentada en PR #85. No sustituye cuentas reales ni Turnstile real.
- La moderación artística en la rama se ha cambiado a D1 obligatorio. Si moderación está pausada, escritura bloqueada. Un mensaje en KV antiguo no se muestra desde el endpoint público nuevo. **La existencia, volumen y tratamiento de esos mensajes en Cloudflare real están pendientes de inventario**.

## B. Inspección remota únicamente de lectura (entorno Work autenticado)

1. Confirmar el **nombre real** del Worker y la cuenta Cloudflare desde el panel/configuración existente; no adivinar ni confundirse con el proyecto Pages `uadav-stream-staging`.
2. Desde un entorno con Wrangler ya autenticado, ejecutar comandos de **lectura** para el Worker real (sustituir solo un nombre confirmado):
   - `npx --yes wrangler@4.169.0 whoami`
   - `npx --yes wrangler@4.169.0 deployments list --name <WORKER_CONFIRMADO>`
   - `npx --yes wrangler@4.169.0 versions list --name <WORKER_CONFIRMADO>`
   - `npx --yes wrangler@4.169.0 deployments status --name <WORKER_CONFIRMADO>`
3. Guardar en comentarios del PR (sin secretos): nombre del Worker, versión activa **UUID**, ID de deployment, fecha, SHA/versión de código correlacionada, bindings existentes de D1/KV y versión elegible para volver atrás. Verificar con la consola si el historial disponible es suficiente. Los commits GitHub **no equivalen** a IDs Cloudflare.
4. No ejecutar `wrangler deploy`, `wrangler rollback`, scripts de migración D1, restauraciones KV, ni comandos que cambien secretos. Tampoco actuar sobre producción desde esta inspección.

## C. Inventario del chat artístico heredado (solo lectura, sin publicar PII)

1. Confirmar las claves `artist_audience_<artist_id>` de KV y tabla `artist_audience_messages` de D1. No asumir que ambos almacenes contienen los mismos datos.
2. En un entorno aislado, realizar exportación **con permisos autorizados**. No copiar alias, mensajes, correos ni tokens a GitHub ni a logs. Documentar solo conteos por artista y por estado, identificadores duplicados, ausencias en D1, registros malformados y antigüedad. Mantener exportaciones completas en zona privada de trabajo.
3. Definir por escrito qué hacer con mensajes solo en KV: migración idempotente y privada al D1, archivado o retención sin reexposición. La decisión de retención requiere autorización explícita; no borrar ni mostrar automáticamente los mensajes antiguos.
4. Comprobar ocultamiento, lectura pública y restauración con mensajes sintéticos en D1. Si aparecen datos de KV no moderables, permanecer en modo **chat no disponible** hasta resolverlos.

## D. Ensayo de staging antes de cualquier autorización de producción

1. Comprobar que staging usa **bindings de prueba separados** para D1/KV y Turnstile real configurado para ese entorno; nunca compartir datos productivos accidentalmente.
2. Identificar Worker de staging y su versión activa. Registrar ID verificable y la versión a la que se pretende volver. Confirmar que el procedimiento de reversión es admitido por Cloudflare en ese recurso concreto.
3. Con pruebas sintéticas y cuentas autorizadas, ensayar creación, traspaso de propiedad, revocación, rechazo de enlaces de pago ajenos, Press Kit gratuito y privacidad, moderación de chat y respuesta de error ante falla de D1. No reutilizar secretos reales en fixtures.
4. **Solo con autorización de operación de staging**, realizar ensayo controlado de rollback de staging a la versión ID registrada; verificar el endpoint y que D1/KV siguen consistentes. Documentar antes/después. Los rollbacks de Workers no devuelven los datos modificados al estado anterior.
5. No desplegar el Worker de #85 si no existe una vía de release dedicada a Worker que preserve intacto el control de PR solo frontend.

## E. Condiciones de aceptación del PR #85

- Sin errores de integración, seguridad ni privacidad. El control de preservación sigue activo y su resultado se trata explícitamente como un **bloqueo para merge de Worker en flujo frontend**.
- Propiedad y revocación en dos cuentas acreditadas, moderación del chat real y tratamiento de KV antiguo acordado; enlaces HTTPS vinculados a proveedor y Press Kit visible únicamente cuando corresponde.
- Versión activa y versión rollback del Worker Cloudflare identificadas y ensayadas en staging, con plan de recuperación de datos cuando corresponda.
- Autorización específica para cambios de Worker en un flujo separado. Nunca inferir permiso de despliegue de un resultado CI verde.

**Fuentes Cloudflare**: https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/ y https://developers.cloudflare.com/workers/wrangler/commands/workers/ . Los rollbacks alcanzan versiones retenidas; bindings eliminados o incompatibilidades de datos pueden impedirlos. Verificar las condiciones del servicio al ejecutar.
