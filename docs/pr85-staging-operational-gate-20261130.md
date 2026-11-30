# PR #85 — Gate operativo de staging (30-11-2026)

**Estado:** HOLD / NO DEPLOY / NO MERGE.

## Evidencia comprobada en Chat

- Se reabrió y verificó el ZIP privado `uadav-pr85-reconciliado-revision.zip`, con candidato y parche cuyos SHA-256 coinciden byte a byte con los archivos individuales.
- Candidato final: SHA-256 `d52a510f12243800406e415273866f938b05e84335264527a7d730fc0a08b108`, 598998 bytes. Parche: SHA-256 `525a9e0d32c2adc4ec295b01bc6e39ad2985ac1d2761b64ca6577ed3a17d3fb3`.
- Código de editor activo reconstruido a partir de exportación CP1252 y glifos recuperados: SHA-256 UTF-8/LF `5431badad355eeb84de5215f80fd55cef95d315950526ca4a4c41d5418ad4144`. Work reportó exactamente ese hash de la pestaña activa; el candidato reproduce también el hash de Work.
- `node --check` PASS; `test-active-reconciled.cjs` PASS: 16 verificaciones locales y las dos condiciones adicionales de moderación pausada y edición FREE aprobada.
- El Dashboard abierto en Chat muestra `uadav-api-staging` versión `76e1b74c` como Active/Latest. Lectura de pestaña únicamente: **no demuestra permisos de escritura ni propiedades completas de la versión**.
- GitHub CI en HEAD `4971fdd`: contratos, integración plataforma y visual SUCCESS; staging preservation FAILURE. Este gate se mantiene activo y sin modificar.

## Metadatos que deben acreditarse ANTES de cualquier despliegue (solo lectura, exclusivamente staging)

1. Cuenta Cloudflare y nombre de Worker exactos, UUID completo y distribución de tráfico de versión activa inmediatamente antes del ensayo.
2. UUID de versión elegible de rollback y vía real de restablecimiento; detectar incompatibilidad de variables/configuración y confirmar que la acción se puede ejecutar en el recurso sin asumirlo por la presencia del botón.
3. Configuración efectiva del **mismo Worker y versión**: rutas/domains, dos cron de staging, compatibility date/flags, bindings D1 `DB` (staging), KV `UADAV_DB` (staging), binding demo compartido con Pages si continúa activo, variables declaradas y nombres de secrets (nunca valores).
4. Aislamiento de producción y ausencia de migraciones, borrados o cambios de secretos; Turnstile real para dominios de staging; correo staging y recuperación.
5. Capacidades de escritura/deploy efectivas sobre `uadav-api-staging` y permisos para retornar a la versión previa, sin reutilizar ni publicar tokens.

**Bloquear si falta cualquier dato.** El archivo `wrangler.staging.toml.example` no representa el despliegue activo y no se debe usar para publicar. No tocar producción, `uadav-api`, D1/KV, bindings, cron o secretos.

## Ensayo solo después de cerrar el gate

- Publicar temporalmente candidato exacto con SHA-256 registrado y configuración preservada; registrar UUID y tráfico de nueva versión.
- Probar propietario aprobado GRATIS, usuario sin aprobación, revocación de propiedad, proveedor de apoyo HTTPS/host, Press Kit, chat con moderación activa/pausada, falta de D1, Turnstile auténtico y dos cuentas autorizadas, sin usar datos ajenos.
- Restablecer la versión original de staging, comprobar tráfico, API, correo y consistencia de los almacenes; registrar los resultados sin secretos ni correos personales.
- El rollback del código no revierte mutaciones de datos automáticamente; evitar cambios destructivos y fijar antes estrategia de limpieza de datos sintéticos.

**PR #85 y #74 continúan en borrador; sin despliegues ni cambios de producción.**
