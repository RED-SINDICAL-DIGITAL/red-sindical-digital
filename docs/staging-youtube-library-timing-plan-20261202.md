# Diagnóstico de primera carga del canal — solo staging

## Motivo
El 2/12/2026, dos solicitudes públicas al canal `UCHdmFPerxgEUdLeDNO2F_NA` devolvieron 50 videos en 4.484 ms y 911 ms respectivamente (PR #106). La variación de la respuesta HTTP no indica por sí sola qué proporción de tiempo corresponde al Worker, al caché o al proveedor.

## Instrumentación propuesta
En `uadavYouTubeLibrary` se devuelve `Server-Timing` **únicamente si las dos condiciones se cumplen**:
1. Binding/variable de entorno `UADAV_PERF_DIAGNOSTICS=staging`.
2. Host de la solicitud contiene el segmento `staging` (por ejemplo `uadav-api-staging.<cuenta>.workers.dev`).

Esto impide mostrar telemetría desde un host de producción aunque se configurase accidentalmente la variable. No se exponen claves, nombres de clientes, correos ni contenido de la respuesta en los encabezados.

| Métrica/encabezado | Significado |
|---|---|
| `uadav_total` | Tiempo total hasta crear la respuesta |
| `uadav_kv` | Tiempo de consulta a la caché KV de la biblioteca |
| `uadav_resolution` | Tiempo desde fallo de caché hasta respuesta, incluye metadata, proveedores y escritura de caché |
| `uadav_external_sum` | Suma de tiempos de llamadas de `fetchJSON` a proveedores (pueden ser concurrentes, **no** sumarla al total) |
| `X-UADAV-Diag-Calls` | Cantidad de solicitudes de `fetchJSON` ejecutadas |
| `X-UADAV-Diag-Source` | `kv`, `invidious`, `youtube_api`, `youtube_channel_page`, `error` o `none` |

En staging la respuesta se marca `Cache-Control: no-store` para impedir que un caché HTTP intermedio oculte la medición del Worker. El uso de KV del Worker continúa intacto. En producción los encabezados y `Cache-Control` no cambian.

## Condiciones de prueba
- Confirmar el **script exacto** actualmente desplegado como `uadav-api-staging` y mantener un respaldo para restauración.
- Comprobar permisos reales de publicación y restauración con Wrangler; **no** inferirlos de que exista un botón Rollback.
- Validar que staging utilice KV y secretos aislados. No cambiar bindings, secretos, D1, cron, TURNSTILE ni producción.
- Desplegar el candidato únicamente en staging y activar `UADAV_PERF_DIAGNOSTICS=staging` allí de forma controlada. Ninguna prueba de GitHub Actions modifica Cloudflare.
- Ejecutar un GET público del canal seleccionado y registrar los tiempos desde un runner autorizado, diferenciando `X-UADAV-Diag-Source=kv` frente a una consulta sin caché, **sin borrar el KV**.
- No forzar una falla de caché alterando la clave ni eliminando entradas reales. Usar vencimientos naturales o datos sintéticos de staging.
- Restaurar el Worker staging original y desactivar el flag; volver a verificar la versión activa.

## Alcance y límite
La instrumentación está en un PR **sin integrar ni desplegar**. Los tests de GitHub prueban que los encabezados salen solo en modo staging y que el comportamiento productivo conserva la política de caché anterior. Hasta contar con permisos efectivos de Cloudflare y staging accesible, **no se dispone de tiempos internos reales**. No se deben inferir resultados de la prueba sintética.

Si el total sigue variando mucho, comparar 3–5 muestras de caché caliente y 3–5 después de expiración natural. No modificar producción hasta identificar una causa concreta, documentar impacto y tener rollback probado.
