# Afiliación individual: validación y publicación

El listado de Artistas abre «Editar afiliación» y guarda por id de ficha. La operación no publica, no oculta, no transfiere propiedad y nunca escribe el catálogo `artistas` de KV. El formulario general conserva el valor legado y no ofrece el cambio de afiliación.

El valor específico vive en un registro D1 `settings` con prefijo `artist-affiliation:`. Al consultarlo, tiene prioridad sobre el valor legado; si no hay registro nuevo se respeta el anterior. Cada operación comprueba la revisión y se confirma junto a su registro de auditoría. No se requiere migración o recurso pago: usa `settings` y `audit_log` existentes. Si falta D1 o el guardado no se confirma, el modal no ofrece un reintento ciego. Los accesos gremiales consultan el valor efectivo antes de habilitarse.

## Comprobación fuera de producción

- Usar el par Admin + Worker de esta rama. El Admin por sí solo no puede escribir con un Worker anterior.
- Comprobar que el origen, D1 y KV son de pruebas. Usar una única ficha sintética ya registrada y mantener otra como control.
- Registrar estado, acceso y visibilidad; confirmar afiliación, recargar, revertirla y volver a recargar. La ficha vecina, el catálogo KV y los datos del perfil deben mantenerse iguales. Verificar las dos entradas de auditoría.
- No hacer el ensayo con una cuenta o ficha real. No usar una operación masiva como alternativa.

## Reversión

No desplegar en producción sin aprobar y verificar la vuelta atrás de ambos componentes. Un Worker anterior no lee el registro D1 nuevo: si ya hubo cambios efectivos desde la publicación, no revertir solo el código. Inventariar primero las nuevas afiliaciones, preservar las decisiones y revisar el traspaso antes de servir nuevamente la lógica anterior. En un ensayo sintético, volver al estado inicial desde el modal con la revisión actual y comprobarlo antes de restaurar los componentes.
