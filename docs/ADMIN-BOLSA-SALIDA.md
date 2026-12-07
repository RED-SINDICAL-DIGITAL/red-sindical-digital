# Bolsa y Postulaciones: salida aislada

La base es Pages 09eefbc y Worker 5651e95a. No se modifica Cartelera, Radio, afiliación ni el Worker del repositorio. En la base, la bandeja solo devuelve un arreglo y la ruta de cambiar estado no confirma ni escribe; ocultar un aviso elimina su fila de la lista usada por el Admin. Los botones ahora solo aparecen cuando el Worker declara expresamente que puede operar y separan un error de carga de una bandeja vacía. En compatibilidad anterior, el detalle de la postulación es de solo lectura.

## Dos módulos verificables, sin desplegar

Generar desde un respaldo exacto del módulo 5651e95a, no desde worker.js del repositorio:

    python3 docs/patches/admin-bolsa-worker-5651e95a.py /path/to/worker-5651e95a.mjs /tmp/uadav-bolsa-candidate
    UADAV_BOLSA_QA=/tmp/uadav-bolsa-candidate UADAV_WORKER_BASE=/path/to/worker-5651e95a.mjs node tests/admin-bolsa-workerd.cjs

El generador rechaza otra base. Candidate: de4994a62701d2167ace4df9f7f2f81d257d5242e6ce50b5c7ae96a68b7dac69. Rescue: a148277d00cfbe95c4039f4d051b058d4888c559980d143512c5e28cf399394f.

El estado nuevo de la postulación guarda una revisión por ID en D1. La actualización y su auditoría son atómicas, sin reescribir el listado KV ni enviar avisos. Consultas privadas no cacheables: la bandeja no devuelve hashes y el artista solo ve el estado de su propia postulación. El rescate conserva estados y ocultamientos y pausa ambos cambios. El Worker anterior no es un rescate válido cuando ya existen revisiones nuevas.

## Límites de salida

Workerd exacto con compatibilidad 2026-08-27, D1/KV descartables y red cerrada: base anterior, candidato y rescate verificados. Chromium 390/1365: fallo explícito, lectura anterior, ocultar/reactivar, búsqueda, edición del estado y prevención de envío duplicado con API simulada.

Antes de desplegar: verificar que Pages/Worker vigentes siguen siendo esta base; ensayar candidato y rescate con el Worker completo en Cloudflare aislado (sin datos reales ni correo); confirmar la vista de Pages exacta y su vuelta atrás conservando #163–166. No habilitar el Worker productivo si no se puede acreditar el rescate. No usar una postulación real para estas pruebas.
