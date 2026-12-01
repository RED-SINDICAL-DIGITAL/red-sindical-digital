# UADAV Stream — Decisión definitiva: perfil y canal artístico unificados

**Decisión aprobada por el responsable del proyecto.** No existe más un módulo comercial ni sección pública separada «Press Kit». La presentación profesional es el **perfil/canal del artista**.

## Experiencia pública

- Una sola ficha, un solo canal y un solo enlace para compartir.
- La ficha presenta, según disponibilidad y decisión del titular, foto, portada, nombre artístico, disciplina, localidad, biografía, trayectoria, material multimedia, espectáculos, cartelera, redes y contacto profesional.
- Solo perfiles reclamados y aprobados pueden gestionar sus propios datos y activar contacto/contratación, apoyo y chat, con sus controles existentes.
- Perfiles de catálogo/editoriales se mantienen como catálogo público, sin funciones de gestión ni contratación atribuibles a alguien que no reclamó la cuenta.
- Acción principal **Compartir perfil**. No crear un segundo enlace ni una pantalla de Press Kit. La descarga de PDF puede estudiarse después, sin bloquear la entrega.
- Una interfaz accesible, compacta y móvil primero: «menos es más».

## Edición en Mi Perfil

- **Mi Perfil → Mi artista** es el único editor.
- Secciones simples dentro del mismo lugar: Información, Contenido, Eventos y Contacto, sin panel adicional «Press Kit», ni duplicación de formularios.
- Conservar preferencias de visibilidad por campo y toda la privacidad actual: no publicar presupuestos, clientes, leads, agenda interna ni notas privadas.

## Retiro seguro del legado

1. Inventariar rutas UI/API y enlaces previos como `/presskit.html`, `/share/presskit`, `/api/public/presskit` y datos guardados en `artist_workspaces`; evaluar el uso concreto antes de cambiarlos.
2. Redirigir enlaces públicos antiguos hacia el perfil artístico correspondiente, cuidando ID e identidad; evitar 404 innecesarios y redirecciones abiertas.
3. **No borrar automáticamente D1/KV ni datos existentes.** Migrar al perfil solamente campos explícitamente públicos y útiles. Conservar los privados inaccesibles desde endpoints públicos.
4. Eliminar tarjetas, textos, navegación, CTA y botones de «Press Kit» como herramienta independiente. Mantener retrocompatibilidad temporal de rutas si otros clientes aún las usan.
5. Quitar de interfaz y ofertas comerciales PRO y UADAV Ticket, conforme a las decisiones del producto. No eliminar todavía las columnas/tablas heredadas ni cambiar accidentalmente reglas de otras funciones hasta pasar pruebas de regresión.
6. Verificar: perfil editorial vs. reclamado, autorización/transferencia/revocación, compartir perfiles anteriores, visibilidad por campo, UI móvil/PC, cuenta/correo, privacidad de datos, links de contratación, apoyo y moderación del chat.

## Alcance y estado

**Especificación aprobada, pendiente de implementación y pruebas.** Este documento NO despliega código, modifica Cloudflare ni certifica que la interfaz ya cambió. Preparar cambios en PR, probar en aislamiento y staging, y llevar a producción con versión de retorno y datos preservados. Mantener la versión productiva actual intacta hasta ese cierre.

## Implementación de interfaz y pruebas (01/12/2026)

- `artista.html`: ya no muestra Press Kit aparte; incluye redes oficiales obtenidas exclusivamente del perfil público, URLs HTTPS sin credenciales y dominios que coinciden con el proveedor anunciado.
- `uadav-share-v136.js`: las llamadas históricas para compartir un kit convergen en compartir el perfil.
- `presskit.html`: redirección de enlaces antiguos hacia el canal; nunca renderiza contenidos antiguos.
- `uadav-artist-links-v128.js`: las funciones antiguas `published/showKit` quedan como adaptadores sin consulta a la API del kit ni presentación de botón.
- `gestionar-artista.html`: editor principal y enlace «Ver mi canal». El enlace a datos privados anteriores queda secundario, sin navegación pública adicional.
- `mi-espacio-artista.html`: sólo presenta pestañas de registros históricos privados (shows, presupuestos, agenda, seguimientos). Su edición requiere titular reclamado/aprobado y coincidencia de ID con la sesión; **el backend de `artist/workspace` mantiene en D1 los controles de token, propietario activo y revisión concurrente**. No depende de un pago PRO. No está permitida la publicación pública del antiguo kit desde esta navegación.
- `tests/artist-channel-unified.test.cjs` + CI source-only `.github/workflows/artist-channel-unification.yml`: **ejecución GitHub Actions #46554347755: SUCCESS**. Incluye sintaxis JS embebida en HTML y verificaciones de interfaz. Esto **no sustituye QA interactivo con sesiones y permisos reales**.

**Transición pendiente antes de publicar frontend:** pruebas navegadas de titular aprobado/revocado y perfiles editoriales, comparación con el Pages actualmente desplegado y publicación reversible de Pages; revisar entradas periféricas y retirar código inalcanzable de PRO/Press Kit en forma separada de cualquier migración de D1. No cambiar el Worker productivo activo `2cbe250c` mediante estas tareas. El endpoint antiguo permanece sólo para compatibilidad histórica hasta revisar consumidores.
