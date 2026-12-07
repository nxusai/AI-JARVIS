-- Sistema de crédito y cobranza · marcar las peticiones atendidas en el Lote 2 (NXUS AI)
--
-- Se corre DESPUÉS de 16_peticiones_seguimiento.sql. Se puede volver a correr sin perder nada.
-- Las 23 peticiones que llegaron antes del 28 de noviembre se atendieron en el Lote 2 (27 nov).
-- Aquí quedan como «Lista» (o «No aplica») con la respuesta de lo que se hizo.
-- Las que llegaron del 28 de noviembre en adelante se quedan como «Nueva».

drop table if exists _resp;
create temp table _resp (patron text, estado text, respuesta text);
insert into _resp values
('%se nesesitas los siguientes documentos%', 'lista', 'La captura ya pide los documentos obligatorios (INE de frente y reverso, 3 fotos del domicilio, 3 del negocio, 2 del interior, video del negocio de 15 s y solicitud firmada; el cliente puede firmar en la pantalla), 4 referencias (las 2 primeras obligatorias) y el cuestionario de ingresos y gastos que calcula la capacidad real de pago diario. Sólo con todo completo aparece el botón «Enviar a mesa de control».'),
('%cobrado vs esperado en %redondeados%', 'lista', 'Normalidad y efectividad salen con 2 decimales (ej. 56.62 %) y la tarjeta ahora se llama «Efectividad».'),
('%Las metas vienen Al 90%', 'lista', 'La meta de normalidad quedó en 95 %.'),
('%app móvil de listo%', 'lista', 'Se tomó como base el análisis de Listo: «Cobrar mi ruta» tiene buscador, colores por estado, orden de visita, promesas de pago primero, «No pagó / promesa», ubicación y comprobante por WhatsApp. Si quieres algo más parecido a Listo, mándanos una captura de esa pantalla.'),
('%no es nesesario poder ver uno por uno%', 'lista', 'Los gastos administrativos se ven sólo en el total de cada día.'),
('%DEPOSITO A BANCO Y RETIRO A BANCO%', 'lista', 'Corregido: el depósito a banco le RESTA a la caja y le suma al banco; el retiro de banco le resta al banco y le suma a la caja. El sistema ya no deja capturarlos al revés.'),
('%estaba en ver como cobrador%', 'descartada', 'Lo resolviste tú: en «Ver como» el sistema sólo muestra, no guarda movimientos. Con tu cuenta normal sí se guardan.'),
('%INSTRUCIIONES DE COMO SE ESTRUCTURA EL PERSONAL%', 'lista', 'Estructura: Administración → Estructura (Región → Zona → Gerencia → Ruta). Cambiar de ruta a un asesor: Administración → Usuarios → Editar → marca su nueva ruta. Pasar un cliente a otra ruta: en la ficha del cliente, «Cambiar de ruta». También está en los videos de capacitación (capítulo 5 y capítulo 3).'),
('%El asesor ni gerente pueden hacer gastos%', 'lista', 'Sólo tesorería (y el dueño) registra gastos, y siempre salen de la caja de un gerente.'),
('%no se encuentra el cliente, el asesor debe de poder poner una gestión%', 'lista', 'En «Cobrar mi ruta» cada cliente tiene «No pagó / promesa» (no se encontró, no tuvo, promesa con fecha, hora y monto). El asesor ve primero sus promesas del día y el gerente y superiores tienen «Promesas de pago» por día en Cobranza y Reportes.'),
('%cobrar su ruta no tiene un buscador%', 'lista', 'Ya hay buscador arriba de la lista en «Cobrar mi ruta» (por nombre, calle o colonia).'),
('%cómo elimino un pago%', 'lista', 'Ficha del cliente → pagos del crédito → «Cancelar» (pide motivo; el saldo se ajusta y queda en la bitácora). Sólo quien tenga el permiso «Cancelar pagos».'),
('%ya no lo quiere como reverso%', 'lista', 'Ficha del cliente → «Revertir desembolso» (sólo si el crédito no tiene pagos; pide motivo). Si era renovación, el crédito anterior vuelve a deber lo que debía. Sólo con el permiso «Revertir desembolsos».'),
('%Targeta que dice cobrado vs esperado%', 'lista', 'La tarjeta ya se llama «Efectividad».'),
('%meta de normalidad al 90% cámbiala%', 'lista', 'La meta de normalidad quedó en 95 %.'),
('%estado de cuenta impreso%', 'lista', 'Ficha del cliente → «Estado de cuenta (PDF)» con todos sus créditos. Cuando un crédito está liquidado aparece «Carta de liquidación» con tu formato.'),
('%PERSONAL ACTIVO TAMBIEN DEVE DE HABER UN BUSCADOR%', 'lista', 'Administración → Personal ya tiene buscador (nombre, puesto, CURP o teléfono).'),
('%desde muchos lados como reggistrar pago%', 'lista', 'Los pagos sólo se registran desde «Cobrar mi ruta» (botón «Cobrar» de cada cliente).'),
('%apartado en el asesor que dice renovar%', 'lista', '«Renovar» ahora captura la solicitud y la manda a mesa de control; sólo mesa de control autoriza o rechaza créditos (también las renovaciones de más del 20 %).'),
('%reporte de cobranza por alguna fecha seleccionada%', 'lista', 'Reportes → «Reporte del día por asesor»: cobranza y colocación de cualquier fecha, por asesor, gerencia o zona, y se descarga en Excel.'),
('%movimientos de todo lo que hizo hoy un asesor%', 'lista', 'En el «Reporte del día», al tocar un asesor ves todo lo que hizo ese día: cobros, nuevos, renovaciones y gestiones.'),
('%En comiciones falta calcular la cobranza semanal%', 'lista', 'Comisiones ya incluye la comisión por cobranza (porcentaje de lo cobrado en las fechas elegidas) y se pueden poner distintas por gerencia.'),
('%junto con el video también debe de dejar subir el contrato%', 'lista', 'Al desembolsar (nuevos y renovaciones) son obligatorios el video y el contrato firmado.');

update public.peticiones p
   set estado = r.estado, respuesta = r.respuesta, entrega = 'Lote 2 – 27 nov'
  from _resp r
 where p.creado < '2026-11-28 00:00:00+00' and p.texto ilike r.patron and p.respuesta is null;

drop table if exists _resp;

-- Verificación: debe dar antes_28_listas 22 · antes_28_no_aplica 1 · sin_respuesta_antes_28 0 · nuevas_desde_28 24
select (select count(*) from public.peticiones where creado < '2026-11-28 00:00:00+00' and estado = 'lista') as antes_28_listas,
       (select count(*) from public.peticiones where creado < '2026-11-28 00:00:00+00' and estado = 'descartada') as antes_28_no_aplica,
       (select count(*) from public.peticiones where creado < '2026-11-28 00:00:00+00' and respuesta is null) as sin_respuesta_antes_28,
       (select count(*) from public.peticiones where creado >= '2026-11-28 00:00:00+00' and estado = 'nueva') as nuevas_desde_28;
