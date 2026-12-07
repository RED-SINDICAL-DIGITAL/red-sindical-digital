# Tienda en el perfil artístico

Se ofrece un **enlace de tienda externa**, no cobros, catálogo ni carrito dentro de UADAV. El enlace no es público hasta que el titular lo habilita. El panel consulta al servidor; una ficha importada, un reclamo pendiente y un perfil sin enlace confirmado no muestran Tienda. El enlace se guarda aparte del borrador general del perfil. Al cambiar la titularidad el enlace anterior deja de ser público y no se transfiere.

Este borrador no modifica el Worker activo. Antes de cualquier salida, preparar un candidato desde la versión vigente, ejecutar el esquema SQL únicamente en una D1 de pruebas autorizada, y comprobar creación, publicación explícita, ocultamiento y cambio de titular con perfiles ficticios. El esquema es independiente y no modifica tablas existentes. La publicación requiere validar la API y su reversión antes del frontend. No correr la prueba contra datos reales ni ejecutar la migración en producción como parte de QA.
