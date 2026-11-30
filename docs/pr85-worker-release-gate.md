# PR #85 · Puertas de seguridad para publicar un Worker (UADAV Stream)

**Estado: BLOQUEADO / NO MERGE / NO DEPLOY**. Este documento no acredita por sí solo permisos, backups, disponibilidad de versiones ni rollback ensayado. El control existente `tests/staging-profile-preservation.test.cjs` **no se cambia** ni se desactiva para aprobar un cambio de Worker como si fuera un PR solo de interfaz.

## Actualización de decisión — 30/11/2026 (posterior a ca6fec2)

**Mantener HOLD; ningún despliegue o merge autorizado por este documento.**

- Work verificó en Cloudflare que `uadav-api-staging` continúa en versión `76e1b74c-5a83-4c47-8b10-0e25ca38e716` al 100 %, y documentó D1/KV/DEMO_DB, ambos cron, compatibilidad, dominios y nombres de variables/secretos.
- Work verificó la membresía de la cuenta activa y mostró **Super admin = Yes**. Eso acredita privilegio de cuenta visible, pero no equivale a haber publicado y revertido este Worker concreto; no se realizó un deploy «para comprobar permisos».
- Las pruebas reales con Turnstile y las dos cuentas Gmail fueron reconocidas como **ya ejecutadas históricamente** por el responsable. No se atribuyen al candidato actualizado de #85 y no se pide repetirlas sin motivo.
- Fuente de editor activo reconstruida a SHA-256 `5431badad355eeb84de5215f80fd55cef95d315950526ca4a4c41d5418ad4144` tras restaurar 10 estrellas y 2 flechas perdidas en la exportación CP1252. El candidato se derivó de dicha fuente y se verificó byte a byte.
- Tras la corrección del proveedor de pago en `worker.js` (commit `f9d3aea`, pruebas `4e090c5`), el **único candidato actual** es SHA-256 `5ac123ec6bfc9c64d2ac59aca38ccb34a026be1116ec7c837a89afc4adabea14` (**599082 bytes**), paquete privado `uadav-pr85-proveedor-estricto-revision.zip`. Todos los SHA anteriores del candidato son obsoletos.
- **Causa del fallo histórico CI:** `tests/staging-profile-preservation.test.cjs` comprueba por hash Git blob que el Worker del PR coincida exactamente con `worker.js` de `main` (`cb2df152bcdf01e659624b409461429ceceb39f9`). Esa aserción declara expresamente su propósito «UI-only PR». El PR #85 modifica deliberadamente `worker.js`, por lo que debe **fallar** ese control; no demuestra por sí misma regresión del backend. No eliminar, desactivar, sustituir ni debilitar el test.
- **Arquitectura de release recomendada:** separar la modificación del Worker en una revisión exclusiva de backend, conservando el control UI-only para los cambios de interfaz; verificar esa nueva revisión con comparación contra la **base Cloudflare**, pruebas de propiedad, URL de proveedores, D1, moderación y recuperación, y aprobación humana de la operación. Una CI verde específica de backend **no autoriza por sí sola** el deploy ni sustituye rollback.
- El historial presenta opción Rollback y una versión anterior, pero la capacidad efectiva de restaurar la versión `76e1b74c...` **después de la publicación** no se ha ensayado. Antes de operar, verificar estado de versiones inmediatamente previo, permisos y que un rollback no elimine bindings/cron. Mantener los datos intactos.
- No se ejecutaron pruebas funcionales del **candidato actual** en Cloudflare, ni deploy ni rollback. Staging y producción permanecen en su versión anterior.

> Las secciones históricas de este documento conservan la evidencia tal como se obtuvo originalmente; los apartados marcados «pendiente» pueden estar superados por los hitos aquí documentados. Esta actualización prevalece para identificar el artefacto vigente y los bloqueos actuales.

## Estado de acceso verificado el 30/11/2026 (sin operación remota)

Según la auditoría de Work registrada en los PR #85 y #74:

- Worker de staging identificado: `uadav-api-staging`. Versión activa **`76e1b74c-5a83-4c47-8b10-0e25ca38e716` (100 %)** y versión previa **`7c82a474-a11d-4a7a-89bb-18a893a884b6` (Ready)**. Esta versión previa NO debe asumirse como destino de rollback de una prueba futura: antes de ensayar registrar nuevamente la versión activa inmediatamente anterior a la prueba.
- Producción: Worker `uadav-api`; versiones vistas en panel `06032808` (activa) y `8b28e824` (previa), **solo prefijos**: faltan UUID completos. No realizar rollback de producción.
- Bindings documentados: producción `DB` → `uadavstream`, `UADAV_DB` → `UADAV_STREAM_DB`; staging `DB` → `uadav-staging-db`, `UADAV_DB` → `uadav-staging-kv`, `DEMO_DB` → demo compartida con Pages staging. Verificar identificadores y cron antes de actuar.
- **Bloqueo técnico de CLI**: OAuth autorizado por el operador, pero intento de recuperar el token bloqueado por política de red hacia `dash.cloudflare.com:443`; `wrangler@4.169.0 whoami` respondió `You are not authenticated`. No repetir OAuth automáticamente ni alegar `workers_scripts:write` efectivo sin prueba. Preferir revisar en el Dashboard de Work autenticado o pedir ajuste explícito del entorno de ejecución/red autorizado; nunca copiar tokens en comentarios o logs.
- **Plantilla de staging obsoleta**: `wrangler.staging.toml.example` usa `main = "worker-demo-staging.js"`, que reexporta `releases/worker-staging-catalogo-20261119.js` (blob `40c605520ca712eab1e3e7b43769db4af9e3aa97`), mientras PR #85 valida `worker.js` (blob `6cbe3cacc143ec0f0ed5ef9a4ad915429e4f216b` al cierre de ese QA). Contiene IDs sin resolver y `DEMO_DB` distinto al binding confirmado, además de no reflejar los dos cron de staging. **No usar esa plantilla para publicar, ni señalar que staging ejecuta el código del PR**.
- **Regla para candidato**: primero obtener el código y configuración efectivos de la versión de staging activa. Comparar con el código del PR y preparar una derivación *solo* del delta previsto, preservando rutas, cron, bindings y controles de staging. Sin equivalencia comprobada y ensayo de rollback: NO DESPLEGAR.
- Datos históricos `artist_audience_*` de KV: los conteos reales siguen desconocidos. No inventariados ni migrados. No tocar datos reales para resolver este bloqueo.

## Auditoría adicional en Cloudflare Dashboard (30/11/2026)

**Lectura efectiva documentada por Work en PR #85 / #74:**

- Versión activa de `uadav-api-staging` sin cambios: `76e1b74c-5a83-4c47-8b10-0e25ca38e716`, 100 % del tráfico.
- Consulta de agregados D1 sobre **`uadav-staging-db`**: `SELECT status, COUNT(*) AS cantidad, MIN(created_at) AS primero, MAX(created_at) AS ultimo FROM artist_audience_messages GROUP BY status` → **cero grupos** en ese instante. No equivale a haber comprobado todos los almacenes o el estado futuro.
- Búsqueda en **`uadav-staging-kv`** del prefijo `artist_audience_` → **No keys matched your search**, sin otra página disponible. No se leyeron mensajes ni se modificaron datos.
- El editor Dashboard mostró el módulo `worker.js` de `Active Latest` y rutas de recuperación de acceso por correo. La selección completa indicaba 597.551 caracteres, pero la copia íntegra no pudo completarse por timeout. **No hay hash confiable del Worker activo** y no se puede deducir igualdad con `worker.js` del PR. Por eso **no producir ni desplegar un candidato a partir de suposiciones**.
- Rollback: menú para versión previa observado en Dashboard; el procedimiento se ha identificado, **pero no se ejecutó** ni se acreditó que la nueva versión candidata preserve todos los bindings/cron. Antes de cualquier prueba, registrar nuevamente el ID y la distribución de tráfico activos y la posibilidad efectiva de volver a esa versión.

**Consecuencia:** el inventario puntual del chat en staging no exige migración de registros existentes *en esos dos recursos y en ese momento*. No elimina la necesidad de validar moderación y retención en el entorno real ni habilita publicación. Quedan bloqueados: adquisición verificable del código/configuración efectivos de la versión activa, comparación y revisión del delta, permisos de despliegue, ensayo real del rollback y prueba funcional en staging con Turnstile auténtico.

## Nueva evidencia offline del operador (30/11/2026; NO es verificación de Cloudflare)

Work registró en PR #85 y #74 la comparación offline sobre una exportación manual atribuida al Worker activo de staging:

- Archivo original: **602747 bytes**, **5196 saltos CRLF**, SHA-256 **`eb754fc36527834fb9bf489b8aacf950791045047c588263793cd3630393bd33`**.
- No es UTF-8 válido. Decodificado como Windows-1252 y normalizado a LF produjo **597551 caracteres**, coincidentes en número con el editor remoto, **pero sin firma autenticada del código original en Cloudflare**. El tamaño coincidente no prueba identidad.
- El comparador del PR devolvió **diferencia** contra `worker.js`. Respecto de la base previa al delta, la exportación normalizada presenta **152 líneas agregadas y 79 retiradas**.
- Work informa un parche de integración de tres vías, sin conflictos textuales, con **17 altas y 19 bajas**. SHA-256 del parche **`20d25b71897e7d555f9f5f5a5eaa14347f29bacf36e3ceef4b8368b8e25b1ddf`**. La candidata integrada pasó sintaxis y cuatro suites sintéticas (moderación, aislamiento de chat, privacidad del Press Kit y funciones FREE). **Esos resultados no acreditan identidad remota, fidelidad de bytes, configuración ni seguridad de un eventual deploy**.
- **Prohibido** reemplazar íntegramente la versión activa por una copia recodificada sin comprobar caracteres y hash. La versión `76e1b74c-5a83-4c47-8b10-0e25ca38e716` sigue siendo la referencia de lectura, no una autorización de escritura.
- Próximo requisito antes de un ensayo: conservar exportación original inmutable, reproducir decodificación y recodificación *sin pérdidas* (Windows-1252 y CRLF), cotejar hash exacto, inspeccionar el parche concreto y validar que ninguna sección de correo, propiedad, moderación, D1, KV, cron o seguridad fuera del alcance haya cambiado. Luego verificar que la fuente corresponda realmente al módulo de esa versión de Cloudflare.

**Importante:** el hash del parche y los resultados sintéticos son una descripción del informe de Work; el propio parche/exportación no se incorporó al repositorio ni puede revisarse íntegramente desde el PR mientras no esté adjunto en un artefacto verificable.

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
