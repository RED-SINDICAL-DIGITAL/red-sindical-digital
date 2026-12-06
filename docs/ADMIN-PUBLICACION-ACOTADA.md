# Admin: candidato acotado para Cuentas y Radio

Base de producción: `0663c65460a2475a060842d3145df99142ae4d90`. El `admin.html` servido al iniciar tenía SHA-256 `cb1a561ee85e48d4cc12b000c2f7ba1c081cb6d03c4c727c15da0ba7408b865d`, igual al archivo de la base.

Solo Cuentas personales y lista de pedidos de Radio. Se mantienen rutas, permisos, edición de emisoras y acciones existentes. El paquete no incluye Worker, secretos, D1, KV, caché público, edición de afiliación, ofertas, campañas, Cartelera ni banners.

Probado con datos ficticios en Chromium a 390 y 1365 px y con los controles de regresión de Cuenta, estado de pedidos y permisos de operadores. Ninguna escritura en producción. La discrepancia de versiones de archivos de Artistas se reproduce en la base sin estas mejoras y se sigue por separado.

## Antes de publicar
1. Comprobar que la vista previa corresponde al candidato, apunta a staging y mantiene disponibles ambos recorridos.
2. Verificar el SHA que realmente sirve producción y que no se incorporaron cambios ajenos a este paquete. Registrar el despliegue que se usará como respaldo.
3. Acreditar una reversión verificable de Pages antes de pedir autorización. Si se revierte por Git, usar un nuevo commit que revierta solo este cambio, sin forzar historial ni arrastrar cambios ajenos. Verificar luego el archivo servido y las dos pantallas.
4. No fusionar sin autorización para el candidato concreto. El ensayo remoto de Cartelera sigue en otro paquete.
