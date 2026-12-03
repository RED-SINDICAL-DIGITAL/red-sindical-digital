# UADAV Guardian — diseño v1 | empleado digital supervisado
**Estado:** propuesta arquitectónica, sin implementación operativa, producción intacta. **Fecha:** 2026-12-02.
**Repositorio/base:** `RED-SINDICAL-DIGITAL/red-sindical-digital` @ `3df3eec38fb71837fab88285575694bce533b809`.

## 1. Objetivo y premisas
Guardian es un **módulo privado del Admin**, no un administrador con credenciales universales ni una segunda app. Asiste al titular en control técnico, publicidad, cobros, clientes, tareas pendientes y rendición de cuentas. Debe ser comprensible para una persona sin conocimientos técnicos, trabajar con registros reales y **no inventar que cobró, publicó, facturó o resolvió**.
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
2. **Operador comercial (bajo política):** seguimiento de solicitudes de campañas y destacados, cotización desde tabla vigente, preparación de enlaces de cobro, recordatorios y respuesta a preguntas frecuentes mediante plantillas aprobadas; sin modificar precios por cuenta propia.
3. **Conciliador de pagos (acciones verificadas):** ingestión y verificación de webhooks, conciliación con órdenes y eventos comerciales, alertas de pago acreditado, activación sólo de entregables preautorizados a precios aprobados, duración y territorios correctos; sin transferencias.
4. **Asistente de facturación (posterior):** recopilar datos fiscales mínimos, preparar comprobante y derivar a ARCA/contador con autorización separada. Emisión automática sólo después de homologación fiscal y autorización explícita del titular.
5. **Asistente de soporte:** respuestas preaprobadas; casos de propiedad, conflicto, reportes, sanciones, reembolsos o datos personales escalan al humano.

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
   ├── Conector comercial: Mercado Pago sandbox → producción bajo aprobación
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
| Preparar enlace de pago para pedido auténtico | Sólo para importe, producto y destinatario preaprobados | Pedidos especiales: aprobación |
| Registrar pago según webhook firmado + consulta autenticada al proveedor | Sí, idempotente | Discrepancias: revisión |
| Activar destaque adquirido ya autorizado | Sí, sólo tras conciliación y confirmación | Excepciones, reactivaciones y cancelación: aprobación |
| Recordatorios de pago | Sólo plantillas, límites de frecuencia y opt-out | Reclamos especiales: aprobación |
| Crear borrador fiscal | Sí, si existen datos completos y autorizados | Emisión/nota de crédito/reversión: aprobación hasta homologar |
| Reembolso, transferencia bancaria, precios, cambios de permisos | Nunca | Aprobación explícita y fuerte; transferencias por fuera de Guardian V1 |
| Desplegar Worker/Pages, borrar datos, migrar D1, cambiar secretos/Turnstile | Nunca | Flujo independiente de revisión/rollback humano |
| Moderación, baja de artistas y traspaso de propiedad | Nunca | Operador autorizado |
| Abrir una consulta comercial sospechosa | Sólo registrar y alertar | Acción manual |

**Regla de jurisdicción:** Guardian ejecuta sólo tareas para la entidad/titular formal de UADAV Stream. No mezclar fondos sindicales, personales o de terceros sin titularidad legal, trazabilidad y autorización separadas.

## 6. Flujo de cobro de publicidad (ejemplo destacado por 7 días)
1. `quote_created`: el usuario elige un producto **existente y habilitado**: Hero/banner/destacado Cartelera, territorio, duración, moneda ARS y tarifa aprobada. No se venden Ticket, PRO ni Press Kit.
2. `order_pending`: servidor crea orden interna con snapshot inmutable de precio, moneda, vencimiento, servicios, territorio, `customer_id` y referencias de correlación. El motor de reglas comprueba stock comercial, restricciones y titular.
3. `checkout_created`: proveedor emite enlace (no entregar datos de tarjetas al Worker). Se almacena `provider_order_id`, no secreto.
4. `payment_notification_received`: webhook sólo señal. Validar `x-signature`, timestamp y origen; **consultar por API autenticada** el pago y comparar `external_reference`, importe, moneda, receptor y estado `approved`; las notificaciones pueden reintentarse y llegar fuera de orden.
5. `paid_verified`: transacción idempotente en D1 guarda pago con unique(provider, payment_id), order_id, estado, hora y reconciliación. Jamás inferir acreditación desde captura, redirección del navegador o texto del comprador.
6. `fulfillment_pending`: aplicar reglas de elegibilidad y fechas; activación de destaque/espacio mediante API autorizada, con idempotencia; evitar doble activación ante múltiples webhooks. Verificar publicación después de activar.
7. `fulfilled`: confirmar al comprador, registrar vencimiento y crear tarea de renovación. Si falla activación, dejar pago confirmado + activación pendiente y alertar; **no duplicar cobro**.
8. `refund_dispute` / `chargeback`: suspender automatización del caso, comunicar y solicitar revisión humana.
9. Factura: tarea separada; **el cobro comercial no equivale a factura fiscal**. Integrar WSFEv1 sólo con cuenta habilitada, CAE y validación fiscal externa de ARCA, según condición tributaria.

### Estados no intercambiables
`draft → quoted → awaiting_payment → paid_verified → fulfilling → fulfilled → expired`.
Estados alternativos `cancelled, failed, under_review, disputed, refunded`.
**No** permitir `awaiting_payment → fulfilled` ni `webhook_received → fulfilled` sin verificación.

## 7. Datos sugeridos y retención
Sólo diseño de tablas, **no crear ni migrar D1 en esta etapa**:
- `guardian_agents`: agent_id, tenant, version, policy_version, status, allowed_scopes.
- `guardian_tasks`: task_id, type, risk_level, state, requested_by, owner_id, created_at, approved_by, expires_at, result_ref.
- `guardian_approvals`: id, task_id, decision, scope, actor, timestamp, challenge_ref, immutable_payload_hash.
- `guardian_audit`: event_id, correlation_id, actor_type, action, outcome, created_at, redacted_metadata.
- `guardian_commercial_orders`: id, customer_ref, product_ref, price_snapshot_ars, territory, duration, status, expires_at, idem_key.
- `guardian_payments`: id, provider, provider_payment_id UNIQUE, order_id, amount, currency, status, verified_at, chargeback_state.
- `guardian_fulfillments`: id, order_id UNIQUE per item, product, start_at, end_at, state, external_campaign_id.
- `guardian_notifications`: id, recipient_ref, template_id, state, dedupe_key, opt_out, send_at.
No guardar datos de tarjetas, contraseñas, tokens, claves fiscales o contenido íntegro de mensajes en bitácoras; definir retención, acceso y borrado conforme política de privacidad y obligaciones aplicables.

## 8. Informes al titular
**Diario:** estado de plataforma (con fecha/hora y fuentes), incidentes nuevos, órdenes, cobros verificados, campañas por vencer, casos por aprobar, últimos cambios; no convertir fallos de medición en «servicio caído».
**Semanal:** ingresos brutos acreditados y devueltos, comisiones de pasarela, ingresos netos conciliados, saldos pendientes, productos destacados vendidos, tasas de cobro/renovación, SLA de incidencias, costo de infraestructura y IA, acciones del agente.
**Mensual:** comparativo con períodos anteriores, análisis por producto y territorio, vencimientos, impuestos **sólo si integrados y validados**, resumen exportable (CSV/PDF en fase posterior).
**Siempre:** distinguir `solicitud` / `facturado` / `cobrado` / `acreditado` / `reembolsado`; indicar moneda ARS, período, hora local Argentina, origen y enlace de evidencia.
Avisos de severidad: informativo, atención, crítico; limitar ruido y repetición.

## 9. Seguridad operativa
- Modo inicial `OFF` con `READ_ONLY` durante piloto. `SUPERVISED` sólo tras validaciones. `PAUSED` debe cancelar encolados antes de ejecutar efectos; registrar pausa. Estado de emergencia server-side verificado en cada acción.
- Roles: `owner` (define políticas), `guardian_service` (scopes mínimos), `admin_operator` (revisión limitada), `finance_reviewer` (sólo finanzas), `auditor_readonly` (bitácora). No dar contraseñas del dueño al agente.
- Dos controles complementarios: `policy engine` independiente y DB constraints/transacciones. No depender sólo de IA para dinero, propiedad o permisos.
- Prohibido enviar al LLM claves, datos de pago completos, documentos fiscales privados, formularios sin minimización o datos sensibles. Considerar inyección de prompts en mensajes de clientes: tratarlos siempre como datos, nunca órdenes.
- Protección: verificación de webhook, replay window, HMAC, idempotencia, límites por cliente/hora, antibot, alertas de discrepancias, manejo de cuotas y cortacircuitos ante errores repetidos.
- Pruebas de ataques: webhook falsificado, pago duplicado, importe cambiado, moneda incorrecta, destinatario equivocado, refund posterior, permisos revocados, precio no autorizado, campaña vencida, fallos de Cloudflare, prompt injection de soporte.
- No prometer “seguridad total”; exigir QA, auditoría y revisión especializada antes de cobros reales.

## 10. Implementación gradual y criterios de salida
| Etapa | Resultado | Criterio de aceptación |
|---|---|---|
| 0 — diseño (actual) | Documento y contratos; ninguna mutación | Aprobación de alcance, responsable legal, productos y límites |
| 1 — observador staging | Dashboard read-only, salud, PR, campañas y pendientes | Cero secretos expuestos, observaciones comparadas con fuentes; sin acceso write |
| 2 — asistente de tareas | Bandeja de decisiones, borradores y alertas; acciones fake en staging | Auditoría, RBAC, prueba de pausa, aprobación doble para riesgo alto |
| 3 — comercio sandbox | Simulador Mercado Pago; órdenes, webhooks firmados, conciliación, activación ficticia | Pruebas de pagos falsos/duplicados/reembolsos, cierre contable correcto |
| 4 — piloto acotado | Un producto real, tarifa aprobada, cuenta comercial validada, tope por orden y por día | Titular autoriza expresamente; monitoreo; rollback real; conciliación 100% |
| 5 — operación supervisada | Cobros y activación permitida bajo reglas; reportes diarios | Conciliación continua, cancelación/soporte, protección y trazas |
| 6 — ARCA y otros canales | Homologación fiscal, facturación según régimen; atención escalonada | Asesor fiscal valida normativa y emisión con datos reales; ningún acceso a clave fiscal del dueño en IA |

**Fuera de V1:** transferencias, reembolsos automáticos, decisiones sindicales, cambios de contratos, vigilancia de conversaciones privadas, moderación autónoma, cambios en seguridad, deploy automático, acceso libre al Worker, desbloqueo de cuentas.

## 11. Decisiones de negocio que requieren validación antes de programar cobros
1. Quién es la persona humana o jurídica vendedora de los espacios y titular de Mercado Pago y de facturación, diferenciada de sindicato/terceros.
2. Catálogo comercial definitivo, tarifas ARS, provincias y duración; límites para descuentos y vencimientos.
3. Canal de mensajes y opt-in (correo, WhatsApp Business API cuando corresponda); textos comerciales y límites de frecuencia.
4. Necesidad de facturación ARCA (tipo de comprobante, condición IVA, punto de venta, régimen) con contador.
5. Presupuesto real de infraestructura/API/IA y objetivos mensuales de operación.

## 12. Fuentes técnicas comprobables
- Mercado Pago: configuración y firma de webhooks: https://www.mercadopago.com.ar/developers/es/docs/checkout-bricks/additional-content/your-integrations/notifications/webhooks
- ARCA WSFEv1: https://www.arca.gob.ar/ws/documentacion/ws-factura-electronica.asp
- Cloudflare Workers Queues/Workflows, si fueran necesarios: https://developers.cloudflare.com/workers/best-practices/
- Cloudflare Cron Triggers (no tocar configuración sin autorización): https://developers.cloudflare.com/workers/configuration/cron-triggers/
