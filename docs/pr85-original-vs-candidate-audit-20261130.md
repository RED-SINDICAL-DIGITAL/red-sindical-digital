# PR #85 — Auditoría de diferencias: original staging vs. GitHub (30/11/2026)

**Estado: HOLD / sin despliegue.** Esta auditoría es de solo lectura. No se modificó el Worker activo, D1, KV, secretos ni producción.

## Identificación de fuentes

- Exportación del operador: `Worker(9).js`, SHA-256 bytes `eb754fc36527834fb9bf489b8aacf950791045047c588263793cd3630393bd33`, 602.747 bytes, 5.196 CRLF, Windows-1252, recodificación ida/vuelta exacta y SHA-256 UTF-8/LF `aadd39c97b9d6449bd3f04ef1adef1b8fa618dc36cf1632c5a4efa12cec51703`.
- `worker.js` de PR #85, blob Git `6cbe3cacc143ec0f0ed5ef9a4ad915429e4f216b` (no equivale a UUID Cloudflare).
- `releases/worker-staging-catalogo-20261119.js` como referencia histórica, no candidata a deploy.
- Panel de Cloudflare de `uadav-api-staging` leído en sesión autenticada: versión `76e1b74c` indicada Active/Latest. **Todavía no se dispone del hash autenticado del código realmente servido**.

## Comparación documental adicional desde Chat

Se recuperó el texto del adjunto original mediante Files (extracción de texto, no prueba de integridad binaria) y el código de GitHub mediante el conector. La exportación reconstruida como texto contiene 5.196 líneas, la rama PR #85 5.122 líneas y el archivo histórico 4.869 líneas. La comparación de presencia de líneas no detectó coincidencia textual integral con ninguno. Aproximadamente 156 líneas no vacías del original carecen de igualdad textual literal con alguna línea del candidato; **este conteo NO es un diff formal, no incluye todo el delta, puede verse afectado por extracción de texto y no debe usarse para fabricar un parche**. La verificación binaria independiente del adjunto ya está documentada.

### Divergencias del comportamiento PRO corroboradas directamente por lectura

1. En exportación original, `publicArtistFromItem` establece `canSupport` condicionándolo a PRO activo y titular reclamado/aprobado. En rama PR #85, `canSupport` depende del reclamo aprobado y `support_enabled`, no del PRO; los enlaces de apoyo pasan filtro por dominio de proveedor HTTPS.
2. En exportación original, acceso al Press Kit público consulta `artist_plan_state` y exige plan PRO; PR #85 introduce control de reclamo aprobado y `presskit_enabled` sin requisito de PRO en el endpoint público.
3. En exportación original, el conjunto `proFields` restringe `support_enabled`, `support_links`, `audience_chat_enabled`, `presskit_enabled` y `ticketing_enabled`; en PR #85 solo queda `ticketing_enabled` bajo PRO.
4. Las tres fuentes contienen controles asociados a Turnstile y chat; coincidencia de nombres de función o cadena NO acredita conservación integral de lógica, credenciales, cron ni bindings.
5. El original contiene rutas de acceso por correo ausentes en el archivo histórico. **No sustituir el Worker original con esa referencia histórica.**

## Estado de CI observado en HEAD `f10766c6df3be9dd392d11f91709ef1734601b8d`

- Platform integration: SUCCESS.
- Job status contract: SUCCESS.
- Staging integration preservation: FAILURE; se conserva el bloqueo histórico y no se altera su gate.
- Staging visual: IN_PROGRESS al momento de consultar (no inferir éxito).

## Próxima puerta, antes de ensayar staging

1. Obtener lectura/exportación verificable de la **versión activa exacta** y configuración efectiva del Worker desde Cloudflare; contrastar los caracteres y SHA de la fuente con el adjunto manual.
2. Hacer checkout/obtener bytes de ambos candidatos y el adjunto en el mismo ejecutor, correr `python3 scripts/verify-pr85-export-encoding.py <archivo-original>` y `node scripts/verify-pr85-worker-source.mjs <archivo-original> worker.js releases/worker-staging-catalogo-20261119.js`; registrar salida íntegra sin secretos.
3. Reconstruir **parche concreto e inspeccionable**, limitado al delta de Apoyar, Chat y Press Kit, con revisión línea por línea para correo, propiedad, moderación, Turnstile, D1, KV, bindings, cron, URLs y rutas.
4. Verificar permisos efectivos y versión de rollback sobre staging antes de la autorización de cualquier ensayo de despliegue. El rollback del Worker no revierte automáticamente datos escritos en D1/KV.
5. Mantener PR en draft/HOLD, no merge, no deploy y producción intacta hasta cerrar todas las puertas.

La mejora de decodificación del comparador se añadió en `d15073a` y su prueba de rechazo de codificación desconocida en `f10766c`. La aceptación de codificación Windows-1252 depende del hash original conocido; no se acepta silenciosamente cualquier archivo recodificado.
