# Respaldo privado de Bolsa: no es una restauración

El Worker vigente a11e954b exporta parte de Bolsa en v7/export, pero el listado KV canónico de Postulaciones no forma parte de la descarga general. La copia acotada scope=bolsa devuelve solo las dos colecciones canónicas y las revisiones de estado guardadas en D1. Es de solo lectura, estrictamente administrativa, privada y sin caché. Si falta D1 o una colección no se puede leer, no produce una descarga parcial. La huella comprueba integridad, no origen. No se cambia el respaldo general.

El archivo puede contener datos de postulantes. No compartirlo, no usarlo contra producción como prueba y no restaurar con este editor. El comparador enumera diferencias de las listas; la revisión de estados D1 y cualquier vuelta atrás de datos deben seguir un proceso aparte.

## Generación del Worker aislado

La copia fuente del módulo productivo a11e954b debe tener SHA-256 de4994a62701d2167ace4df9f7f2f81d257d5242e6ce50b5c7ae96a68b7dac69. Insertar una única vez el bloque de docs/patches/bolsa-respaldo-privado-a11e954b.js.inc inmediatamente antes de la ruta general v7/export GET, con una línea vacía entre ambos. El módulo resultante validado localmente tiene SHA-256 161a3ff8e35cd6e6e2a3e237bdc0ad90a31b74735cda21bd4013e17b80b8e0f8. Ejecutar el test con TEST_BOLSA_BACKUP apuntando a ese archivo y Miniflare instalado; Workerd se probó con compatibilidad 2026-08-27 y D1/KV descartables.

El Admin de comparación y descarga pasó Chromium 390/1365 con datos ficticios. Antes de cualquier salida, faltan CI, vista y reversión de Pages y verificación remota de lectura autorizada del Worker en un laboratorio sin datos reales. La restauración desde el Admin sigue bloqueada.
