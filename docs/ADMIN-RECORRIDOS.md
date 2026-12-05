# Admin: criterio de cierre
La operación diaria va primero. Las herramientas técnicas siguen disponibles en Herramientas avanzadas. Ocultar una opción de interfaz no reemplaza los permisos del servidor.

## Implementado en este candidato
- Resumen con acceso a Artistas, Cartelera, Bolsa y Radios. Menú agrupado por tareas, con todos los destinos existentes y buscador por intención.
- La afiliación se confirma o revierte aparte del editor del perfil. Una ficha sin estado verificable no habilita guardado.
- En Cartelera se usa un solo enlace externo opcional para entradas. No se crea venta, cupo ni reserva interna. Si no se cambia el enlace, se preserva la configuración histórica.
- El endpoint anterior de edición de Cartelera fuerza estado publicado. Admin impide guardar un evento oculto por esa vía hasta que exista y se ensaye una edición que preserve la visibilidad.
- Cambiar un módulo no borra ni exige volver a confirmar opciones desconocidas ya guardadas; solo se verifican los controles que este Admin conoce.

- Pendientes reúne las bandejas activas y abre el registro exacto, sin acciones de rechazo o cierre duplicadas. Consultas distingue caídas de bandejas vacías, incorpora búsqueda por palabras sin tildes y ordena por fecha. El historial de entradas está separado y en modo consulta.
- Base autorizada del trabajo: Admin servido por producción cotejado byte a byte contra `0663c65460a2475a060842d3145df99142ae4d90`. La versión previa de pruebas no sustituye esta fuente.

## Pendiente antes de dar Admin por terminado
1. Pendientes y Consultas: verificados en Chromium móvil y escritorio con datos ficticios. Pendiente contraste autenticado en el servidor de pruebas cuando se acredite paridad de rutas.
2. Bolsa: el Worker activo devuelve solo oportunidades visibles incluso al Admin. El parche acotado `docs/patches/admin-bolsa-visibilidad.patch` se probó contra la copia exacta del Worker productivo `da179cbf`, con SQLite/KV sintéticos. No reemplazar el Worker con el de main. El Admin no habilita ocultar ni reactivar hasta que el servidor devuelva la lista privada compatible; la ruta pública se mantiene igual. Si falla la carga de Postulaciones, no muestra un cero ficticio.
3. Cartelera: el Worker productivo no tiene el endpoint de ocultar/restaurar que espera el Admin, y tanto editar un evento como ciertas acciones de destacar fuerzan `published`. Antes de activar visibilidad, resolver y probar consistencia entre D1 y las listas KV, listado y enlace directo, y edición/destaque sin cambiar visibilidad.
4. Revisar qué controles históricos de entradas y membresías quedan fuera de los formularios habituales. Conservar historial y exportación; no reactivar cobros o reservas.
5. Probar Cuentas, Radio, publicidad y respaldo/importación en móvil y escritorio. No activar correo ni automatizaciones como parte de esta limpieza.
6. Contrastar las rutas y permisos del Admin contra el Worker activo. No sustituir el Worker de producción por una copia de main; publicar solo con respaldo y restauración acreditados.

## Distinciones de producto
- **Contrataciones**: consultas gratuitas al titular del perfil, sin tienda ni comisión.
- **Cartelera**: si hay entradas, el enlace lleva al proveedor externo del organizador.
- **Tienda de artista**: distinta de Contrataciones y de Apoyar. El código histórico menciona merchandising, pero el editor real y el perfil actual no ofrecen una tienda utilizable. En la etapa Artistas, habilitarla solo al titular activo de un perfil propio o reclamado y aprobado, cuando haya configurado y publicado su tienda; nunca a importados sin titular. Diseñar los permisos en el servidor y validar enlaces externos. No implica un sistema de cobros de UADAV.
- Guardián, cobros propios y emisión desde la app quedan fuera de este candidato.


## QA de Bolsa (sin conexión a producción)
- `UADAV_WORKER_BASE=/ruta/al/respaldo node tests/admin-bolsa-visibilidad-worker.mjs` verifica la huella del Worker, reproduce el problema y ejecuta el cambio solo sobre una copia con datos ficticios.
- `node tests/admin-bolsa-visibilidad.chromium.mjs` verifica ambos contratos: servidor anterior y servidor compatible, en pantallas móvil y escritorio. No usa credenciales reales.

## Acabado para PC y celular
- Las tablas principales siguen siendo tablas en PC. En pantallas de hasta 900 px se representan como fichas con campos y acciones visibles. Se conserva el estado, el filtro, el orden de tabulación y la diferencia visual entre edición, acción principal y eliminación.
- Tipografía local, foco visible, blancos táctiles de al menos 44 px y formularios desplazables con acciones al pie. No se cargan fuentes externas.
- El lector local de Excel de 952 kB sin comprimir se descarga bajo demanda para las acciones de planillas. No interviene en el acceso ni en el trabajo diario. Exportación XLSX comprobada en Chromium con la dependencia real.
- Control visual y funcional a 320, 390, 768 y 1365 px con datos ficticios. Este acabado no habilita acciones que el Worker del entorno no soporta.
