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

## Cartelera: ensayo de visibilidad, no apto para publicar todavía
El Admin utilizado en la revisión coincide byte por byte con producción. El ensayo partió de la copia acreditada del Worker `da179cbf`, no del Worker de staging. Con SQLite y KV ficticios se verificó:
- Anterior: guardar un evento oculto lo vuelve a mostrar en la lista y en el acceso directo.
- Propuesta: la visibilidad tiene un registro separado en D1. Ocultar, editar y aceptar o rechazar una solicitud de destaque conserva la ocultación, el título actualizado y el enlace externo. El mismo ID se restaura en la lista y el enlace directo. También cubre alias del API, feed, sitemap y colecciones automáticas; con D1 inaccesible, el listado y el enlace directo responden 503 sin mostrar la ficha.
- Bloqueo de reversión reproducido: si se vuelve al Worker anterior mientras existe un evento ocultado con la propuesta, ese Worker no reconoce el registro D1 y vuelve a mostrarlo. No usar ese binario como destino de reversión después de que existan ocultaciones.
- Antes de ampliar: verificar entradas manuales de portada y colecciones, anuncios vinculados, caché de navegador/PWA y enlaces por URL, réplicas D1 y auditoría de cambios. El prototipo no migra fichas históricas ni reemplaza una prueba en staging compatible.

Repetición local: `python docs/patches/ensayo-cartelera-visibilidad.py RESPALDO_EXACTO DESTINO_QA_NUEVO`; después `UADAV_CARTELERA_QA=DESTINO_QA_NUEVO node tests/admin-cartelera-visibilidad-worker.mjs`. El constructor verifica la huella y no cambia el archivo original.


## Cartelera: versión de rescate ensayada
- El generador produce tres versiones separadas: original, candidata y rescate. Rescate lee las mismas decisiones D1 de la candidata, niega cambios de visibilidad (409), conserva el estado oculto en todas las rutas probadas y permite la edición y la resolución de destacados sin publicar la ficha. El Admin conserva la fila y muestra «Los cambios de visibilidad están en pausa»; no ofrece botones de ocultar o volver a publicar en ese modo.
- Prueba aislada con una misma base y KV: candidata oculta, rescate mantiene el oculto y conserva datos/ID, candidata vuelve y restaura. Se comprobó que el registro de visibilidad no cambió durante el rescate y que ambas versiones responden 503 sin mostrar datos si la lectura falla. Chromium verificó PC y móvil con contratos simulados.
- Secuencia propuesta: primero acreditar en staging una versión de rescate real y su retorno; probar las versiones sobre los mismos datos ficticios. Condiciones de producción: huellas actuales, permisos efectivos de despliegue y reversión, reversión a **rescate** y nunca al Worker anterior cuando existan eventos ocultados, lectura de verificación desde listado y enlace directo, y control de caché.
- Bloqueo restante: Cartelera muestra hasta 120 segundos una copia local anterior antes de confirmar sus fuentes. Un evento ocultado después de guardar esa copia podría aparecer como previsualización vieja aunque el enlace directo ya no funcione. Revisar revalidación y caché del navegador/PWA, banners y referencias manuales antes de prometer ocultación pública inmediata. No se cambió el SWR de los otros módulos.

## Copias públicas de Cartelera
- Cotejadas contra producción, con coincidencia byte a byte previa al cambio: `cartelera.html`, `evento.html`, `index-v117.html` y `service-worker.js`. El Service Worker servido se desregistra y no tiene manejador de peticiones; el caso reproducido venía de la caché de vistas, no del Service Worker.
- Candidata: solo los eventos pasan a verificación de red antes de dibujar las fichas en Agenda e Inicio. Los demás módulos no cambian. Mientras carga, queda el estado de espera; si ambas fuentes fallan, Cartelera ofrece reintentar. Una respuesta 404/410 del detalle es definitiva y no se sustituye con la copia del listado. El enlace directo y la agenda vuelven a consultar al regresar; las respuestas demoradas no pisan las recientes.
- Verificación: pruebas de contrato más navegador real simulado con datos ficticios, incluido arranque sin red y regreso al enlace directo. No se tocó producción.
- Pendiente antes de publicación: validar la combinación en un staging con Worker compatible, probar banners y referencias manuales frente a una ocultación, y preparar rescate que retenga el mismo criterio en servidor **y** páginas. No se promete retirar capturas, pestañas nunca revalidadas ni contenido ya guardado fuera de la aplicación.

## Banners manuales y ensayo integrado
- Cotejo productivo: Cartelera servida coincide con la fuente verificada; la lectura anónima de `/api/cartelera_slider` responde 401. El nuevo contrato conserva el formulario y guardado privado, y expone solo modo, duración y campos explícitamente públicos de los banners activos, sin caché. Los banners enlazados a fichas UADAV ocultas o inexistentes se excluyen; los generales o externos no dependen del catálogo. La interfaz también coteja enlaces a eventos con el listado confirmado.
- Verificado localmente con workerd, tres versiones del Worker, una misma D1 y KV sintéticas, y Chromium en 390/1365 px. Desde Admin se ocultó una ficha: desaparecieron el listado, el acceso directo y su banner, y quedó visible el banner general; el rescate conservó ese resultado y la candidata volvió a mostrar la misma ficha tras restaurarla.
- Cloudflare remoto: el Worker histórico de Cartelera QA muestra solo D1, no el KV requerido por el recorrido; el de staging compartido no se reemplazó. Para reproducirlo remotamente hay que acreditar un Worker, D1 y KV separados y su retirada sin afectar el entorno compartido. No se desplegó el Worker candidato o de rescate.
- Para el ensayo local: generar `DESTINO_QA_NUEVO` con el constructor anterior y ejecutar `UADAV_CARTELERA_QA=DESTINO_QA_NUEVO node tests/cartelera-workerd-integrado.mjs` con Miniflare y Playwright instalados; `UADAV_QA_WIDTH=1365` activa la prueba en PC.

## Editor de banners de Cartelera
- Cotejado antes del cambio contra el Admin que sirve producción. En vez de seis formularios abiertos, muestra las fichas guardadas y agrega un borrador cuando hace falta, hasta seis visibles. Se puede cambiar el orden, poner en pausa o vincular a un evento con un selector. No hace falta copiar el enlace de una ficha.
- Vista previa local de texto, imagen y botón, sin activar enlaces. Muestra si el modo de portada no incluye el banner, si está pausado o si el evento no figura visible. Un banner general sigue siendo independiente. El editor conserva configuraciones y campos históricos desconocidos.
- Comprueba que otra sesión no haya cambiado la portada antes de guardar y vuelve a leerla antes de mostrar confirmación. Si falla el guardado, conserva el formulario abierto. Producción no se modificó; el contrato público del Worker sigue pendiente de la prueba remota aislada.

### Publicidad: espacios fijos
- Cotejado con el Admin servido en producción (`0663c65`, HTML `cb1a561e…`) y la ruta `/api/banners` del Worker activo de referencia. Se conserva el esquema y los espacios Superior, Entre secciones y Pie. No se cambia la publicación ni la segmentación.
- Distingue sin pieza, activo y pausado. Guardar no reescribe espacios sin cambios y conserva los metadatos. Al quitar una imagen se elimina el HTML generado anterior sin tocar el código histórico de otros espacios.
- Confirma cambios con una lectura posterior, advierte si hubo cambios de otra sesión y conserva el formulario ante errores. La comprobación previa no es un bloqueo transaccional y la lectura inmediata puede demorar si el KV todavía no refleja el guardado.
- Si falla la carga de productos o campañas, no muestra cero; permanece accesible el editor de espacios. Gestión comercial tiene su propio acceso.
- Prueba de navegador con datos ficticios, 390 y 1365 px: `CHROMIUM_BIN=/tmp/chromium node tests/admin-publicidad.chromium.mjs`.

### Campañas: vista de consulta si el servidor no confirma soporte
- Comparado otra vez con producción (`0663c65`, Admin HTML `cb1a561e…`). La copia comprobada del Worker activo no declara el contrato territorial de `/api/advertising/policy`; el guardado en el admin ya exigía ese contrato, pero recién avisaba al final. No se cambian el Worker, la pauta pública ni los permisos.
- Al entrar a Precios y destacados, el Admin verifica la capacidad disponible. Si no está confirmada, conserva el listado, permite ver detalles (solo lectura) y muestra cómo volver a comprobar. Los productos se gestionan por separado. Los resúmenes de Publicidad enlazan a una sola pantalla de gestión.
- Chromium en 390 y 1365 px, con campañas ficticias: capacidad ausente y recuperación sin emitir escrituras. Por separado queda verificar la entrega pública de campañas bonificadas en un Worker de QA.

### Cuentas personales: resultados y acciones validados
- Referencia de producción: HTML `cb1a561e…` y script de cuentas `962dd974…`. El listado en producción busca por nombre; se conserva la separación de cuentas, artistas y correo. No se cambian la API ni los permisos.
- Cambiar la búsqueda retira las tarjetas anteriores; se descartan respuestas tardías, se diferencia sin resultados de un error y se conserva lo ya cargado si falla una página adicional.
- La confirmación de eliminación sigue exigiendo escribir ELIMINAR. Antes de enviar, el editor comprueba identidad, revisión, nombre y que la cuenta no administre artistas. Si cambió desde que se abrió, no envía la eliminación.
- Prueba sintética en Chromium 390 y 1365 px: paginación, cambio rápido de resultados, recuperación, consulta fallida y rechazo de confirmación con revisión cambiada; ninguna petición de borrado.

### Radio: estado de la bandeja de pedidos
- Cotejado con Admin servido en producción (`0663c65`, HTML `cb1a561e…`): el fallo de carga se convertía en una lista vacía. Se conserva el contrato de pedidos y el comportamiento de Emisoras, operadores y reproducción.
- Si no se puede comprobar la lista, Radio muestra «Pedidos (no disponibles)» y ofrece reintentar; las emisoras siguen editables. «Pedidos 0» se muestra solo con respuesta válida. Revisar y reintentar no modifica pedidos.
- Recorrido sintético de Chromium a 390 y 1365 px: error HTTP, respuesta inválida, vacío confirmado y recuperación de un pedido; sin escrituras.

### Respaldo: revisión local y comparación sin restaurar
- Cotejado con el Admin servido en producción (HTML `cb1a561e…`). Ahora se distinguen archivos incompletos, anteriores sin huella y con huella verificada. Una huella válida verifica el contenido, no quién lo generó.
- La revisión del archivo no consulta la base ni lo sube. Comparar solicita la copia actual solo después de revisar el archivo, no escribe y no confunde distinto orden de claves con distinto contenido. Si se cambia de archivo o de pantalla, se descarta el resultado anterior. La restauración continúa bloqueada.
- Chromium 390 y 1365 px con respaldos y ofertas ficticias: JSON inválido, huella alterada, cambio rápido de archivo, comparación de una oferta y ninguna escritura.

### Cartelera: corregir una ficha sin volver a publicarla
- Cotejado con el Admin servido en producción (HTML `cb1a561e…`) y el respaldo exacto del Worker `e8e92443…`. El servidor anterior republicaba al editar por la ruta común; las fichas ocultas no se envían a esa ruta.
- Solo el candidato y su versión de rescate anuncian y admiten edición de ocultos en una ruta PATCH independiente. El Worker anterior la rechaza sin escribir; la ruta protegida no acepta cambios de visibilidad y rechaza fichas que ya no están ocultas.
- Ensayo aislado con workerd, D1/KV y Chromium 390 y 1365 px: ocultar, editar desde Admin, conservar ficha y banner vinculados fuera del catálogo, mantener la pausa de visibilidad en rescate y republicar después con la corrección. No se publicó ningún Worker remoto.

### Cartelera: filtro de visibilidad
- Cotejado con el Admin servido en producción (`cb1a561e…`), que no separa la lista por visibilidad. El Admin candidato permite ver todos, visibles, ocultos u otros estados cuando el servidor confirma acceso al catálogo administrativo. Con la API anterior no muestra un filtro que no puede respaldar.
- Filtrar no escribe ni cambia de ficha. Las fichas no visibles no ofrecen un enlace público; creación, editor, banners y destacados se mantienen separados. Prueba con tres estados ficticios en 390 y 1365 px.

### Bolsa: encontrar y gestionar postulaciones
- Cotejado con el Admin servido en producción (HTML `cb1a561e…`). El listado usaba los identificadores como referencia principal; ahora muestra y permite buscar el título de la oportunidad si ya se conoce, conserva ambos identificadores y no genera consultas adicionales.
- Los estados se leen en castellano. Si falla el guardado, se conserva la selección en pantalla. Mientras se guarda solo se envía un cambio, asociado al identificador de la postulación y no al de la oferta. Se conserva la búsqueda al actualizar la fila confirmada.
- Chromium 390 y 1365 px con ofertas y personas ficticias: búsqueda de una oferta, título ausente, error y reintento, confirmación del identificador correcto y bloqueo de doble envío.
