# UADAV Guardian — diseño v1 | empleado digital supervisado
**Estado:** propuesta arquitectónica actualizada para CBU bancario institucional; sin implementación operativa, producción intacta. **Fecha:** 2026-12-02.
**Repositorio/base:** `RED-SINDICAL-DIGITAL/red-sindical-digital` @ `3df3eec38fb71837fab88285575694bce533b809`.

## 1. Objetivo y premisas
Guardian es un **módulo privado del Admin**, no un administrador con credenciales universales ni una segunda app. Opera como administrativo supervisor y asesor para **UADAV Seccional Santa Fe**, con capacidad delegada para gestionar todos los módulos de UADAV Stream dentro del alcance autorizado, atendiendo control técnico, publicidad, cobros bancarios, clientes, perfiles, soporte, contenidos y rendición de cuentas. Debe ser comprensible para una persona sin conocimientos técnicos, trabajar con registros reales y **no inventar que cobró, publicó, facturó o resolvió**.
Principios: «menos es más»; móvil primero; idioma claro; controles humanos para operaciones sensibles; minimizar datos personales; reutilizar infraestructura existente; sin nuevas pantallas públicas; operación inicialmente sólo en staging.

## 2. Hechos observados en el repositorio
- `admin.html` ya contiene secciones de **Campañas y banners**, **Campañas y promociones**, **Consultas comerciales**, **Pendientes**, **Diagnóstico**, **Historial de cambios**, **Cobros y destacados**, y ajustes comerciales; se reutilizarán en vez de duplicarlos.
- Hay referencias antiguas a pagos PRO y membresías en Admin; **no son parte de la oferta comercial vigente y Guardian no debe revivir PRO, Ticket ni Press Kit**.
- `worker.js` contiene rutas de administración y seguridad; el archivo GitHub no demuestra por sí solo el binario desplegado en Cloudflare. Antes de instrumentar APIs se deberá comparar contra el Worker activo autorizado.
- El stack productivo es Pages + Worker + D1/KV. Evitar agregar Queues, servicios externos, nuevos cron o bindings antes de demostrar necesidad y revisar costos/capacidades.
- El cambio de caché pública `UADAVPublicCache.observePublic` no autoriza cachear pagos, perfiles privados, permisos ni confirmaciones de cobro.

## 3. Diseño funcional de Guardian
**Resumen único de Admin:** cuatro indicadores: «Cobrado», «Pendiente», «Incidentes», «Requiere tu decisión»; más lista de tareas, un botón `Revisar` y un `Pausar Guardian` accesible.
**Capacidades por etapas:**
1. **Supervisor técnico (lectura):** GitHub PR/actions/Pages, estado de Worker, lecturas de D1/KV limitadas, errores de API, carga de perfiles/canales oficiales, proveedores YouTube/Invidious, radio y en vivo, avisos de expiración.
2. **Operador comercial y administrativo (bajo política):** seguimiento de campañas y destacados, cotizaciones desde tabla vigente, instrucciones de transferencia al CBU institucional verificado, recordatorios, atención y respuesta con plantillas aprobadas; sin modificar precios por cuenta propia. También coordina solicitudes de artistas, agenda, trabajo, radio y contenidos, sin alterar decisiones de propiedad, permisos o moderación.
3. **Conciliador de transferencias CBU (acciones verificadas):** consulta exclusivamente autorizada de movimientos acreditados de la cuenta bancaria institucional (API bancaria oficial si existe, o archivo bancario oficial importado por un operador), conciliación con órdenes y alertas; activación de entregables preautorizados sólo cuando el crédito esté efectivamente corroborado. Nunca ordenar transferencias de salida.
4. **Asistente de facturación (posterior):** recopilar datos fiscales mínimos, preparar comprobante y derivar a ARCA/contador con autorización separada. Emisión automática sólo después de homologación fiscal y autorización explícita del titular.
5. **Asistente de soporte:** respuestas preaprobadas; casos de propiedad, conflicto, reportes, sanciones, reembolsos o datos personales escalan al humano.

## 3 bis. Delegación «puede manejar UADAV Stream como yo»
Guardian debe tener **cobertura funcional amplia**, pero no una copia de la contraseña ni la identidad del administrador. La arquitectura se basa en permisos separados por módulo, operaciones registradas, ámbito de la Seccional Santa Fe y niveles de riesgo.

| Ámbito de UADAV Stream | Autonomía tras etapa de pruebas | Escalada obligatoria |
|---|---|---|
| Inicio/Explorar, artistas, catálogos, medios | Controlar calidad, propuestas y preparar correcciones; publicar contenido no sensible solo con reglas y aprobación editorial previa | Retirar perfiles, cambiar titularidad, alterar derechos o fuentes oficiales |
| Cartelera, Trabajo, Radio y En vivo | Detectar errores, asistir registros, preparar avisos y recomendaciones, moderar únicamente spam inequívoco bajo reglas revisables | Cancelar eventos/ofertas, sancionar, cortar una transmisión o alterar acuerdos |
| Publicidad y campañas | Cotizar, emitir instrucciones CBU, conciliar crédito oficial, activar un espacio previamente vendido según tarifa y política | Descuentos, exenciones, devoluciones, cambios de cuenta bancaria, acuerdos extraordinarios |
| Consultas, correos y atención | Respuestas frecuentes basadas en plantillas aprobadas, seguimiento de casos y recordatorios con opt-in | Reclamos legales, conflicto de propiedad, datos sensibles o decisiones sindicales |
| Mantenimiento técnico y calidad | Monitorear, clasificar incidencias, ejecutar tests en staging y proponer PR | Merge/deploy, secretos, Worker productivo, D1/KV, permisos, rollback |
| Informes, administración y presupuestos | Reportes verificados, alertas y conciliaciones de lectura | Ajuste de asientos históricos, cambios de políticas, compromisos jurídicos |

**El supervisor es el humano designado por la Seccional**; Guardian le responde dentro de una jerarquía de permisos institucionales. La operación queda auditada y puede pausarse inmediatamente. Autonomía en tareas rutinarias **no equivale** a facultad legal ilimitada ni a control de todas las cuentas. Se propone una única **Bandeja Guardian** en el Admin, con tareas, solicitudes de aprobación, reportes y botón de pausa.

## 4. Arquitectura: control antes que IA
```
Admin (dueño con sesión MFA, RBAC existente)
   │ petición, aprobación, resumen
   ▼
Guardian UI privado (mismo Admin, sin nueva app pública)
   │
   ▼
Guardian Orchestrator en Worker de staging (endpoints internos)
   ├── Policy Engine determinístico (deny by default, whitelist acciones, topes)
   ├── Task Queue durable / idempotencia D1 (sólo si autorizada, etapa posterior)
   ├── Estado / bitácora D1 append-only + IDs de correlación
   ├── Conectores de solo lectura: GitHub / Cloudflare / indicadores
   ├── Conciliación bancaria: movimientos oficiales de la cuenta CBU institucional (solo lectura) → importación segura o API bancaria autorizada
   ├── Integración fiscal ARCA: etapa posterior, homologación
   └── Modelo de IA optativo, sin secretos, sin poderes sobre D1/Worker/pagos
```
- La IA clasifica, redacta y sugiere. **Las acciones las ejecuta código determinístico** con políticas, identidad humana y registros; ningún prompt puede sobrescribir permisos.
- Primero usar **reglas y verificaciones**. Invocar modelos cuando agregar contexto aporte valor, con redacción segura y exposición mínima de datos.
- Conector GitHub en modo lectura en V1; apertura de PR acotada mediante identidad técnica aislada en V2; nunca merges/despliegues automáticos.
- API interna autenticada, comprobaciones de rol en servidor, tokens con expiración/alcance, doble factor para aprobaciones sensibles, sin claves en navegador, logs o respuestas de IA.
- Eventos y tareas deduplicados por `provider_event_id` / `operation_id`; reintentos con backoff, registro de estado y pausa de automatizaciones. Sin ejecución del mismo efecto dos veces.

## 5. Matriz de permisos del empleado supervisado
| Operación | Automático | Humano |
|---|---|---|
| Leer métricas agregadas de salud, ventas y incidencias | Sí, lectura limitada | Ve resultado y fuente |
| Generar resumen y clasificar tickets no sensibles | Sí | Revisión por excepción |
| Redactar respuestas con plantilla aprobada | Sí | Envío sólo si clase/plantilla aprobadas |
| Preparar cotizaciones de productos con precio vigente | Sí | Cambiar tarifas o descuentos: aprobación |
| Preparar instrucciones de transferencia al CBU institucional | Sólo para importe, producto y cuenta receptora preaprobados | Pedidos especiales y cambios del CBU: aprobación reforzada |
| Conciliar transferencia con movimiento bancario oficial acreditado | Sí, idempotente, sólo si dispone de fuente bancaria autorizada | Comprobantes, ambigüedades y faltantes: revisión |
| Activar destaque adquirido ya autorizado | Sí, sólo tras conciliación y confirmación | Excepciones, reactivaciones y cancelación: aprobación |
| Recordatorios de pago | Sólo plantillas, límites de frecuencia y opt-out | Reclamos especiales: aprobación |
| Crear borrador fiscal | Sí, si existen datos completos y autorizados | Emisión/nota de crédito/reversión: aprobación hasta homologar |
| Reembolso, transferencia bancaria, precios, cambios de permisos | Nunca | Aprobación explícita y fuerte; transferencias por fuera de Guardian V1 |
| Desplegar Worker/Pages, borrar datos, migrar D1, cambiar secretos/Turnstile | Nunca | Flujo independiente de revisión/rollback humano |
| Moderación, baja de artistas y traspaso de propiedad | Nunca | Operador autorizado |
| Abrir una consulta comercial sospechosa | Sólo registrar y alertar | Acción manual |

**Regla de jurisdicción:** Guardian ejecuta sólo tareas para la entidad/titular formal de UADAV Stream. No mezclar fondos sindicales, personales o de terceros sin titularidad legal, trazabilidad y autorización separadas.

## 6. Cobros bancarios a CBU — UADAV Seccional Santa Fe

**Medio exclusivo inicialmente aprobado:** transferencia bancaria en pesos argentinos a una cuenta con **CBU/alias cuyo titular bancario esté acreditado a nombre de la entidad UADAV Seccional Santa Fe**, con capacidad legal y administrativa para cobrar cada producto. No se utilizará Mercado Pago. El número de CBU, alias, banco y CUIT no se suponen: serán cargados y validados por el responsable institucional mediante procedimiento seguro y doble aprobación para cualquier cambio.

**Condición técnica fundamental:** conocer un CBU no concede acceso a movimientos bancarios. Un comprobante enviado por un cliente **no acredita** que se haya recibido el dinero. Guardian puede emitir la orden y registrar una transferencia declarada, pero **no puede convertirla en «cobrado» ni activar publicidad automáticamente hasta obtener evidencia del crédito en la cuenta receptora**. La integración automática requiere que el banco permita una API empresarial/servicio autorizado de movimientos de lectura; de lo contrario, un operador habilitado deberá importar extractos oficiales o aprobar una conciliación bancaria basada en su home banking. No solicitar ni guardar usuario, contraseña, token de banca ni claves de firma de la cuenta.

### Ciclo de venta y verificación de crédito
1. `quote_created`: cliente solicita un producto actualmente habilitado (banner, Hero, destacado Cartelera), provincia, período y tarifa vigente. Nada de PRO, Ticket o Press Kit.
2. `order_pending`: crear orden con identificador único, concepto, vigencia, titular receptor, importe exacto, moneda ARS, fecha de vencimiento y hash de política. No permitir cobros a CBU personal o diferente del institucional validado.
3. `transfer_instructions_sent`: mostrar de manera clara el titular bancario, CBU/alias institucional, monto y referencia de pedido; el cliente puede declarar «Ya transferí» y adjuntar comprobante, **que queda en estado no verificado**.
4. `transfer_reported`: registrar comprobante como indicio; comprobar que no se haya utilizado previamente, pero no confiar en foto, PDF, OCR, correo o mensaje como confirmación.
5. `bank_credit_imported`: obtener movimiento **del banco receptor** mediante canal autorizado de solo lectura o extracto oficial importado por operador; mantener fuente, fecha valor, importe ARS, referencia, cuenta destino, identificador bancario, checksum y usuario que importó. No requerir acceso bancario completo al modelo.
6. `payment_matched`: conciliar de forma determinista importe, moneda, destinatario, ventana temporal y referencia/identidad disponibles. Identificador bancario único impide acreditar dos órdenes con el mismo movimiento. Para transferencias iguales, sin referencia, parciales, sobrantes o de terceros, enviar a `under_review`; nunca decidir por mera coincidencia de importe.
7. `paid_verified`: registrar la acreditación idempotente en D1 con referencia al movimiento receptor y controles de unicidad. La IA no decide este estado.
8. `fulfillment_pending → fulfilled`: activar **solo** el destacado preaprobado que corresponda al pago, con duración/territorio correctos y confirmación de que quedó visible. Si la activación falla, preservar `paid_verified` con incidencia sin volver a cobrar.
9. `refund_or_dispute`: cualquier devolución, reintegro, reversión o reclamo requiere revisión y autorización humana. Guardian **no opera transferencias salientes**.
10. Factura: acción fiscal separada, con responsable y régimen verificados; **cobro no equivale a factura**.

### Estados y excepciones
`draft → quoted → awaiting_transfer → transfer_reported → bank_credit_imported → paid_verified → fulfilling → fulfilled`; alternativas: `expired, rejected, under_review, cancelled, disputed, refunded`.
Nunca saltar de `transfer_reported` a `paid_verified` sin evidencia de movimiento receptor. Si no hay acceso a movimientos oficiales, activar modo **conciliación humana**, aunque haya comprobante legible.

### Controles de gobernanza institucional
- Acreditar representación y autorización de UADAV Seccional Santa Fe para ofrecer el producto y cobrar en la cuenta indicada; definir firmantes, responsables y quién aprueba descuentos/reintegros.
- Las liquidaciones e informes distinguen ingresos **de la entidad** de fondos personales o de otras seccionales. No asumir que quien administra la app es automáticamente firmante bancario.
- Cambiar CBU/alias es una operación extraordinaria con **doble aprobación, verificación fuera de banda y notificación inmediata**; Guardian nunca la realiza solo.
- Mantener extractos completos y documentos bancarios fuera del contexto del LLM, bajo roles de finanzas y retención conforme reglas aplicables.
- Antes de integrar banco, obtener nombre del banco y comprobar oficialmente qué acceso de consulta ofrece a la entidad; el sistema debe funcionar también con conciliación manual.
- Transferencias pueden ser inmediatas en Argentina, pero un CBU por sí mismo **no** provee notificaciones automáticas de acreditación.

### Entidad bancaria probable: Banco Municipal de Rosario (pendiente de confirmación)
El responsable de UADAV Santa Fe indicó **tentativamente** Banco Municipal de Rosario. No convertir esta hipótesis en un dato bancario verificado. Para el piloto, dejar proveedor = `unconfirmed_banco_municipal_rosario`; exigir constatación documental segura del titular de la cuenta y de su CBU/alias antes de mostrar instrucciones de pago. **No registrar el CBU real ni documentación privada en este repositorio.**

**Posibilidades investigadas en material público:**
- `Empresa Online` del Banco Municipal incluye consulta de movimientos/extractos bancarios; esto da fundamento al **método inicial de importación de extractos oficiales por un operador habilitado**, sin compartir contraseñas con Guardian.
- El banco ofrece `MuniPlus` (antes `SIRPLUS`), servicio de recaudación/cobranzas para entidades, potencialmente útil para emisión de referencias y conciliación; su contratación, disponibilidad de integración programática, comisiones y prestaciones para UADAV deben consultarse con el banco antes de elegirlo.
- **No se ha verificado API pública de lectura de movimientos para esta entidad.** No crear integración con scraping de Empresa Online ni automatizar acceso a home banking con claves del gremio.
- El análisis de costos debe comparar: simple transferencia CBU y extractos oficiales vs. MuniPlus si es contratado; no se promete costo cero de conciliación o automatización.

Referencias públicas orientativas (documentación institucional, no credenciales):
- Banco Municipal, instructivo de movimientos Banca Electrónica Empresas: https://www.bmros.com.ar/uploads/pdfs/1663851394073.pdf
- Banco Municipal, consulta de extractos: https://www.bmros.com.ar/uploads/pdfs/1683654317130.pdf
- MuniPlus / SIRPLUS, información sectorial: https://abappra.org.ar/banco-municipal-afianza-sirplus-en-la-region-la-solucion-ideal-para-la-gestion-de-cobranzas

## 7. Datos sugeridos y retención
Sólo diseño de tablas, **no crear ni migrar D1 en esta etapa**:
- `guardian_agents`: agent_id, tenant, version, policy_version, status, allowed_scopes.
- `guardian_tasks`: task_id, type, risk_level, state, requested_by, owner_id, created_at, approved_by, expires_at, result_ref.
- `guardian_approvals`: id, task_id, decision, scope, actor, timestamp, challenge_ref, immutable_payload_hash.
- `guardian_audit`: event_id, correlation_id, actor_type, action, outcome, created_at, redacted_metadata.
- `guardian_commercial_orders`: id, customer_ref, product_ref, price_snapshot_ars, territory, duration, status, expires_at, idem_key.
- `guardian_bank_movements`: id, institution_account_ref, bank_transaction_id UNIQUE per account, source_ref, amount_ars, credit_at, reference, imported_by, imported_at, checksum.
- `guardian_payment_matches`: id, order_id, movement_id UNIQUE, match_method, state, verified_at, reviewer_id, evidence_hash. Transferencias ambiguas no son confirmadas automáticamente.
- `guardian_fulfillments`: id, order_id UNIQUE per item, product, start_at, end_at, state, external_campaign_id.
- `guardian_notifications`: id, recipient_ref, template_id, state, dedupe_key, opt_out, send_at.
No guardar datos de tarjetas, contraseñas, tokens, claves fiscales o contenido íntegro de mensajes en bitácoras; definir retención, acceso y borrado conforme política de privacidad y obligaciones aplicables.

## 8. Informes al titular
**Diario:** estado de plataforma (con fecha/hora y fuentes), incidentes nuevos, órdenes, cobros verificados, campañas por vencer, casos por aprobar, últimos cambios; no convertir fallos de medición en «servicio caído».
**Semanal:** ingresos bancarios acreditados y devueltos, gastos o comisiones bancarias comprobados, ingresos netos conciliados, saldos pendientes, productos destacados vendidos, tasas de cobro/renovación, SLA de incidencias, costo de infraestructura y IA, acciones del agente.
**Mensual:** comparativo con períodos anteriores, análisis por producto y territorio, vencimientos, impuestos **sólo si integrados y validados**, resumen exportable (CSV/PDF en fase posterior).
**Siempre:** distinguir `solicitud` / `facturado` / `cobrado` / `acreditado` / `reembolsado`; indicar moneda ARS, período, hora local Argentina, origen y enlace de evidencia.
Avisos de severidad: informativo, atención, crítico; limitar ruido y repetición.

## 9. Seguridad operativa
- Modo inicial `OFF` con `READ_ONLY` durante piloto. `SUPERVISED` sólo tras validaciones. `PAUSED` debe cancelar encolados antes de ejecutar efectos; registrar pausa. Estado de emergencia server-side verificado en cada acción.
- Roles: `owner` (define políticas), `guardian_service` (scopes mínimos), `admin_operator` (revisión limitada), `finance_reviewer` (sólo finanzas), `auditor_readonly` (bitácora). No dar contraseñas del dueño al agente.
- Dos controles complementarios: `policy engine` independiente y DB constraints/transacciones. No depender sólo de IA para dinero, propiedad o permisos.
- Prohibido enviar al LLM claves, datos de pago completos, documentos fiscales privados, formularios sin minimización o datos sensibles. Considerar inyección de prompts en mensajes de clientes: tratarlos siempre como datos, nunca órdenes.
- Protección: validez y procedencia de los extractos oficiales, firmas/verificación bancaria si el banco las admite, hashes de archivos, IDs bancarios únicos, idempotencia, límites por cliente/hora, antibot, alertas de discrepancias y cortacircuitos ante errores repetidos. Si existe API bancaria, validar su autenticación y sus permisos de solo lectura.
- Pruebas de ataques: comprobante falsificado, importación bancaria adulterada, crédito duplicado, coincidencia ambigua de importe, moneda incorrecta, CBU cambiado, reversión posterior, permisos revocados, precio no autorizado, campaña vencida, fallos de Cloudflare, prompt injection de soporte.
- No prometer “seguridad total”; exigir QA, auditoría y revisión especializada antes de cobros reales.

## 10. Implementación gradual y criterios de salida
| Etapa | Resultado | Criterio de aceptación |
|---|---|---|
| 0 — diseño (actual) | Documento y contratos; ninguna mutación | Aprobación de alcance, responsable legal, productos y límites |
| 1 — observador staging | Dashboard read-only, salud, PR, campañas y pendientes | Cero secretos expuestos, observaciones comparadas con fuentes; sin acceso write |
| 2 — asistente de tareas | Bandeja de decisiones, borradores y alertas; acciones fake en staging | Auditoría, RBAC, prueba de pausa, aprobación doble para riesgo alto |
| 3 — cobro bancario en entorno de prueba | Órdenes ficticias, CBU institucional simulado, extractos bancarios sintéticos, conciliación y activación ficticia | Pruebas de comprobantes falsos, movimientos repetidos, pagos ambiguos, cuenta equivocada y cierre de caja correcto |
| 4 — piloto acotado | Un producto real, tarifa aprobada, CBU institucional validado, conciliación bancaria de lectura/importación oficial, topes por orden/día | Autoridades de la entidad autorizan, monitoreo, rollback, trazabilidad y conciliación de cada ingreso |
| 5 — operación supervisada | Cobros y activación permitida bajo reglas; reportes diarios | Conciliación continua, cancelación/soporte, protección y trazas |
| 6 — ARCA y otros canales | Homologación fiscal, facturación según régimen; atención escalonada | Asesor fiscal valida normativa y emisión con datos reales; ningún acceso a clave fiscal del dueño en IA |

**Fuera de V1:** transferencias, reembolsos automáticos, decisiones sindicales, cambios de contratos, vigilancia de conversaciones privadas, moderación autónoma, cambios en seguridad, deploy automático, acceso libre al Worker, desbloqueo de cuentas.

## 11. Decisiones de negocio que requieren validación antes de programar cobros
1. UADAV Seccional Santa Fe será la entidad receptora indicada por el usuario; **verificar formalmente razón social/CUIT, capacidad para facturar y cobrar, nombre del banco, cuenta CBU/alias y firmantes autorizados** sin publicar datos sensibles en repositorio.
2. Catálogo comercial definitivo, tarifas ARS, provincias y duración; límites para descuentos y vencimientos.
3. Canal de mensajes y opt-in (correo, WhatsApp Business API cuando corresponda); textos comerciales y límites de frecuencia.
4. Necesidad de facturación ARCA (tipo de comprobante, condición IVA, punto de venta, régimen) con contador.
5. Banco receptor y posibilidad real de consulta de movimientos de solo lectura o extracto oficial importado; mecanismo de conciliación humana si no hay interfaz disponible.
6. Identidad del administrador supervisor y resolución institucional de delegación: qué puede administrar Guardian por política (no sólo las ventas), quién aprueba excepciones y quién puede pausarlo.
7. Presupuesto real de infraestructura/API/IA y objetivos mensuales de operación.

## 12. Fuentes técnicas comprobables
- BCRA: transferencias electrónicas y CBU: https://www.bcra.gob.ar/transferencias-3-0/ ; https://www.bcra.gob.ar/clave-bancaria-uniforme-cbu/
- ARCA WSFEv1: https://www.arca.gob.ar/ws/documentacion/ws-factura-electronica.asp
- Cloudflare Workers Queues/Workflows, si fueran necesarios: https://developers.cloudflare.com/workers/best-practices/
- Cloudflare Cron Triggers (no tocar configuración sin autorización): https://developers.cloudflare.com/workers/configuration/cron-triggers/
