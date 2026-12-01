# UADAV Stream — Traspaso operativo a Work: PR #86 + PR #87

**Fecha:** 2026-12-01. **Estado:** código y CI aprobados; **no publicado**, los PR siguen en borrador.

## Candidatos exactos

- **Frontend:** [PR #86](https://github.com/RED-SINDICAL-DIGITAL/red-sindical-digital/pull/86), SHA `bf824a94ed8e3225f78072d974a2df9a35f0d2c2`. Comparación `main..PR86` sin cambios a `worker.js`. La UI conserva un único canal/perfil, `presskit.html` redirige, se preservan registros privados.
- **Backend mínimo:** [PR #87](https://github.com/RED-SINDICAL-DIGITAL/red-sindical-digital/pull/87), SHA `4e61da3908b485ec64f653219a72bd7aaa60bcea`. Solo reemplaza el bloqueo `if(!pro)` de `PUT /api/artist/workspace` por verificación `claimed===true && claim_status==='approved'`; mantiene controles existentes de token, titular y revisión de datos. No cambia esquema D1/KV.
- **PR #85:** permanece Draft con otro alcance; **no fusionar por accidente** ni usarlo como candidato de despliegue.

## Evidencia CI

- PR86: fuente, QA de Chromium en tamaños móviles/escritorio, integración de plataforma, QA visual general y preservación de Worker: SUCCESS sobre `62213aeb`.
- PR87: integración general [#46667943186](https://github.com/RED-SINDICAL-DIGITAL/red-sindical-digital/actions/runs/46667943186), contrato aislado de artista gratuito [#46667943454](https://github.com/RED-SINDICAL-DIGITAL/red-sindical-digital/actions/runs/46667943454) y contratos de trabajo [#46667943123](https://github.com/RED-SINDICAL-DIGITAL/red-sindical-digital/actions/runs/46667943123): SUCCESS sobre `4e61da39`.

## Orden y controles de Work

1. Confirmar terminal y navegador efectivos. `npx --yes wrangler@4.169.0 whoami` y permisos efectivos de **lectura, despliegue y rollback** en cada recurso que pudiera tocarse. No basta con ver el botón Rollback.
2. **Leer la versión actualmente desplegada**, sus rutas/configuración y obtener respaldo verificable del JS activo de `uadav-api`. No asumir que Cloudflare usa `worker.js` de `main` ni que corresponde al SHA del candidato.
3. Verificar sitio real servido: GitHub Pages `red-sindical-digital.github.io/red-sindical-digital/` y posible dominio `uadavstream.com.ar`; determinar con evidencia qué proyecto/hosting sirve los HTML del canal. **No asumir Cloudflare Pages** sin probarlo; el repo `main` indica GitHub Pages.
4. Separar lo ya vigente del Worker frente al delta mínimo del PR87. **Si el Worker activo ya permite editar a un titular aprobado sin PRO, no redesplegar backend.** Si no, preparar solo el parche mínimo contra la fuente desplegada, con respaldo completo, prueba sintética aislada y reversión de código/configuración probada. No usar directamente un Worker de GitHub `main` si no coincide con la producción.
5. Verificar también en un entorno seguro el requisito de usuario aprobado, denegación a revocado/no reclamado, conflicto de revisión, recuperación por correo, Turnstile y dos Gmail autorizados, sin escrituras sobre D1/KV de staging/producción. Usar datos sintéticos y cuentas de prueba; no exponer tokens.
6. Construir previsualización estática y funcional del PR86 **en el hosting correcto** y comprobar redirecciones de rutas antiguas y compatibilidad con la API activa; no fusionar ni publicar sin esto.
7. Obtener evidencia de **rollback de frontend** (commit/despliegue anterior identificado y restauración practicable). Para Worker, respaldo y rollback separados. Las escrituras de D1/KV no desaparecen con rollback de código: **no generar escrituras reales durante la prueba**.
8. Solo si las verificaciones, la restauración y el permiso de publicación resultan acreditados: promoción controlada, smoke checks no destructivos y registro de IDs, fuente y SHA. Ante cualquier bloqueo o discrepancia, **NO PUBLICAR**, documentar las causas en PR #86/#87/#85 y regresar a Chat.

## Límites absolutos

- Preservar producción, usuarios reales, artistas, cuentas, correos, KV/D1, Turnstile, cron, bindings y secretos salvo un despliegue autorizado expresamente y reversible.
- Sin restauración acreditada y permisos efectivos, nada de publicar.
- El objetivo funcional es **un artista, un perfil, un canal y un enlace**, sin módulo Press Kit, sin PRO ni Ticket, con datos privados conservados.
- No repetir auditorías históricas ni OAuth/CI ya aprobados. Solo controles relativos a la promoción real.

## Nueva verificación desde Chat — 01/12/2026

- GitHub PR #86 sigue Draft, SHA `62213aeb12e852142797d4751461910a7c67d208`; **cinco flujos Actions SUCCESS** asociados exactamente a ese SHA, sin cambio de `worker.js` respecto de `main`.
- GitHub PR #87 sigue Draft, SHA `4e61da3908b485ec64f653219a72bd7aaa60bcea`; **tres flujos Actions SUCCESS** asociados exactamente a ese SHA.
- En el navegador vinculado del usuario había una pestaña de Cloudflare `uadav-api` y otra del Admin de producción; sólo se logró leer el Admin: declara API V11.7 y D1 OK. Esto **no acredita permisos de Cloudflare, fuente exacta activa, hosting ni rollback**. Un intento de leer la pestaña Cloudflare resultó en error de sesión de navegador; no se realizó ninguna acción.
- La metadata GitHub de la rama `main` declara `homepage=https://red-sindical-digital.github.io/red-sindical-digital/` y `has_pages=true`. **No asumir que el dominio personalizado se sirve desde Cloudflare Pages** ni que GitHub Pages es necesariamente el sitio activo: verificar DNS y origen real en Work.
- Sigue vigente el veto a publicación sin cotejo de código Cloudflare y respaldo/reversión probados. Nada de copiar `worker.js` de `main` por encima de la producción existente.
