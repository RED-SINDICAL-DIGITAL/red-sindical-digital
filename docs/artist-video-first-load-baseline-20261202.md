# UADAV Stream — línea de base de primera carga de videos

Fecha de observación: **2 de diciembre de 2026**. Consulta solo lectura desde un runner de GitHub Actions a la API pública existente. **No modifica Worker, D1, KV ni Admin**.

## Muestra inicial

- Workflow: [Artist video first-load diagnostic, ejecución 46914584996](https://github.com/RED-SINDICAL-DIGITAL/red-sindical-digital/actions/runs/46914584996).
- Fuente: `GET /api/youtube/channel_library?id=UCHdmFPerxgEUdLeDNO2F_NA&kind=videos` (canal público utilizado para prueba de Soledad Pastorutti).
- Estado HTTP: **200**.
- Resultado: **50 videos**, canal coincidente, respuesta de **16.153 bytes**.
- Tiempo hasta recibir encabezados HTTP: **4.473 ms**.
- Tiempo total de respuesta y lectura del JSON: **4.484 ms**.
- Diferencia posterior a los encabezados: **11 ms**.
- Encabezados `cf-cache-status` y `server-timing`: ausentes/no observados.

**Interpretación provisional:** en esta muestra el tiempo dominante ocurre antes de recibir la respuesta desde el endpoint público, no en la descarga del pequeño cuerpo JSON. Una medición aislada no permite afirmar que todos los usuarios esperan ese tiempo ni identificar de forma concluyente cuál dependencia interna produce la demora (Worker, YouTube o caché).

## Qué se midió y qué no

Se midió el tiempo HTTP desde GitHub Actions, no desde Rosario ni desde el dispositivo del usuario. No se midieron el tiempo de pintura del DOM, las miniaturas, la reproducción, ni la latencia del primer clic en navegación real. Los tests de Chromium del PR #104 y #105 validan representación y estabilidad, pero usan respuestas controladas y no sustituyen una medición real de YouTube.

## Próximo diagnóstico recomendado

Si otra muestra repite varios segundos hasta encabezados, el siguiente paso más efectivo es **analizar en staging** la latencia del endpoint para primera página y el estado de caché; medir proveedor/caché antes de modificar el Worker productivo. No aumentar precargas masivas ni hacer consultas extra en cada visita: pueden incrementar costos y saturación. Mantener verificación del canal exacto (ID `UC...` o `@handle`) y TTL de caché explícitos.
