# PR #86 — Puerta de publicación de interfaz (Pages, sin Worker)

## Qué se intenta publicar

Unificar la presentación pública de cada artista dentro de `/artista.html?id=...`; eliminar el Press Kit como página/producto separado, dejando `presskit.html` únicamente como redirección segura. Conservar acceso, historial privado y funciones del canal.

## Condiciones verificables antes de publicar

1. Confirmar mediante comparación `main...feature/artist-channel-only-20261201` que **no se modifica** `worker.js`, configuración de API, bindings, secretos, cron ni código de migración D1/KV.
2. CI **source-only**, integración general y preservación de Worker en estado **SUCCESS** sobre el SHA exacto que se publicará.
3. QA de navegador con datos sintéticos: pantallas 320 px, 390 px y escritorio, enlace heredado válido e inválido, un solo botón Compartir, enlaces HTTPS correspondientes al proveedor y ninguna escritura a API.
4. QA de identidad con datos sintéticos: artista titular aprobado puede editar privados y perfil; un revocado/no reclamado no puede editar, publicar ni ver datos privados. La autorización del Worker no depende de PRO; no exponer la información del workspace privado.
5. Revisar el frontend realmente publicado y registrar de forma verificable: **proyecto Pages destino, ID del despliegue actual, hash/commit de referencia, archivos estáticos publicados y método probado para restaurar la versión anterior**. El hecho de que GitHub apruebe un PR no acredita acceso de publicación en Cloudflare.
6. Publicar primero en **preview Pages aislado** sin sobrescribir el entorno protegido. Verificar navegación, login, catálogo, artista y compatibilidad con la API actual, sin modificar cuentas reales.
7. Solamente después de validar el preview, desplegar Pages mediante permisos efectivos y con **rollback funcional acreditado**. Comprobar el nuevo despliegue de forma no destructiva, documentar ID y versión de retorno; revertir si falla.

## Límites

- **No publicar automáticamente desde este PR** ni fusionar hasta QA y revisión.
- No tocar `uadav-api` productivo (`2cbe250c` observado al inicio de esta tarea), ni D1, KV, cron ni secretos.
- Mantener PR #85 (backend histórico) en borrador separado.
- No borrar datos históricos del antiguo workspace, ni permitir que la redirección pública lea esos datos.
- Las pruebas sintéticas no sustituyen pruebas de acceso real autorizadas.
- Si algún control no está acreditado, el estado es **BLOQUEADO PARA PUBLICACIÓN**, no «terminado».
