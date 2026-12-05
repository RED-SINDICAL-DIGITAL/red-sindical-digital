# Admin: criterio de cierre
La operación diaria va primero. Las herramientas técnicas siguen disponibles en Herramientas avanzadas. Ocultar una opción de interfaz no reemplaza los permisos del servidor.

## Implementado en este candidato
- Resumen con acceso a Artistas, Cartelera, Bolsa y Radios. Menú agrupado por tareas, con todos los destinos existentes y buscador por intención.
- La afiliación se confirma o revierte aparte del editor del perfil. Una ficha sin estado verificable no habilita guardado.
- En Cartelera se usa un solo enlace externo opcional para entradas. No se crea venta, cupo ni reserva interna. Si no se cambia el enlace, se preserva la configuración histórica.
- El endpoint anterior de edición de Cartelera fuerza estado publicado. Admin impide guardar un evento oculto por esa vía hasta que exista y se ensaye una edición que preserve la visibilidad.
- Cambiar un módulo no borra ni exige volver a confirmar opciones desconocidas ya guardadas; solo se verifican los controles que este Admin conoce.

## Pendiente antes de dar Admin por terminado
1. Revisar las bandejas de Pendientes y Consultas con fichas ficticias. Separar avisos operativos, afiliación, contratación y destacados para no repetir acciones.
2. Probar recorrido crear, editar, ocultar y restaurar en Cartelera y Bolsa con servidor de pruebas compatible. Verificar la edición segura de ocultos antes de desbloquearla.
3. Revisar qué controles históricos de entradas y membresías quedan fuera de los formularios habituales. Conservar historial y exportación; no reactivar cobros o reservas.
4. Probar Cuentas, Radio, publicidad y respaldo/importación en móvil y escritorio. No activar correo ni automatizaciones como parte de esta limpieza.
5. Contrastar las rutas y permisos del Admin contra el Worker activo. No sustituir el Worker de producción por una copia de main; publicar solo con respaldo y restauración acreditados.

## Distinciones de producto
- **Contrataciones**: consultas gratuitas al titular del perfil, sin tienda ni comisión.
- **Cartelera**: si hay entradas, el enlace lleva al proveedor externo del organizador.
- **Tienda de artista**: distinta de Contrataciones y de Apoyar. El código histórico menciona merchandising, pero el editor real y el perfil actual no ofrecen una tienda utilizable. En la etapa Artistas, habilitarla solo al titular activo de un perfil propio o reclamado y aprobado, cuando haya configurado y publicado su tienda; nunca a importados sin titular. Diseñar los permisos en el servidor y validar enlaces externos. No implica un sistema de cobros de UADAV.
- Guardián, cobros propios y emisión desde la app quedan fuera de este candidato.
