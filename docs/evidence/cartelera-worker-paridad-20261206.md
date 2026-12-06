# Worker completo: validación aislada de Cartelera

El Worker productivo cotejado reporta V11.7, build 11754, D1/KV habilitados y cola/correo deshabilitados. El código de partida coincide por SHA-256 con el respaldo de producción. No se modificó producción ni se usaron registros o credenciales reales.

El primer ensayo reprodujo un evento oculto que seguía visible en una colección manual. El generador ahora excluye esas referencias de la lectura pública sin borrar la lista editable. La comprobación abarca referencias de evento explícitas, eventos vecinos y contenido no relacionado.

Resultado: 71 comprobaciones locales aprobadas con los tres Workers completos sin adaptador de QA, Workerd (compatibilidad 2026-08-27, misma fecha que producción), D1 y KV ficticios, red externa bloqueada. Se compararon 24 combinaciones de rutas/métodos por variante, se ejecutó el cron en las tres variantes y se comprobó ocultamiento, rescate y republicación. La sesión Cloudflare confirmó la versión activa da179cbf al 100 %, sin flags adicionales, D1 `DB` y KV `UADAV_DB`, sin disparador cron ni consumidor de cola configurados. Se verificó además el manejador cron local; la cola no se ensayó porque no está activa. El recorrido Admin → Cartelera → banner → rescate pasó en Chromium a 390 px y 1365 px. El laboratorio remoto anterior validó la versión anterior con adaptador; no acredita estos nuevos archivos.

Generar en un directorio inexistente y ejecutar con Miniflare disponible:
```sh
python3 docs/patches/ensayo-cartelera-visibilidad.py worker.js /tmp/cartelera-qa-nueva
UADAV_CARTELERA_QA=/tmp/cartelera-qa-nueva node tests/cartelera-worker-paridad.cjs
```

SHA-256: candidato `2aafec7ea965df6022bfb23b2e7ee32fb4f48405ef42e19467fcd6840fcd5b63`; rescate `d13faac71895068c6dc317473e770e5e59fed5218780ad3a402c29e25a6976ed`.

**Pendiente para el despliegue**: ensayar este candidato y rescate corregidos en Cloudflare aislado con fecha de compatibilidad 2026-08-27, sin datos reales, y acreditar allí la reversión. El rescate conserva los ocultamientos; el Worker antiguo no es un rescate seguro una vez que se habiliten los cambios de visibilidad. La salida de #163 no depende del Worker.
