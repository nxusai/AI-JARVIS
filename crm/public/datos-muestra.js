// La muestra: los mismos datos y las mismas reglas que la base de datos real
// (supabase/esquema.sql), pero en la memoria del navegador, con ejemplos.
// Nada sale a internet y al recargar la página vuelve a empezar.

const EMPRESAS = [
  { id: 'abuelito-cheese', nombre: 'Abuelito Cheese', grupo: 'Abuelito INC', orden: 1, activa: true, marca: 'abuelito' },
  { id: 'abuelito-meat', nombre: 'Abuelito Meat', grupo: 'Abuelito INC', orden: 2, activa: true, marca: 'abuelito' },
  { id: 'abuelito-corn', nombre: 'Abuelito Corn', grupo: 'Abuelito INC', orden: 3, activa: true, marca: 'abuelito' },
  { id: 'mi-semago', nombre: 'Mi Semago', grupo: null, orden: 4, activa: true, marca: 'mi-semago' },
  { id: 'vayro', nombre: 'VAYRO', grupo: null, orden: 5, activa: false, marca: 'vayro' },
]

import { CLAVE_MINIMA, normalizarUsuario, usuarioValido } from './acceso.js'

/** El primer día del mes (local) en 'AAAA-MM-01', moviéndose n meses. */
export function mesISO(n = 0, base = new Date()) {
  const d = new Date(base.getFullYear(), base.getMonth() + n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}
const FIJOS = [
  ['Stupid content', 1, '#2f9e44'],
  ['Chef Saúl', 2, '#f08c00'],
  ['Imágenes IA', 8, '#1c7ed6'],
  ['Imágenes reales', 8, '#7048e8'],
  ['Video IA', 1, '#e03131'],
  ['ADS', 3, '#e8b100'],
]
const COLORES_FIJOS = ['#2f9e44', '#f08c00', '#1c7ed6', '#7048e8', '#e03131', '#e8b100', '#0c8599', '#d6336c']
const COLORES_EXTRAS = ['#d6336c', '#0c8599', '#8d5a3b', '#5c940d', '#364fc7', '#ae3ec9', '#c2255c', '#087f5b']

const PERSONAS = [
  { id: 'u-senen', nombre: 'Senen', correo: 'senen@ejemplo.com', rol: 'cliente', explica: 'Cliente (dueño): pide sus tareas, corrige, aprueba · tiene a Ultron' },
  { id: 'u-gerardo', nombre: 'Gerardo', correo: 'gerardo@ejemplo.com', rol: 'cliente', explica: 'Cliente (gerente): sus propias tareas, no ve las de Senen · tiene a Ultron' },
  { id: 'u-marisol', nombre: 'Marisol', correo: 'marisol@ejemplo.com', rol: 'cliente', explica: 'Cabeza (puesto por definir): habla con Ultron' },
  { id: 'u-miguel', nombre: 'Miguel', correo: 'miguel@ejemplo.com', rol: 'cliente', explica: 'Cabeza (puesto por definir): habla con Ultron' },
  { id: 'u-equipo1', nombre: 'Diseñador 1', correo: 'equipo1@ejemplo.com', rol: 'equipo', explica: 'Tu equipo: ve todo, mueve estatus, sube PDFs' },
  { id: 'u-admin', nombre: 'Eduardo', correo: 'admin@ejemplo.com', rol: 'admin', explica: 'Tú (admin): todo, más usuarios y bitácora' },
  { id: 'u-lupita', nombre: 'Lupita', correo: '', rol: 'vendedora', explica: 'Vendedora (entra desde Abuelito GO): solo ve Contenido para vender' },
  { id: 'u-alfred', nombre: 'Alfred', correo: '', rol: 'etiquetero', explica: 'Encargado de etiquetas (entra desde el Inventario Mi Semago): solo ve las etiquetas' },
]
// Etiquetas de ejemplo (inventadas): las de verdad las sube el cerebro.
const ETIQUETAS_EJEMPLO = [
  { id: 'mi-semago', nombre: 'Mi Semago', tipo: 'gs1', store: 'ms-etiquetas', diseno: {}, logos: {}, logo_inicial: 'texto', texto_inicial: { b1: 'MI SEMAGO · EJEMPLO', b2: 'PATERSON, NJ' }, sin_logo: false, productos: [
    { code: 'EJ100', brand: '', name1: 'QUESO FRESCO', name2: '', english: 'Fresh Cheese', pack: '6 X 12 OZ', upc: '000000001007', days: 45 },
    { code: 'EJ101', brand: '', name1: 'QUESILLO', name2: 'TIPO OAXACA', english: 'Oaxaca Style Cheese', pack: '12 / 12 OZ', upc: '000000001014', days: 60 },
    { code: 'EJ102', brand: 'EJEMPLO', name1: 'CREMA', name2: '', english: 'Cream', pack: '12 / 15 OZ', upc: '000000001021', days: 40 },
  ] },
  { id: 'abuelito', nombre: 'Abuelito', tipo: 'traza', store: 'et-abuelito', diseno: {}, logos: {}, logo_inicial: 'none', texto_inicial: {}, sin_logo: true, productos: [
    { code: 'EJ01', name1: 'QUESILLO ABUELITO', pack: '5 LIBRAS', lineas: ['EJEMPLO DISTRIBUTION', '100 MAIN ST', 'PATERSON, NJ'], empaque: 'REGULAR', days: 44 },
    { code: 'EJ02', name1: 'QUESO FRESCO', pack: '10 LIBRAS', lineas: ['EJEMPLO DISTRIBUTION', '100 MAIN ST', 'PATERSON, NJ'], empaque: 'VACIO', days: 30 },
  ] },
  { id: 'laboratorio', nombre: 'Laboratorio', tipo: 'traza', store: 'et-laboratorio', diseno: {}, logos: {}, logo_inicial: 'none', texto_inicial: {}, sin_logo: true, productos: [
    { code: 'LABEJ1', name1: 'MUESTRA DE PRUEBA', pack: '1 LIBRA', lineas: ['LABORATORIO'], empaque: '', days: 10 },
  ] },
]

// Las otras vendedoras de ejemplo (para el ranking).
const VENDEDORAS = [
  ['u-lupita', 'Lupita'],
  ['u-karla', 'Karla'],
  ['u-marta', 'Marta'],
  ['u-rosa', 'Rosa'],
]
// Accesos de ejemplo (Usuarios → Accesos).
const ACCESOS = {
  'u-senen': ['abuelito_go', 'inv_abuelito', 'inv_semago', 'etiquetas', 'mapa', 'webs', 'contenido', 'vendedoras', 'mesas', 'fiesta_editar', 'fiesta_agregar', 'etiquetas_editar', 'upc_admin'],
  'u-marisol': ['mesas', 'fiesta_editar', 'etiquetas'],
  'u-gerardo': ['abuelito_go', 'mapa', 'webs'],
  'u-equipo1': ['contenido', 'mapa'],
}

let n = 0
const uid = () => `m-${(++n).toString(36)}-${Math.random().toString(36).slice(2, 8)}`
const ahora = () => new Date().toISOString()
const copia = (x) => structuredClone(x)
const sinTilde = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const espera = (ms = 120) => new Promise((r) => setTimeout(r, ms))

/** Un PDF de una página con unas líneas de texto, para que "Ver" abra algo. */
function pdf(lineas) {
  const limpio = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[()\\]/g, '')
  const texto = lineas.map((l, i) => `BT /F1 ${i === 0 ? 22 : 13} Tf 60 ${740 - i * 30} Td (${limpio(l)}) Tj ET`).join('\n')
  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${texto.length} >>\nstream\n${texto}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let out = '%PDF-1.4\n'
  const pos = []
  objetos.forEach((o, i) => {
    pos.push(out.length)
    out += `${i + 1} 0 obj\n${o}\nendobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${pos.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}`
  out += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return new Blob([out], { type: 'application/pdf' })
}

function logo(nombre, colorFondo) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect width="400" height="200" rx="24" fill="${colorFondo}"/><text x="200" y="118" font-family="Arial" font-size="40" font-weight="700" fill="#fff" text-anchor="middle">${nombre}</text></svg>`
  return new Blob([svg], { type: 'image/svg+xml' })
}

export function crearMuestra() {
  const haceWeb = (dias) => new Date(Date.now() - dias * 864e5).toISOString()
  const web = [
    { id: 'w3', folio: 3, creada: haceWeb(0.2), nombre: 'Carlos Méndez', empresa: 'Supermercados La Placita', correo: 'compras@laplacita.example', telefono: '(201) 555-0142', tipo: 'Cadena de supermercados', intereses: ['Fresco', 'Oaxaca'], mensaje: 'Tenemos 6 tiendas en NJ y queremos sacar queso fresco y Oaxaca con nuestra marca.', propuesta: 'Propuesta del Estudio de Marca\n- Marca: La Placita\n- Queso: Queso Fresco con Hoja de Plátano 4" · 12 oz\n- Volumen: 300 cajas/semana de 6 (1,800 piezas, 1,350 lb, 1.7 tarimas)\n- Destino: New Jersey (~1 día en camino)', idioma: 'es', origen: 'misemago.com', estatus: 'nuevo', notas: '', actualizada: haceWeb(0.2) },
    { id: 'w2', folio: 2, creada: haceWeb(2), nombre: 'Rosa Alvarado', empresa: 'Alvarado Foods', correo: 'rosa@alvaradofoods.example', telefono: '(713) 555-0199', tipo: 'Distribuidor', intereses: ['Panela', 'Canastón'], mensaje: 'We distribute in Houston and need panela and canastón for food service.', propuesta: '', idioma: 'en', origen: 'misemago.com', estatus: 'contactado', notas: 'Le llamé el martes. Manda muestras a Houston.', actualizada: haceWeb(1) },
    { id: 'w1', folio: 1, creada: haceWeb(6), nombre: 'Luis Ortega', empresa: 'Sabor Catracho', correo: 'luis@saborcatracho.example', telefono: '', tipo: 'Marca propia nueva', intereses: ['Fresco'], mensaje: 'Quiero lanzar mi marca de queso hondureño.', propuesta: '', idioma: 'es', origen: 'misemago.com', estatus: 'cotizado', notas: 'Cotización enviada el lunes.', actualizada: haceWeb(3) },
  ]
  const haceC = (h) => new Date(Date.now() - h * 3600e3).toISOString()
  const cand = (o) => ({ id: uid(), vacante: 'mecanico-industrial', idioma: 'es', correo: '', areas: [], detalle: '', lunes_a_sabado: true, inicio: '', contacto_pref: 'llamada', contacto_idioma: 'es', permiso_contacto: true, fuente: 'Anuncio empleo · Mecánico ES', cv_ruta: 'mecanico-industrial/x/resume.pdf', cv_nombre: 'resume.pdf', estatus: 'nuevo', notas: '', actualizado: ahora(), ...o })
  const candidatos = [
    cand({ nombre: 'Carlos Ejemplo', telefono: '9735550101', correo: 'carlos@correo.example', ciudad: 'Paterson, NJ', experiencia: '6-10', areas: ['mecanica', 'neumatica', 'soldadura', 'alimentos'], detalle: '8 años en mantenimiento de líneas de empaque y pasteurizadores.', inicio: 'En dos semanas', creado: haceC(3) }),
    cand({ nombre: 'Maria Sample', telefono: '2015550144', correo: 'maria@mail.example', ciudad: 'Clifton, NJ', idioma: 'en', contacto_idioma: 'en', contacto_pref: 'correo', experiencia: '3-5', areas: ['electrica', 'plc', 'mecanica'], detalle: 'Maintenance tech at a bottling plant. Allen-Bradley PLCs.', inicio: 'Immediately', fuente: 'Anuncio empleo · Mecánico EN', estatus: 'contactado', notas: 'Le llamé el lunes. Puede venir el jueves.', creado: haceC(30) }),
    cand({ nombre: 'José Prueba', telefono: '8625550170', ciudad: 'Passaic, NJ', experiencia: '1-2', areas: ['mecanica'], lunes_a_sabado: false, contacto_pref: 'whatsapp', estatus: 'revisado', creado: haceC(52) }),
    cand({ nombre: 'Ana Muestra', telefono: '9735550188', ciudad: 'Newark, NJ', experiencia: 'mas-10', areas: ['mecanica', 'hidraulica', 'refrigeracion', 'electrica'], detalle: 'Supervisora de mantenimiento, 12 años.', estatus: 'entrevista', notas: 'Entrevista el viernes 10 am.', creado: haceC(75) }),
  ]
  const db = { candidatos, web, empresas: copia(EMPRESAS), perfiles: [], piezas: [], piezas_archivos: [], usos: [], pedidos: [], puntos: [], entradas: [], enlaces: { abuelito_go: 'https://abuelito-go.netlify.app', inv_semago: 'https://inventario-mi-semago.netlify.app', etiquetas: '', web_semago: 'https://misemago.com', web_abuelito: 'https://abuelitocheese.com' }, tareas: [], correcciones: [], notas: [], carpetas: [], archivos: [], bitacora: [], contenidos: [], plan: [], leads: [], leads_notas: [], fiesta: [
    { id: 'f1', nombre: 'María López', telefono: '9735550123', empresa: 'MI SEMAGO', creada: ahora(), actualizada: ahora() },
    { id: 'f2', nombre: 'José Hernández', telefono: '2015550188', empresa: 'ABUELITO MEAT', creada: ahora(), actualizada: ahora() },
    { id: 'f3', nombre: 'Ana Martínez', telefono: '9735550144', empresa: 'ABUELITO CHEESE', creada: ahora(), actualizada: ahora() },
    { id: 'f4', nombre: 'Luis Ramírez', telefono: '8625550199', empresa: 'ABUELITO CORN', creada: ahora(), actualizada: ahora() },
  ] }
  {
    // Más invitados de ejemplo para la fiesta (para probar el acomodo de mesas).
    const nom = ['Ana', 'Luis', 'María', 'José', 'Carmen', 'Pedro', 'Rosa', 'Juan', 'Elena', 'Carlos', 'Sofía', 'Miguel', 'Lucía', 'Jorge', 'Paola', 'Raúl']
    const ape = ['García', 'López', 'Pérez', 'Torres', 'Ramírez', 'Cruz', 'Flores', 'Reyes', 'Morales', 'Ortiz']
    let k = 0
    for (const [nombre, empresa] of [['Senen Torres', 'MI SEMAGO'], ['Marisol Torres', 'ABUELITO CHEESE'], ['Gonzalo Torres', 'ABUELITO CHEESE'], ['Miguel Torres', 'ABUELITO CORN'], ['Gaby Torres', 'ABUELITO CORN']]) db.fiesta.push({ id: `dueno-${nombre.split(' ')[0].toLowerCase()}`, nombre, telefono: null, empresa, origen: 'crm', creada: ahora(), actualizada: ahora() })
    for (let i = 1; i <= 18; i++) db.fiesta.push({ id: `banda-${i}`, nombre: `Banda ${i}`, telefono: null, empresa: 'BANDA', origen: 'crm', creada: ahora(), actualizada: ahora() })
    db.mesasF = { mesas: 17, sillas: 8, nombres: { 1: 'Dueños' }, fijos: Object.fromEntries(['senen', 'marisol', 'gonzalo', 'miguel', 'gaby'].map((n) => [`dueno-${n}`, 1])) }
    for (const [empresa, n] of [['MI SEMAGO', 26], ['ABUELITO CHEESE', 33], ['ABUELITO MEAT', 18], ['ABUELITO CORN', 15]]) {
      for (let i = 0; i < n; i++, k++) db.fiesta.push({ id: `fx${k}`, nombre: `${nom[k % nom.length]} ${ape[(k * 7) % ape.length]}`, telefono: null, empresa, origen: 'crm', creada: new Date(Date.now() - (500 - k) * 6e4).toISOString(), actualizada: ahora() })
    }
  }
  {
    // Leads de ejemplo, en varias etapas (los trae ManyChat; los llama Ana Sofi).
    const en = (dias, hora = 10) => {
      const x = new Date()
      x.setDate(x.getDate() + dias)
      x.setUTCHours(hora + 5, 0, 0, 0) // la hora, aprox. en hora del Este
      return x.toISOString()
    }
    const base = { origen: 'manychat', idioma: 'es', zona: 'America/Chicago', permiso_llamada: true, permiso_texto: 'Sí, pueden llamarme', calificacion: '', tipo_negocio: '', quesos: '', libras: '', frecuencia: '', marca_propia: '', precios: '', resumen: '', transcripcion: '', correo: '', intentos: 0, ultima_llamada: null, llamada_programada: null, llamada_estado: '', llamada_id: '', meet_inicio: null, meet_link: '', meet_evento: '' }
    const l = (o) => db.leads.push({ id: uid(), manychat_id: uid(), creado: en(o.hace ?? 0, 9), actualizado: ahora(), ...base, ...o })
    l({ nombre: 'Rosa Martínez', negocio: 'Tienda La Esperanza', ciudad: 'Houston, TX', telefono: '+1 713 555 0100', hora_pedida: 'hoy en la tarde', etapa: 'nuevo', hace: 0 })
    l({ nombre: 'Luis Herrera', negocio: 'Carnicería El Toro', ciudad: 'Dallas, TX', telefono: '+1 214 555 0144', hora_pedida: 'mañana a las 10', etapa: 'programada', llamada_programada: en(1, 10), hace: 0 })
    l({ nombre: 'Ana Cruz', negocio: 'Pupusería Doña Ana', ciudad: 'Los Angeles, CA', telefono: '+1 323 555 0177', zona: 'America/Los_Angeles', hora_pedida: 'a las 2', etapa: 'no_contesto', intentos: 1, ultima_llamada: en(-1, 14), llamada_programada: en(0, 17), llamada_estado: 'termino', hace: -1 })
    l({ nombre: 'Jorge Peña', negocio: 'Mercado Latino JP', ciudad: 'Charlotte, NC', zona: 'America/New_York', telefono: '+1 704 555 0123', correo: 'jorge@mercadolatinojp.com', etapa: 'hablo', intentos: 1, ultima_llamada: en(-1, 11), llamada_estado: 'termino', calificacion: 'medio', tipo_negocio: 'Supermercado latino', quesos: 'Queso fresco, quesillo', libras: '200 lb', frecuencia: 'Cada 2 semanas', marca_propia: 'Todavía no; lo está pensando', precios: 'Queso fresco $3.90/lb, quesillo $4.60/lb (más de 150 lb)', resumen: 'Le interesan queso fresco y quesillo para su mercado. Compra hoy a otro proveedor. Quiere comparar precios y lo va a hablar con su socio; pidió que le marquen la próxima semana.', hace: -2 })
    l({ nombre: 'María López', negocio: 'Distribuidora El Sol', ciudad: 'Atlanta, GA', zona: 'America/New_York', telefono: '+1 404 555 0199', correo: 'maria@distribuidoraelsol.com', etapa: 'meet', intentos: 1, ultima_llamada: en(-1, 12), llamada_estado: 'termino', calificacion: 'caliente', tipo_negocio: 'Distribuidora a tiendas latinas', quesos: 'Queso fresco, cuajada, crema', libras: '800 lb', frecuencia: 'Semanal', marca_propia: 'Sí, con la marca El Sol', precios: 'Queso fresco $3.70/lb, cuajada $3.95/lb, crema $2.80/lb (más de 500 lb)', resumen: 'Distribuidora con 40 tiendas. Quiere quesos con su propia marca. Le parecieron bien los precios y pidió hablar con Eduardo para ver etiquetas, tiempos de entrega y crédito.', meet_inicio: en(1, 11), meet_link: 'https://meet.google.com/abc-defg-hij', meet_evento: 'ejemplo', hace: -3 })
    l({ nombre: 'Pedro Gil', negocio: 'Taquería Gil', ciudad: 'Phoenix, AZ', zona: 'America/Phoenix', telefono: '+1 602 555 0111', etapa: 'no_califica', intentos: 1, ultima_llamada: en(-4, 13), llamada_estado: 'termino', calificacion: 'frio', tipo_negocio: 'Taquería', libras: '20 lb', resumen: 'Compra muy poco (20 lb al mes) y en tienda. No le conviene el mínimo de pedido.', hace: -5 })
    // De qué anuncio llegó cada uno (lo marca ManyChat); el último queda como orgánico.
    const FUENTES = ['Anuncio OESTE R2 · Video A', 'Anuncio OESTE R2 · Imagen B', 'Anuncio OESTE R2 · Video C', 'Anuncio · Tu marca', 'Anuncio · Capacidad', 'Anuncio OESTE R2 · Video A', 'Orgánico · INFO']
    db.leads.forEach((x, i) => (x.fuente = FUENTES[i % FUENTES.length]))
    db.leads_notas.push({ id: uid(), lead_id: db.leads[4].id, texto: 'La conozco: le vende a varias tiendas de mi zona. Buen cliente.', autor: 'u-senen', autor_nombre: 'Senen', creada: en(-1, 16) })
  }
  // Lo que se espera cada mes, por marca (igual que en esquema.sql).
  for (const marca of ['abuelito', 'mi-semago'])
    FIJOS.forEach(([nombre, cantidad, color], i) => {
      const id = uid()
      db.plan.push({ id, clave: id, marca, fijo: true, nombre, detalle: '', cantidad, color, orden: i + 1, desde: mesISO(-1), hasta: null, pedido_por: null, creado: ahora() })
    })
  const clave = (marca, nombre) => db.plan.find((p) => p.marca === marca && p.nombre === nombre)?.clave ?? null
  {
    // Una parrilla de ejemplo para este mes.
    const d = (n) => {
      const x = new Date()
      x.setDate(x.getDate() + n)
      return x.toISOString().slice(0, 10)
    }
    const marcaDe = (e) => (e.startsWith('abuelito') ? 'abuelito' : e)
    const c = (dia, empresa_id, canal, titulo, texto, hora, estado = 'listo', tipo = null) => {
      // El punto solo si el día cae en un mes con ese plan (siempre, en la muestra).
      db.contenidos.push({ id: uid(), empresa_id, fecha: d(dia), hora, canal, titulo, texto, enlace: '', estado, enviado: estado === 'enviado' ? ahora() : null, creado_por: 'u-equipo1', creada: ahora(), actualizada: ahora(), plan_clave: tipo ? clave(marcaDe(empresa_id), tipo) : null })
    }
    c(-3, 'mi-semago', 'whatsapp', 'Lista de precios de la semana', 'Buen día. Les comparto los quesos disponibles esta semana. Pedidos antes del jueves para entrega el viernes.', '09:00', 'enviado', 'Imágenes reales')
    c(-1, 'abuelito-cheese', 'estado', 'Receta: pupusas con quesillo', 'Hoy en casa: pupusas con quesillo Abuelito. ¿Ya lo probaste? Pídelo con tu vendedora.', '11:00', 'enviado', 'Chef Saúl')
    c(0, 'abuelito-meat', 'instagram', 'Chorizo salvadoreño estilo casero', 'Nuevo empaque, mismo sabor de siempre. Disponible con tu distribuidor.', '10:00', 'listo', 'Imágenes IA')
    c(1, 'mi-semago', 'whatsapp', 'Promo cliente nuevo', 'Si tu tienda es nueva con nosotros, el primer pedido lleva 10% de descuento en quesos frescos.', '09:30', 'listo', 'ADS')
    c(3, 'abuelito-corn', 'estado', 'Tortillas recién hechas', 'Tortillas de maíz Abuelito, recién salidas. Pregunta por el paquete de 30.', '12:00', 'borrador', 'Stupid content')
    c(6, 'abuelito-cheese', 'facebook', 'Queso fresco para el fin de semana', '¿Carne asada este fin? No olvides el queso fresco Abuelito.', '17:00', 'borrador')
  }
  const blobs = new Map()
  let yo = null
  let folio = 0

  const CABEZAS = ['u-senen', 'u-gerardo', 'u-marisol', 'u-miguel']
  for (const p of PERSONAS.filter((x) => !['vendedora', 'etiquetero'].includes(x.rol))) db.perfiles.push({ id: p.id, nombre: p.nombre, usuario: p.id === 'u-admin' ? null : normalizarUsuario(p.nombre), correo: p.correo, rol: p.rol, activo: true, empresas: null, ve_tareas: true, ve_biblioteca: true, ve_catalogos: true, ve_parrilla: true, pide_extras: ['u-senen', 'u-gerardo'].includes(p.id), ve_leads: p.id === 'u-senen', ultron: CABEZAS.includes(p.id), accesos: ACCESOS[p.id] ?? [], ag_usuario: { 'u-senen': 'senen', 'u-gerardo': 'gerardo' }[p.id] ?? null, inv_correo: p.id === 'u-senen' ? 'senen@misemago.com' : null })
  db.perfiles.push({ id: 'u-alfred', nombre: 'Alfred', usuario: 'etq.alfred', correo: '', rol: 'etiquetero', activo: true, empresas: ['mi-semago'], ve_tareas: false, ve_biblioteca: false, ve_catalogos: false, ve_parrilla: false, pide_extras: false, ve_leads: false, ultron: false, accesos: ['etiquetas', 'etiquetas_editar'], inv_id: uid() })
  for (const [id, nombre] of VENDEDORAS) db.perfiles.push({ id, nombre, usuario: `vend.${normalizarUsuario(nombre)}`, correo: '', rol: 'vendedora', activo: true, empresas: ['abuelito-cheese', 'abuelito-meat', 'abuelito-corn'], ve_tareas: false, ve_biblioteca: false, ve_catalogos: false, ve_parrilla: false, pide_extras: false, ve_leads: false, ultron: false, accesos: [], ag_id: uid() })
  db.perfiles.find((p) => p.id === 'u-admin').dueno = true
  // Un extra que pidió Senen para este mes.
  {
    const id = uid()
    db.plan.push({ id, clave: id, marca: 'mi-semago', fijo: false, nombre: 'Promo Día de Muertos', detalle: 'Pan de muerto con queso fresco', cantidad: 1, color: COLORES_EXTRAS[0], orden: 0, desde: mesISO(0), hasta: mesISO(1), pedido_por: 'u-senen', pedido_nombre: 'Senen', creado: ahora() })
  }
  // Miguel todavía tiene la contraseña que le puso el admin: al entrar se le ofrece cambiarla.
  db.perfiles.find((p) => p.id === 'u-miguel').clave_temporal = true
  db.perfiles.push({ id: 'u-equipo2', nombre: 'Diseñador 2', usuario: 'disenador2', correo: 'equipo2@ejemplo.com', rol: 'equipo', activo: true, empresas: null, ve_tareas: true, ve_biblioteca: true, ve_catalogos: true, ve_parrilla: true, pide_extras: false })

  // -- reglas (las mismas que la base de datos) --------------------------------
  const perfil = () => db.perfiles.find((p) => p.id === yo && p.activo)
  const rol = () => perfil()?.rol
  const equipo = () => ['admin', 'equipo'].includes(rol())
  const admin = () => rol() === 'admin'
  // El admin ve todo; el equipo y los clientes según sus empresas y secciones.
  const veo = (seccion, empresa) => {
    const p = perfil()
    if (!p || p.rol === 'vendedora') return false
    if (admin()) return true
    return (!p.empresas || p.empresas.includes(empresa)) && p[`ve_${seccion}`] !== false
  }
  const vendedora = () => rol() === 'vendedora'
  const tengo = (a) => Boolean(perfil()) && !vendedora() && (admin() || (perfil().accesos ?? []).includes(a))
  const hoyEste = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' })
  const veoPieza = (x) => {
    const p = perfil()
    if (!p) return false
    if (!vendedora()) return admin() || (p.accesos ?? []).includes('contenido') || (p.accesos ?? []).includes('vendedoras')
    return x.activa && ['vendedoras', 'ambas'].includes(x.para) && (!x.vence || x.vence >= hoyEste()) && (!p.empresas || p.empresas.includes(x.empresa_id))
  }
  const suboContenido = () => admin() || (equipo() && tengo('contenido'))
  const veoTarea = (t) => veo('tareas', t.empresa_id) && (equipo() || t.cliente_id === yo)
  const marcaDe = (empresa) => db.empresas.find((e) => e.id === empresa)?.marca
  const veoMarca = (marca) => db.empresas.some((e) => e.marca === marca && e.activa && veo('parrilla', e.id))
  const dueno = () => Boolean(perfil()?.dueno)
  const enMes = (p, mes) => p.desde <= mes && (!p.hasta || p.hasta > mes)
  const veoArchivo = (a) =>
    a.tipo === 'biblioteca'
      ? veo('biblioteca', a.empresa_id)
      : a.tipo === 'catalogo'
        ? veo('catalogos', a.empresa_id)
        : a.tipo === 'contenido'
          ? veo('parrilla', a.empresa_id)
          : veoTarea(db.tareas.find((t) => t.id === a.tarea_id) ?? {})
  const no = (m) => {
    throw new Error(m)
  }
  const anota = (accion, tabla, fila, detalle = {}) => db.bitacora.unshift({ id: db.bitacora.length + 1, cuando: ahora(), quien: yo, accion, tabla, fila, detalle })
  // Usuarios (como usuarios.mjs): el usuario libre, el correo opcional, nunca el dueño ni uno mismo.
  const libre = (u, menos = null) => {
    const usuario = normalizarUsuario(u)
    if (!usuarioValido(usuario)) no('El usuario necesita al menos 2 letras o números (sin espacios ni acentos)')
    if (db.perfiles.some((p) => p.usuario === usuario && p.id !== menos)) no(`Ya hay alguien con el usuario "${usuario}". Elige otro.`)
    return usuario
  }
  const correoOpcional = (c) => {
    const correo = String(c || '').trim().toLowerCase()
    if (correo && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) no('Ese correo no se ve bien')
    return correo
  }
  const alguien = (id) => {
    if (!admin()) no('Solo el admin cambia usuarios')
    if (id === yo) no('Lo tuyo cámbialo en "🔑 Contraseña"')
    const p = db.perfiles.find((x) => x.id === id)
    if (!p || p.eliminado) no('Ese usuario ya no existe')
    if (p.dueno) no('El acceso del administrador principal solo lo cambia él')
    return p
  }

  function guardarBlob(blob) {
    const ruta = `m/${uid()}`
    blobs.set(ruta, blob)
    return ruta
  }

  function nuevoArchivo(campos, blob, cuando) {
    const a = {
      id: uid(),
      tipo: campos.tipo,
      empresa_id: campos.empresa_id,
      tarea_id: campos.tarea_id ?? null,
      correccion_id: campos.correccion_id ?? null,
      nota_id: campos.nota_id ?? null,
      contenido_id: campos.contenido_id ?? null,
      carpeta_id: campos.carpeta_id ?? null,
      nombre: campos.nombre,
      ruta: campos.ruta ?? guardarBlob(blob),
      tamano: campos.tamano ?? blob?.size ?? 0,
      tipo_mime: campos.tipo_mime ?? blob?.type ?? '',
      subido: cuando ?? ahora(),
      subido_por: yo,
      anterior_id: campos.anterior_id ?? null,
      vigente: true,
      notas: campos.notas ?? '',
    }
    if (a.anterior_id) {
      const prev = db.archivos.find((x) => x.id === a.anterior_id)
      a.empresa_id = prev.empresa_id
      a.carpeta_id = prev.carpeta_id
      prev.vigente = false
    }
    if (a.tipo === 'entrega' || a.tipo === 'referencia') {
      const t = db.tareas.find((x) => x.id === a.tarea_id)
      a.empresa_id = t.empresa_id
    }
    db.archivos.push(a)
    if (a.tipo === 'entrega') {
      const t = db.tareas.find((x) => x.id === a.tarea_id)
      if (a.correccion_id) {
        const c = db.correcciones.find((x) => x.id === a.correccion_id)
        c.estatus = 'entregada'
        c.entregada = a.subido
      }
      t.entregada = a.subido
      if (t.estatus !== 'aprobada') t.estatus = db.correcciones.some((c) => c.tarea_id === t.id && c.estatus !== 'entregada') ? 'en-correccion' : 'entregada'
    }
    anota('creó', 'archivos', a.id, { nombre: a.nombre, tipo: a.tipo })
    return a
  }

  // -- ejemplos ----------------------------------------------------------------
  const hace = (dias, hora = 10) => {
    const d = new Date()
    d.setDate(d.getDate() - dias)
    d.setHours(hora, 15, 0, 0)
    return d.toISOString()
  }
  const dia = (dias) => hace(dias).slice(0, 10)

  function ejemplo(cliente, empresa_id, titulo, descripcion, { dias, urgente = false, estatus = 'recibida', compromiso = null, entregas = [], correcciones = [], aprobada = null }) {
    yo = cliente
    const t = { id: uid(), folio: ++folio, cliente_id: cliente, empresa_id, titulo, descripcion, urgente, pedida: hace(dias, 9), creada_por: cliente, estatus, compromiso, entregada: null, aprobada: null, actualizada: hace(dias) }
    db.tareas.push(t)
    yo = 'u-equipo1'
    for (const [d, nombre] of entregas) nuevoArchivo({ tipo: 'entrega', tarea_id: t.id, nombre }, pdf([titulo, empresa_id.replace('-', ' ').toUpperCase(), 'Entrega original', '(archivo de ejemplo)']), hace(d, 16))
    for (const c of correcciones) {
      const cor = { id: uid(), tarea_id: t.id, n: db.correcciones.filter((x) => x.tarea_id === t.id).length + 1, instrucciones: c.texto, pedida: hace(c.dias, 11), pedida_por: cliente, estatus: 'pedida', entregada: null }
      db.correcciones.push(cor)
      if (t.estatus !== 'aprobada') t.estatus = 'en-correccion'
      if (c.estatus) cor.estatus = c.estatus
      if (c.entrega) nuevoArchivo({ tipo: 'entrega', tarea_id: t.id, correccion_id: cor.id, nombre: c.entrega[1] }, pdf([titulo, `Correccion ${cor.n}`, c.texto, '(archivo de ejemplo)']), hace(c.entrega[0], 17))
    }
    if (aprobada !== null) {
      t.estatus = 'aprobada'
      t.aprobada = hace(aprobada, 12)
    } else if (estatus !== 'recibida' && !entregas.length) t.estatus = estatus
    if (t.estatus !== 'recibida') Object.assign(t, { tomada_por: 'u-equipo1', tomada: hace(dias - 0.5, 10) })
    yo = null
    return t
  }

  ejemplo('u-senen', 'abuelito-corn', 'Label pupusas de frijol 12 oz', 'Label frontal para la pupusa de frijol, presentación de 12 oz. Mismo estilo que la de queso pero en color café. Necesito la tabla nutricional en inglés.', {
    dias: 75, entregas: [[72, 'Label pupusas frijol 12oz.pdf']],
    correcciones: [{ dias: 71, texto: 'El café está muy oscuro, que se parezca más al de la foto. Y el logo más grande.', entrega: [70, 'Label pupusas frijol 12oz - correccion 1.pdf'] }], aprobada: 69,
  })
  ejemplo('u-senen', 'abuelito-cheese', 'Label quesillo 5 lb vacío', 'Actualizar el label del quesillo 5 libras empaque al vacío con la nueva dirección del almacén.', { dias: 48, entregas: [[46, 'Label quesillo 5lb vacio.pdf']], aprobada: 45 })
  ejemplo('u-senen', 'mi-semago', 'Catálogo de quesos para distribuidores', 'Catálogo con todos los quesos que distribuimos, con fotos y presentaciones. Sin precios.', {
    dias: 20, compromiso: dia(-3), entregas: [[15, 'Catalogo distribuidores v1.pdf']],
    correcciones: [
      { dias: 14, texto: 'Falta el queso duro blando y el cuajada. Cambiar la portada por una foto de producto.', entrega: [12, 'Catalogo distribuidores - correccion 1.pdf'] },
      { dias: 10, texto: 'Ya casi. Solo el teléfono de ventas está mal, es el que termina en 4410.', estatus: 'en-proceso' },
    ],
  })
  ejemplo('u-senen', 'abuelito-meat', 'Label chorizo salvadoreño 1 lb', 'Label nuevo para el chorizo salvadoreño de 1 libra. Que diga "Estilo casero".', { dias: 6, urgente: true, estatus: 'en-proceso', compromiso: dia(-2) })
  {
    const t = db.tareas.find((x) => x.titulo.startsWith('Label chorizo'))
    db.notas.push({ id: uid(), tarea_id: t.id, texto: 'Cambio: mejor que diga "Receta de la abuela" en lugar de "Estilo casero". Les mando la foto del empaque nuevo.', creada: hace(4, 13), autor: 'u-senen' })
  }
  ejemplo('u-senen', 'abuelito-cheese', 'Post de Instagram queso fresco', 'Un post para Instagram del queso fresco con receta de pupusas.', { dias: 1 })
  ejemplo('u-gerardo', 'mi-semago', 'Etiqueta de rutas de reparto', 'Etiquetas para las cajas de reparto con número de ruta y día.', { dias: 40, entregas: [[37, 'Etiquetas rutas reparto.pdf']], aprobada: 36 })
  ejemplo('u-gerardo', 'mi-semago', 'Formato de inventario semanal', 'Un formato imprimible para el inventario de cada semana en la bodega.', { dias: 9, entregas: [[5, 'Formato inventario semanal.pdf']] })
  ejemplo('u-gerardo', 'abuelito-cheese', 'Letrero de bodega', 'Letrero grande para la entrada de la bodega con el logo de Abuelito.', { dias: 3, estatus: 'en-proceso', compromiso: dia(-5) })

  // Biblioteca
  yo = 'u-equipo1'
  const carpeta = (empresa_id, nombre, padre_id = null) => {
    const c = { id: uid(), empresa_id, padre_id, nombre, creada: hace(90) }
    db.carpetas.push(c)
    return c
  }
  for (const e of ['abuelito-cheese', 'abuelito-meat', 'abuelito-corn', 'mi-semago']) {
    const cs = Object.fromEntries(['Labels', 'Logotipos', 'Diseños', 'Estructuras de label', 'Documentos'].map((nm) => [nm, carpeta(e, nm)]))
    const nom = EMPRESAS.find((x) => x.id === e).nombre
    const col = { 'abuelito-cheese': '#d99a1e', 'abuelito-meat': '#b3261e', 'abuelito-corn': '#6f8f1f', 'mi-semago': '#2b5ea7' }[e]
    nuevoArchivo({ tipo: 'biblioteca', empresa_id: e, carpeta_id: cs.Logotipos.id, nombre: `Logo ${nom}.svg` }, logo(nom, col), hace(88))
    nuevoArchivo({ tipo: 'biblioteca', empresa_id: e, carpeta_id: cs.Documentos.id, nombre: `Manual de marca ${nom}.pdf` }, pdf([`Manual de marca ${nom}`, 'Colores, tipografias y usos del logo', '(archivo de ejemplo)']), hace(80))
    nuevoArchivo({ tipo: 'biblioteca', empresa_id: e, carpeta_id: cs['Estructuras de label'].id, nombre: 'Estructura label frontal.pdf', notas: 'medidas, zonas de texto, codigo de barras' }, pdf(['Estructura de label frontal', nom, '(archivo de ejemplo)']), hace(70))
  }
  const labelsCorn = db.carpetas.find((c) => c.empresa_id === 'abuelito-corn' && c.nombre === 'Labels')
  const v1 = nuevoArchivo({ tipo: 'biblioteca', empresa_id: 'abuelito-corn', carpeta_id: labelsCorn.id, nombre: 'Label pupusas frijol 12 oz.pdf', notas: 'pupusa frijol 12oz label frontal' }, pdf(['Label pupusas frijol 12 oz', 'Version 1', '(archivo de ejemplo)']), hace(69))
  nuevoArchivo({ tipo: 'biblioteca', empresa_id: 'abuelito-corn', nombre: 'Label pupusas frijol 12 oz.pdf', anterior_id: v1.id, notas: 'pupusa frijol 12oz label frontal' }, pdf(['Label pupusas frijol 12 oz', 'Version 2 (vigente)', '(archivo de ejemplo)']), hace(30))
  nuevoArchivo({ tipo: 'biblioteca', empresa_id: 'abuelito-corn', carpeta_id: labelsCorn.id, nombre: 'Label pupusas queso 12 oz.pdf', notas: 'pupusa queso 12oz' }, pdf(['Label pupusas queso 12 oz', '(archivo de ejemplo)']), hace(60))
  const labelsCheese = db.carpetas.find((c) => c.empresa_id === 'abuelito-cheese' && c.nombre === 'Labels')
  const quesillo = carpeta('abuelito-cheese', 'Quesillo', labelsCheese.id)
  for (const p of ['5 lb regular', '5 lb vacío', '10 lb regular', '12 oz vacío']) nuevoArchivo({ tipo: 'biblioteca', empresa_id: 'abuelito-cheese', carpeta_id: quesillo.id, nombre: `Label quesillo ${p}.pdf` }, pdf([`Label quesillo ${p}`, 'Abuelito Cheese', '(archivo de ejemplo)']), hace(44))

  // Catálogos
  const c1 = nuevoArchivo({ tipo: 'catalogo', empresa_id: 'abuelito-cheese', nombre: 'Catálogo Abuelito Cheese 2025.pdf' }, pdf(['Catalogo Abuelito Cheese 2025', '(archivo de ejemplo)']), hace(300))
  nuevoArchivo({ tipo: 'catalogo', empresa_id: 'abuelito-cheese', nombre: 'Catálogo Abuelito Cheese 2026.pdf', anterior_id: c1.id }, pdf(['Catalogo Abuelito Cheese 2026', '(archivo de ejemplo)']), hace(40))
  nuevoArchivo({ tipo: 'catalogo', empresa_id: 'abuelito-meat', nombre: 'Catálogo Abuelito Meat 2026.pdf' }, pdf(['Catalogo Abuelito Meat 2026', '(archivo de ejemplo)']), hace(50))
  nuevoArchivo({ tipo: 'catalogo', empresa_id: 'mi-semago', nombre: 'Catálogo Mi Semago 2026.pdf' }, pdf(['Catalogo Mi Semago 2026', '(archivo de ejemplo)']), hace(25))
  // -- Contenido para vender, mapa y vendedoras (ejemplos) ----------------------
  const tarjeta = (titulo, sub, fondo, tinta = '#fff') =>
    new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${fondo[0]}"/><stop offset="1" stop-color="${fondo[1]}"/></linearGradient></defs><rect width="1080" height="1350" fill="url(#g)"/><circle cx="880" cy="260" r="220" fill="#ffffff" opacity=".12"/><circle cx="160" cy="1180" r="300" fill="#000" opacity=".08"/><text x="80" y="640" font-family="Georgia, serif" font-size="96" font-weight="700" fill="${tinta}">${titulo}</text><text x="80" y="740" font-family="Helvetica, Arial" font-size="46" fill="${tinta}" opacity=".9">${sub}</text><text x="80" y="1260" font-family="Helvetica, Arial" font-size="34" fill="${tinta}" opacity=".7">ejemplo · Centro de trabajo</text></svg>`], { type: 'image/svg+xml' })
  const pieza = (o, blob) => {
    const x = { id: uid(), activa: true, vence: null, pedido_id: null, texto: '', creado_por: 'u-equipo1', ...o }
    db.piezas.push(x)
    if (blob) db.piezas_archivos.push({ id: uid(), pieza_id: x.id, ruta: guardarBlob(blob), nombre: `${sinTilde(x.titulo).replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.svg`, tipo_mime: 'image/svg+xml', tamano: blob.size })
    return x
  }
  const enDias = (d) => {
    const x = new Date()
    x.setDate(x.getDate() + d)
    return x.toLocaleDateString('en-CA')
  }
  const p1 = pieza({ empresa_id: 'abuelito-cheese', titulo: 'Promo fin de mes: quesillo', tipo: 'promo', para: 'vendedoras', vence: enDias(5), creada: hace(1), texto: '🧀 Promo de fin de mes\nQuesillo Abuelito 5 lb: lleva 10 cajas y la 11 va de regalo.\nVálido hasta el domingo. Pídelo con tu vendedora.' }, tarjeta('Quesillo 10 + 1', 'Promo de fin de mes', ['#c2410c', '#7c2d12']))
  const p2 = pieza({ empresa_id: 'abuelito-cheese', titulo: 'Lista de precios noviembre', tipo: 'precio', para: 'vendedoras', creada: hace(3), texto: 'Lista de precios de noviembre para tiendas. Precios por caja, entrega en ruta.' }, tarjeta('Precios', 'Noviembre · tiendas', ['#1d4ed8', '#1e3a8a']))
  pieza({ empresa_id: 'abuelito-meat', titulo: 'Chorizo salvadoreño (foto de producto)', tipo: 'producto', para: 'ambas', creada: hace(4), texto: 'Chorizo salvadoreño Abuelito, empaque nuevo. Ideal para pupuserías y taquerías.' }, tarjeta('Chorizo', 'Abuelito Meat', ['#b91c1c', '#450a0a']))
  pieza({ empresa_id: 'abuelito-corn', titulo: 'Video: tortillas recién hechas', tipo: 'video', para: 'ambas', creada: hace(6), texto: 'Tortillas de maíz Abuelito. Pregunta por el paquete de 30.' }, tarjeta('▶ Tortillas', 'Video de 20 segundos', ['#a16207', '#422006']))
  pieza({ empresa_id: 'abuelito-cheese', titulo: 'Post de Instagram: carne asada', tipo: 'promo', para: 'redes', creada: hace(2), texto: '¿Carne asada este fin? No olvides el queso fresco Abuelito.' }, tarjeta('Fin de semana', 'Solo redes', ['#047857', '#022c22']))
  pieza({ empresa_id: 'abuelito-cheese', titulo: 'Promo de octubre (vencida)', tipo: 'promo', para: 'vendedoras', vence: enDias(-20), creada: hace(40), texto: 'Ya venció.' }, tarjeta('Octubre', 'Vencida', ['#57534e', '#1c1917']))
  pieza({ empresa_id: 'mi-semago', titulo: 'Catálogo de quesos para distribuidores', tipo: 'producto', para: 'ambas', creada: hace(5), texto: 'Catálogo Mi Semago para distribuidores: queso fresco, quesillo, cuajada y crema.' }, tarjeta('Mi Semago', 'Catálogo distribuidores', ['#0f766e', '#042f2e']))
  // Lo que hicieron las vendedoras con el contenido (la prueba, con fecha y hora).
  const uso = (quien, x, accion, dias, hora) => db.usos.push({ id: db.usos.length + 1, pieza_id: x.id, quien, accion, cuando: hace(dias, hora) })
  for (let i = 0; i < 9; i++) uso('u-lupita', i % 2 ? p1 : p2, ['vio', 'descargo', 'compartio'][i % 3], i % 4, 9 + i)
  uso('u-lupita', p1, 'sirvio', 0, 12)
  for (let i = 0; i < 5; i++) uso('u-karla', i % 2 ? p2 : p1, ['vio', 'compartio'][i % 2], 1 + (i % 3), 10 + i)
  uso('u-marta', p2, 'vio', 12, 16)
  for (const [q, d] of [['u-lupita', 0], ['u-lupita', 1], ['u-karla', 1], ['u-marta', 12]]) db.entradas.push({ id: db.entradas.length + 1, quien: q, cuando: hace(d, 8) })
  db.pedidos.push(
    { id: uid(), pedido_por: 'u-lupita', empresa_id: 'abuelito-cheese', tipo: 'video', que: 'Video del queso Oaxaca para enseñar en tiendas', para_cuando: 'Este viernes', estado: 'pedido', respuesta: '', pieza_id: null, creado: hace(0, 11), actualizado: hace(0, 11) },
    { id: uid(), pedido_por: 'u-karla', empresa_id: 'abuelito-cheese', tipo: 'precio', que: 'Precio de panela para restaurantes', para_cuando: 'El jueves', estado: 'en_proceso', respuesta: 'Lo estamos armando', pieza_id: null, creado: hace(2, 10), actualizado: hace(1, 9) },
    { id: uid(), pedido_por: 'u-lupita', empresa_id: 'abuelito-cheese', tipo: 'promo', que: 'Promo de fin de mes', para_cuando: '', estado: 'listo', respuesta: 'Ya está en Contenido', pieza_id: p1.id, creado: hace(4, 10), actualizado: hace(1, 15) },
  )
  // Mapa de Mi Semago: clientes y distribuidores agregados a mano.
  for (const [nombre, ciudad, estado, lat, lng, tipo] of [
    ['Distribuidora El Sol', 'Atlanta', 'GA', 33.75, -84.39, 'distribuidor'],
    ['Quesería La Texana', 'Houston', 'TX', 29.76, -95.37, 'cliente'],
    ['Mercado Latino JP', 'Charlotte', 'NC', 35.23, -80.84, 'cliente'],
    ['Lácteos del Valle', 'Los Angeles', 'CA', 34.05, -118.24, 'distribuidor'],
    ['Abarrotes Chicago', 'Chicago', 'IL', 41.88, -87.63, 'cliente'],
    ['Super Fiesta', 'Miami', 'FL', 25.76, -80.19, 'cliente'],
    ['El Abuelito INC', 'Paterson', 'NJ', 40.92, -74.17, 'distribuidor'],
    ['Tienda La Esperanza', 'Dallas', 'TX', 32.78, -96.8, 'prospecto'],
  ]) db.puntos.push({ id: uid(), marca: 'mi-semago', tipo, nombre, ciudad, estado, lat, lng, notas: '', creado_por: 'u-admin', creado: hace(10) })

  yo = null
  db.bitacora.length = 0

  // -- la misma interfaz que datos-supabase.js ---------------------------------
  const mio = () => copia(perfil())
  return {
    personas: () => PERSONAS,
    async sesion() {
      return null
    },
    async entrar(id) {
      yo = id
      const p = perfil()
      if (!p) no('Ese acceso está apagado')
      return mio()
    },
    async salir() {
      yo = null
    },
    async empresas() {
      return perfil() ? copia(db.empresas) : []
    },
    async gente() {
      return db.perfiles.filter((p) => !p.eliminado && (!vendedora() || p.id === yo)).map((p) => ({ id: p.id, nombre: p.nombre, rol: p.rol, activo: p.activo, creador: Boolean(p.dueno) }))
    },
    async clientes() {
      return equipo() ? db.perfiles.filter((p) => p.rol === 'cliente').map((p) => ({ id: p.id, nombre: p.nombre, activo: p.activo })) : []
    },
    async tareas() {
      await espera()
      return db.tareas.filter(veoTarea).map((t) => ({
        ...copia(t),
        correcciones: copia(db.correcciones.filter((c) => c.tarea_id === t.id)),
        archivos: copia(db.archivos.filter((a) => a.tarea_id === t.id)),
        notas: copia(db.notas.filter((x) => x.tarea_id === t.id)),
      }))
    },
    async pedir({ cliente_id, empresa_id, titulo, descripcion, urgente, archivos, clave = null }) {
      await espera(300)
      if (clave && db.tareas.some((x) => x.clave_envio === clave)) return copia(db.tareas.find((x) => x.clave_envio === clave))
      const rep = db.tareas.find((x) => x.cliente_id === cliente_id && x.empresa_id === empresa_id && String(x.titulo).trim().toLowerCase() === String(titulo).trim().toLowerCase() && Date.now() - new Date(x.pedida) < 180000)
      if (rep) throw Object.assign(new Error(`Esa tarea ya se registró hace un momento (#${rep.folio}). No se duplicó.`), { repetida: rep.folio })
      if (!empresa_id) no('Elige la empresa')
      if (!titulo) no('Escribe qué necesitas')
      if (rol() === 'cliente' ? cliente_id !== yo || !veo('tareas', empresa_id) : !(equipo() && veo('tareas', empresa_id) && db.perfiles.some((p) => p.id === cliente_id && p.rol === 'cliente' && p.activo && !p.eliminado))) no('No tienes permiso para pedir esa tarea')
      const t = { id: uid(), folio: ++folio, clave_envio: clave, cliente_id, empresa_id, titulo, descripcion, urgente, pedida: ahora(), creada_por: yo, estatus: 'recibida', compromiso: null, entregada: null, aprobada: null, actualizada: ahora() }
      db.tareas.push(t)
      anota('creó', 'tareas', t.id, { titulo })
      for (const f of archivos ?? []) nuevoArchivo({ tipo: 'referencia', tarea_id: t.id, nombre: f.name }, f)
      return copia(t)
    },
    async agregarNota(tarea, texto, archivos = []) {
      await espera(300)
      const t = db.tareas.find((x) => x.id === tarea.id)
      if (t.estatus === 'aprobada') no('La tarea ya está aprobada')
      if (!(equipo() || (rol() === 'cliente' && t.cliente_id === yo))) no('No tienes permiso para agregar aquí')
      if (!texto && !archivos.length) no('Escribe las instrucciones nuevas o adjunta un archivo')
      const n = { id: uid(), tarea_id: t.id, texto, creada: ahora(), autor: yo }
      db.notas.push(n)
      anota('creó', 'notas', n.id, { texto })
      for (const f of archivos) nuevoArchivo({ tipo: 'referencia', tarea_id: t.id, nota_id: n.id, nombre: f.name }, f)
    },
    async borrarTarea(t) {
      if (!admin()) no('Solo el admin borra')
      db.tareas = db.tareas.filter((x) => x.id !== t.id)
      db.archivos = db.archivos.filter((a) => a.tarea_id !== t.id)
      anota('borró', 'tareas', t.id, { titulo: t.titulo })
    },
    async borrarCorreccion(c) {
      if (!admin()) no('Solo el admin borra')
      db.correcciones = db.correcciones.filter((x) => x.id !== c.id)
      db.archivos = db.archivos.filter((a) => a.correccion_id !== c.id)
      anota('borró', 'correcciones', c.id, { n: c.n })
    },
    async borrarNota(n) {
      if (!admin()) no('Solo el admin borra')
      db.notas = db.notas.filter((x) => x.id !== n.id)
      db.archivos = db.archivos.filter((a) => a.nota_id !== n.id)
      anota('borró', 'notas', n.id)
    },
    async cambiarTarea(id, cambios) {
      await espera()
      if (!equipo()) no('Solo el equipo puede cambiar una tarea')
      const t = db.tareas.find((x) => x.id === id)
      if (t.estatus === 'aprobada') no('La tarea ya está aprobada')
      if (cambios.estatus === 'aprobada') no('Solo el cliente aprueba')
      const antes = {}
      for (const k of ['estatus', 'compromiso']) if (k in cambios) { antes[k] = [t[k], cambios[k]]; t[k] = cambios[k] }
      if (t.estatus === 'entregada' && !t.entregada) t.entregada = ahora()
      if (antes.estatus && antes.estatus[0] === 'recibida' && t.estatus !== 'recibida' && !t.tomada_por) Object.assign(t, { tomada_por: yo, tomada: ahora() })
      anota('cambió', 'tareas', id, antes)
    },
    async subirEntrega(tarea, correccion_id, file) {
      await espera(500)
      if (!equipo()) no('Solo el equipo sube entregas')
      nuevoArchivo({ tipo: 'entrega', tarea_id: tarea.id, correccion_id, nombre: file.name }, file)
    },
    async corregir(tarea_id, instrucciones) {
      await espera(300)
      const t = db.tareas.find((x) => x.id === tarea_id)
      if (rol() !== 'admin' && (rol() !== 'cliente' || t.cliente_id !== yo)) no('Solo quien pidió la tarea puede pedir correcciones')
      if (!t.entregada || t.estatus === 'aprobada') no('Esta tarea no puede recibir correcciones')
      if (!instrucciones) no('Escribe qué hay que corregir')
      const c = { id: uid(), tarea_id, n: db.correcciones.filter((x) => x.tarea_id === tarea_id).length + 1, instrucciones, pedida: ahora(), pedida_por: yo, estatus: 'pedida', entregada: null }
      db.correcciones.push(c)
      t.estatus = 'en-correccion'
      anota('creó', 'correcciones', c.id, { n: c.n })
    },
    async cambiarCorreccion(id, { estatus }) {
      await espera()
      if (!equipo()) no('Solo el equipo puede cambiar una corrección')
      const c = db.correcciones.find((x) => x.id === id)
      anota('cambió', 'correcciones', id, { estatus: [c.estatus, estatus] })
      c.estatus = estatus
    },
    async aprobar(tarea_id) {
      await espera(300)
      const t = db.tareas.find((x) => x.id === tarea_id)
      if (rol() !== 'admin' && (rol() !== 'cliente' || t.cliente_id !== yo)) no('Solo quien pidió la tarea la puede aprobar')
      if (!t.entregada && t.estatus !== 'entregada') no('Todavía no hay nada entregado para aprobar')
      t.estatus = 'aprobada'
      t.aprobada = ahora()
      anota('cambió', 'tareas', t.id, { estatus: ['', 'aprobada'] })
    },
    async carpetas() {
      return copia(db.carpetas.filter((c) => veo('biblioteca', c.empresa_id)))
    },
    async crearCarpeta({ empresa_id, padre_id, nombre }) {
      if (!equipo()) no('Solo el equipo arma carpetas')
      if (db.carpetas.some((c) => c.empresa_id === empresa_id && (c.padre_id ?? null) === (padre_id ?? null) && c.nombre === nombre)) no('Ya hay una carpeta con ese nombre aquí')
      const c = { id: uid(), empresa_id, padre_id: padre_id ?? null, nombre, creada: ahora() }
      db.carpetas.push(c)
      anota('creó', 'carpetas', c.id, { nombre })
    },
    async renombrarCarpeta(id, nombre) {
      if (!equipo()) no('Solo el equipo arma carpetas')
      const c = db.carpetas.find((x) => x.id === id)
      anota('cambió', 'carpetas', id, { nombre: [c.nombre, nombre] })
      c.nombre = nombre
    },
    async borrarCarpeta(id) {
      if (!admin()) no('Solo el admin borra')
      if (db.archivos.some((a) => a.carpeta_id === id) || db.carpetas.some((c) => c.padre_id === id)) no('Solo se borran carpetas vacías')
      db.carpetas = db.carpetas.filter((c) => c.id !== id)
      anota('borró', 'carpetas', id)
    },
    async biblioteca() {
      return copia(db.archivos.filter((a) => a.tipo === 'biblioteca' && veoArchivo(a)))
    },
    async subirBiblioteca({ empresa_id, carpeta_id, file, anterior_id }) {
      await espera(400)
      if (!equipo() || !veo('biblioteca', empresa_id)) no('Solo el equipo sube a la biblioteca')
      nuevoArchivo({ tipo: 'biblioteca', empresa_id, carpeta_id, anterior_id, nombre: file.name }, file)
    },
    async cambiarArchivo(id, { nombre, carpeta_id, notas }) {
      if (!equipo()) no('Solo el equipo cambia archivos')
      const a = db.archivos.find((x) => x.id === id)
      const antes = { nombre: [a.nombre, nombre] }
      Object.assign(a, { nombre, carpeta_id, notas })
      if (carpeta_id) a.empresa_id = db.carpetas.find((c) => c.id === carpeta_id).empresa_id
      anota('cambió', 'archivos', id, antes)
    },
    async guardarEnBiblioteca(a, { carpeta_id, nombre, empresa_id }) {
      if (!equipo()) no('Solo el equipo guarda en la biblioteca')
      nuevoArchivo({ tipo: 'biblioteca', empresa_id, carpeta_id, nombre, ruta: a.ruta, tamano: a.tamano, tipo_mime: a.tipo_mime })
    },
    async borrarArchivo(a) {
      if (!admin()) no('Solo el admin borra')
      db.archivos = db.archivos.filter((x) => x.id !== a.id)
      anota('borró', 'archivos', a.id, { nombre: a.nombre })
    },
    async catalogos() {
      return copia(db.archivos.filter((a) => a.tipo === 'catalogo' && veoArchivo(a)))
    },
    // Leads de Mi Semago (las mismas reglas que esquema.sql, "leads").
    async leads() {
      const p = perfil()
      if (!p || !(admin() || p.ve_leads)) return []
      return copia(db.leads.map((x) => ({ ...x, leads_notas: db.leads_notas.filter((n) => n.lead_id === x.id) })))
    },
    async notaLead(lead_id, texto) {
      await espera(200)
      const p = perfil()
      if (!p || !(admin() || p.ve_leads)) no('No tienes permiso para ver leads')
      texto = String(texto || '').trim()
      if (!texto) no('Escribe la nota')
      db.leads_notas.push({ id: uid(), lead_id, texto, autor: yo, autor_nombre: p.nombre, creada: ahora() })
    },
    async etapaLead(id, etapa) {
      if (!dueno()) no('Solo el administrador principal cambia la etapa')
      const x = db.leads.find((v) => v.id === id)
      anota('cambió', 'leads', id, { nombre: x.nombre, etapa: [x.etapa, etapa] })
      x.etapa = etapa
    },
    async meetLead(id, inicio, link) {
      if (!dueno()) no('Solo el administrador principal registra el Meet')
      const x = db.leads.find((v) => v.id === id)
      Object.assign(x, { etapa: 'meet', meet_inicio: inicio, meet_link: link || '' })
      db.leads_notas.push({ id: uid(), lead_id: id, texto: 'Videollamada registrada a mano.', autor: yo, autor_nombre: perfil().nombre, creada: ahora() })
    },
    async borrarLead(id) {
      if (!dueno()) no('Solo el administrador principal borra leads')
      const x = db.leads.find((v) => v.id === id)
      db.leads = db.leads.filter((v) => v.id !== id)
      db.leads_notas = db.leads_notas.filter((n) => n.lead_id !== id)
      anota('borró', 'leads', id, { nombre: x?.nombre })
    },
    // Lo que se espera cada mes en la parrilla (los candados: esquema.sql, "plan").
    async plan() {
      if (!perfil()) return []
      return copia(db.plan.filter((p) => dueno() || veoMarca(p.marca)))
    },
    async pedirExtra({ marca, nombre, cantidad, detalle = '', desde }) {
      await espera(300)
      const p = perfil()
      if (!dueno() && !(p?.pide_extras && veoMarca(marca))) no('No tienes permiso para pedir extras')
      desde = mesISO(0, new Date(desde.slice(0, 7) + '-15T12:00'))
      if (!dueno() && ![mesISO(0), mesISO(1)].includes(desde)) no('Los extras se piden para este mes o el siguiente')
      nombre = String(nombre || '').trim()
      if (!nombre) no('Falta qué quieres')
      const usados = db.plan.filter((x) => x.marca === marca && !x.fijo && x.desde === desde).map((x) => x.color)
      const id = uid()
      db.plan.push({ id, clave: id, marca, fijo: false, nombre, detalle: String(detalle || '').trim(), cantidad: Math.max(1, Number(cantidad) || 1), color: COLORES_EXTRAS.find((c) => !usados.includes(c)) ?? '#868e96', orden: 0, desde, hasta: mesISO(1, new Date(desde + 'T12:00')), pedido_por: yo, pedido_nombre: p?.nombre ?? '', creado: ahora() })
      anota('creó', 'plan', id, { nombre })
    },
    async guardarFijo({ clave: cl, marca, nombre, cantidad, detalle = '' }) {
      await espera(300)
      if (!dueno()) no('Solo el administrador principal cambia lo fijo')
      const mes = mesISO(0)
      cantidad = Number(cantidad)
      if (!nombre?.trim() || !(cantidad >= 1)) no('Falta el nombre o la cantidad')
      if (!cl) {
        const usados = db.plan.filter((x) => x.marca === marca && x.fijo && !x.hasta).map((x) => x.color)
        const id = uid()
        db.plan.push({ id, clave: id, marca, fijo: true, nombre: nombre.trim(), detalle, cantidad, color: COLORES_FIJOS.find((c) => !usados.includes(c)) ?? '#868e96', orden: Math.max(0, ...db.plan.filter((x) => x.marca === marca && x.fijo).map((x) => x.orden)) + 1, desde: mes, hasta: null, pedido_por: null, creado: ahora() })
        anota('creó', 'plan', id, { nombre })
        return
      }
      const v = db.plan.filter((x) => x.clave === cl && x.fijo && (!x.hasta || x.hasta > mes)).sort((a, b) => b.desde.localeCompare(a.desde))[0]
      if (!v) no('Eso ya no está en el plan')
      if (v.desde >= mes) Object.assign(v, { nombre: nombre.trim(), detalle, cantidad })
      else {
        const hasta = v.hasta
        v.hasta = mes
        db.plan.push({ ...v, id: uid(), nombre: nombre.trim(), detalle, cantidad, desde: mes, hasta })
      }
      anota('cambió', 'plan', cl, { nombre })
    },
    async quitarFijo(cl) {
      await espera(300)
      if (!dueno()) no('Solo el administrador principal cambia lo fijo')
      const sig = mesISO(1)
      db.plan = db.plan.filter((x) => !(x.clave === cl && x.fijo && x.desde >= sig))
      for (const x of db.plan) if (x.clave === cl && x.fijo && (!x.hasta || x.hasta > sig)) x.hasta = sig
      anota('cambió', 'plan', cl, { quitado: true })
    },
    async borrarExtra(id) {
      if (!dueno()) no('Solo el administrador principal borra extras')
      const x = db.plan.find((p) => p.id === id && !p.fijo)
      if (!x) no('Ese extra ya no está')
      db.plan = db.plan.filter((p) => p.id !== id)
      for (const c of db.contenidos) if (c.plan_clave === x.clave) c.plan_clave = null
      anota('borró', 'plan', id, { nombre: x.nombre })
    },
    async fiesta() {
      if (!perfil() || vendedora()) return []
      return copia(db.fiesta)
    },
    async fiestaEmpresas() {
      if (!perfil() || vendedora()) return []
      db.fiestaEmpresas ??= ['MI SEMAGO', 'ABUELITO CORN', 'ABUELITO MEAT', 'ABUELITO CHEESE']
      return copia(db.fiestaEmpresas)
    },
    async agregarEmpresaFiesta(nombre) {
      await espera()
      if (!(admin() || tengo('fiesta_agregar'))) no('No tienes permiso para agregar empresas')
      const n = String(nombre).trim().replace(/\s+/g, ' ').toUpperCase()
      if (n.length < 2) no('Escribe el nombre de la empresa')
      db.fiestaEmpresas ??= ['MI SEMAGO', 'ABUELITO CORN', 'ABUELITO MEAT', 'ABUELITO CHEESE']
      if (db.fiestaEmpresas.includes(n)) no('Esa empresa ya está')
      db.fiestaEmpresas.push(n)
    },
    async agregarInvitado({ nombre, telefono, empresa }) {
      await espera()
      if (!(admin() || tengo('fiesta_agregar'))) no('No tienes permiso para agregar invitados')
      if (telefono && db.fiesta.some((x) => x.telefono === telefono)) no('Ese teléfono ya está en la lista')
      db.fiesta.unshift({ id: uid(), nombre: String(nombre).trim(), telefono: telefono || null, empresa, origen: 'crm', agregado_por: yo, creada: ahora(), actualizada: ahora() })
      anota('creó', 'fiesta_asistentes', db.fiesta[0].id)
    },
    async editarInvitado(id, { nombre, telefono, empresa }) {
      await espera()
      if (!(admin() || tengo('fiesta_editar'))) no('No tienes permiso para hacer eso')
      if (telefono && db.fiesta.some((x) => x.telefono === telefono && x.id !== id)) no('Ese teléfono ya lo tiene otra persona de la lista')
      Object.assign(db.fiesta.find((x) => x.id === id), { nombre: String(nombre).trim(), telefono: telefono || null, empresa: String(empresa).toUpperCase(), actualizada: ahora() })
      anota('cambió', 'fiesta_asistentes', id)
    },
    async borrarInvitado(id) {
      if (!admin()) no('Solo el admin borra')
      db.fiesta = db.fiesta.filter((x) => x.id !== id)
      anota('borró', 'fiesta_asistentes', id)
    },
    // Candidatos a vacantes (personas de EJEMPLO).
    async candidatos() {
      const p = perfil()
      if (!p || !(dueno() || p.ve_candidatos)) no('No tienes permiso para ver candidatos')
      return copia(db.candidatos)
    },
    async cambiarCandidato(id, cambios) {
      const p = perfil()
      if (!p || !(dueno() || p.ve_candidatos)) no('No tienes permiso para cambiar candidatos')
      Object.assign(db.candidatos.find((c) => c.id === id), cambios)
    },
    async urlCurriculum() {
      return 'data:text/plain;charset=utf-8,En%20la%20muestra%20no%20hay%20curr%C3%ADculum%20de%20verdad.'
    },
    async borrarCandidato(c) {
      if (!dueno()) no('Solo el administrador principal borra candidatos')
      db.candidatos = db.candidatos.filter((x) => x.id !== c.id)
    },
    // Anuncios de Mi Semago (solo el creador del sistema). Números de EJEMPLO: no son de Meta.
    async anuncios() {
      if (!dueno()) no('sin permiso')
      const dia = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10)
      const R1 = 'Mi Semago · Distribuidores Oeste · WhatsApp · Prueba 7 días'
      const R2 = 'MI SEMAGO | OESTE | R2 | WhatsApp'
      const f = (anuncio, campana, gasto, impresiones, conversaciones, vistas3s = 0, thruplays = 0) => ({ anuncio, campana, gasto, impresiones, alcance: Math.round(impresiones * 0.7), frecuencia: 1.4, cpm: (gasto / impresiones) * 1000, clics: conversaciones * 2, conversaciones, vistas3s, thruplays, dia: '' })
      const total = [
        f('OESTE | A | Tu marca en 30 días', R2, 61.2, 5210, 9, 1410, 380), f('OESTE | B | Planta FDA', R2, 48.9, 4380, 6), f('OESTE | C | Envío a 40 °F', R2, 39.4, 3920, 4, 760, 150),
        f('Capacidad 500k lb', R1, 44.1, 3890, 5), f('Tu marca', R1, 52.3, 4410, 8), f('Logística 40°F', R1, 38.2, 3120, 3), f('Carrusel planta real', R1, 40.4, 3555, 4),
      ]
      const est = (anuncio, campana, estado, hace) => ({ anuncio, campana, estado, creado: new Date(Date.now() - hace * 864e5).toISOString(), actualizado: new Date(Date.now() - (estado === 'ACTIVE' ? 0 : 9) * 864e5).toISOString() })
      const sem = (semana, hasta, anuncio, nombre, campana, estado, n) => ({ semana, hasta, camp: 'OESTE', anuncio, nombre, campana, estado, moneda: 'USD', gasto: n[0], impresiones: n[1], alcance: 0, vistas3s: 0, thruplays: 0, clics: 0, conversaciones: n[2], frecuencia: 1.3, leads: n[3], reales: n[4], hablo: n[5], buenos: n[6], agendo: n[7], cliente: n[8] })
      return copia({
        ok: true, conectado: true, moneda: 'USD', faltanTablas: false, al: ahora(),
        total, semana: total.slice(0, 3).map((x) => ({ ...x, gasto: x.gasto * 0.6, impresiones: Math.round(x.impresiones * 0.6), conversaciones: Math.round(x.conversaciones * 0.6) })),
        dias: [...Array(30)].flatMap((_, i) => (i < 9 ? [{ campana: R2, gasto: 14 + ((i * 7) % 9), dia: dia(i) }] : i > 10 && i < 19 ? [{ campana: R1, gasto: 21 + ((i * 5) % 6), dia: dia(i) }] : [])),
        estados: [...total.slice(0, 3).map((x) => est(x.anuncio, R2, 'ACTIVE', 9)), ...total.slice(3).map((x) => est(x.anuncio, R1, 'PAUSED', 19))],
        semanas: [
          sem(dia(15), dia(9), 'R1-A', 'Capacidad 500k lb', R1, 'PAUSED', [44.1, 3890, 5, 2, 2, 1, 1, 0, 0]), sem(dia(15), dia(9), 'R1-B', 'Tu marca', R1, 'PAUSED', [52.3, 4410, 8, 4, 3, 3, 2, 1, 0]),
          sem(dia(15), dia(9), 'R1-C', 'Logística 40°F', R1, 'PAUSED', [38.2, 3120, 3, 1, 1, 0, 0, 0, 0]), sem(dia(15), dia(9), 'R1-D', 'Carrusel planta real', R1, 'PAUSED', [40.4, 3555, 4, 2, 1, 1, 0, 0, 0]),
        ],
        aprendizajes: [
          { fecha: dia(2), tipo: 'semana', estado: 'recomendacion', titulo: 'EJEMPLO · Semana 2: "Tu marca" trae los leads buenos', texto: 'Texto de ejemplo. Aquí el reporte de cada lunes escribe qué pasó en la semana y qué recomienda. Nunca cambia campañas.', fuente: 'muestra' },
          { fecha: dia(9), tipo: 'ronda', estado: 'confirmado', titulo: 'EJEMPLO · Cierre de la ronda 1', texto: 'Texto de ejemplo. Al cerrar cada ronda se anota qué anuncio ganó, por qué y qué se prueba después.', fuente: 'muestra' },
          { fecha: dia(12), tipo: 'regla', estado: 'confirmado', titulo: 'EJEMPLO · ManyChat con frase exacta, nunca "contiene"', texto: 'Texto de ejemplo. Las reglas confirmadas con datos propios se quedan aquí para siempre.', fuente: 'muestra' },
          { fecha: dia(5), tipo: 'hipotesis', estado: 'pendiente', titulo: 'EJEMPLO · ¿Un video de la planta baja el costo por Meet?', texto: 'Texto de ejemplo. Lo que falta probar, con cómo se va a medir.', fuente: 'muestra' },
          { fecha: dia(1), tipo: 'competencia', estado: 'confirmado', titulo: 'EJEMPLO · Qué anuncia la competencia', texto: 'Texto de ejemplo. Aquí queda el informe de la Biblioteca de Anuncios de cada ronda.', fuente: 'muestra' },
        ],
      })
    },
    async webLeads() {
      const p = perfil()
      if (!p || !(admin() || p.ve_leads)) return []
      return copia(db.web)
    },
    async cambiarWebLead(id, cambios) {
      const p = perfil()
      if (!p || !(admin() || p.ve_leads)) no('No tienes permiso para ver leads')
      const x = db.web.find((l) => l.id === id)
      if (!x) no('Ese lead ya no está')
      Object.assign(x, { estatus: cambios.estatus ?? x.estatus, notas: cambios.notas ?? x.notas, actualizada: ahora() })
      anota('cambió', 'website_leads', id, cambios)
    },
    async borrarWebLead(id) {
      if (!admin()) no('Solo el admin borra')
      db.web = db.web.filter((x) => x.id !== id)
      anota('borró', 'website_leads', id)
    },
    async contenidos() {
      const p = perfil()
      if (!p) return []
      return copia(
        db.contenidos
          .filter((c) => veo('parrilla', c.empresa_id))
          .map((c) => ({ ...c, archivos: db.archivos.filter((a) => a.tipo === 'contenido' && a.contenido_id === c.id) })),
      )
    },
    async guardarContenido({ id, ...c }) {
      if (!equipo() || !veo('parrilla', c.empresa_id)) no('Solo tu equipo llena la parrilla')
      if (c.plan_clave && !db.plan.some((p) => p.clave === c.plan_clave && p.marca === marcaDe(c.empresa_id) && enMes(p, c.fecha.slice(0, 8) + '01'))) no('Eso no está en lo que se espera de esa marca en ese mes')
      if (id) {
        const x = db.contenidos.find((v) => v.id === id)
        Object.assign(x, c, { actualizada: ahora() })
        anota('cambió', 'contenidos', id)
        return copia(x)
      }
      const x = { id: uid(), enlace: '', texto: '', hora: null, estado: 'borrador', enviado: null, ...c, creado_por: yo, creada: ahora(), actualizada: ahora() }
      db.contenidos.push(x)
      anota('creó', 'contenidos', x.id)
      return copia(x)
    },
    async borrarContenido(id) {
      if (!admin()) no('Solo el admin borra')
      db.contenidos = db.contenidos.filter((c) => c.id !== id)
      db.archivos = db.archivos.filter((a) => a.contenido_id !== id)
      anota('borró', 'contenidos', id)
    },
    async subirMaterial(contenido, file) {
      await espera(300)
      if (!equipo() || !veo('parrilla', contenido.empresa_id)) no('Solo tu equipo sube material')
      nuevoArchivo({ tipo: 'contenido', contenido_id: contenido.id, empresa_id: contenido.empresa_id, nombre: file.name }, file)
    },
    async subirCatalogo({ empresa_id, file, anterior_id }) {
      await espera(400)
      if (!equipo() || !veo('catalogos', empresa_id)) no('Solo el equipo sube catálogos')
      nuevoArchivo({ tipo: 'catalogo', empresa_id, anterior_id, nombre: file.name }, file)
    },
    async url(a) {
      const real = db.archivos.find((x) => x.id === a.id)
      if (!real || !veoArchivo(real)) no('No puedes ver ese archivo')
      const blob = blobs.get(real.ruta)
      if (!blob) no('El archivo no está')
      return URL.createObjectURL(blob)
    },
    async correo(a) {
      await espera(600)
      const real = db.archivos.find((x) => x.id === a.id)
      if (!real || !veoArchivo(real)) no('No puedes ver ese archivo')
      anota('envió por correo', 'archivos', a.id)
      return { para: `${perfil().correo} (en la muestra no sale correo de verdad)` }
    },
    async transcribir() {
      await espera(500)
      return 'Resumen de hoy'
    },
    async correoVarios(ids) {
      await espera(800)
      for (const id of ids) {
        const real = db.archivos.find((x) => x.id === id)
        if (!real || !veoArchivo(real)) no('No puedes ver alguno de esos archivos')
        anota('envió por correo', 'archivos', id)
      }
      return { para: `${perfil().correo} (en la muestra no sale correo de verdad)`, n: ids.length }
    },
    anotar(accion, id) {
      anota(accion, 'archivos', id)
    },
    async usuarios() {
      if (!admin()) return []
      return copia(db.perfiles)
    },
    async crearUsuario({ usuario, correo, clave, mandar = true, ...datos }) {
      await espera(400)
      if (!admin()) no('Solo el admin crea usuarios')
      usuario = libre(usuario || datos.nombre)
      correo = correoOpcional(correo)
      clave = String(clave ?? '').trim()
      if (clave.length < CLAVE_MINIMA) no(`La contraseña necesita al menos ${CLAVE_MINIMA} caracteres`)
      if (datos.rol === 'admin') no('Solo el administrador principal nombra administradores')
      const p = { id: uid(), usuario, correo, activo: true, clave_temporal: true, ...datos }
      db.perfiles.push(p)
      PERSONAS.push({ id: p.id, nombre: p.nombre, correo, rol: p.rol, explica: `Creado por ti (${p.rol})` })
      anota('creó', 'perfiles', p.id, { nombre: p.nombre })
      return { usuario, clave, para: correo, enviado: Boolean(mandar && correo), aviso: '' }
    },
    async cambiarUsuario(id, datos) {
      if (!admin()) no('Solo el admin cambia usuarios')
      const p = db.perfiles.find((x) => x.id === id)
      if (p.dueno && id !== yo) no('El acceso del administrador principal solo lo cambia él')
      if (p.eliminado) no('Ese usuario ya fue eliminado')
      if ('dueno' in datos && datos.dueno !== p.dueno) no('El administrador principal solo se cambia directo en Supabase')
      if (datos.rol === 'admin' && p.rol !== 'admin' && !perfil().dueno) no('Solo el administrador principal nombra administradores')
      if (('correo' in datos && datos.correo !== p.correo) || ('usuario' in datos && datos.usuario !== p.usuario)) no('El usuario y el correo se cambian en Usuarios → Editar')
      if (id === yo && (datos.rol && datos.rol !== p.rol || datos.activo === false)) no('No te puedes quitar tu propio acceso de admin')
      Object.assign(p, datos)
      anota('cambió', 'perfiles', id, { nombre: p.nombre })
    },
    async cambiarClave(id, clave, mandar = true) {
      await espera(300)
      const p = alguien(id)
      clave = String(clave ?? '').trim()
      if (clave.length < CLAVE_MINIMA) no(`La contraseña necesita al menos ${CLAVE_MINIMA} caracteres`)
      if (!p.usuario) no('Primero ponle un usuario en Editar')
      p.clave_temporal = true
      return { usuario: p.usuario, clave, para: p.correo, enviado: Boolean(mandar && p.correo), aviso: '' }
    },
    async eliminarUsuario(id) {
      await espera(300)
      if (!perfil()?.dueno) no('Solo el administrador principal elimina usuarios')
      const p = alguien(id)
      if (p.eliminado) no('Ese usuario ya no existe')
      const conHistoria =
        db.tareas.some((t) => t.cliente_id === id || t.creada_por === id) ||
        db.correcciones.some((c) => c.pedida_por === id) ||
        db.notas.some((n) => n.autor === id) ||
        db.archivos.some((a) => a.subido_por === id)
      const i = PERSONAS.findIndex((x) => x.id === id)
      if (i >= 0) PERSONAS.splice(i, 1)
      anota('borró', 'perfiles', id, { nombre: p.nombre })
      if (!conHistoria) {
        db.perfiles.splice(db.perfiles.indexOf(p), 1)
        return { borrado: true }
      }
      Object.assign(p, { activo: false, eliminado: true, usuario: null, correo: '', clave_temporal: false })
      return { borrado: false }
    },
    async cambiarAcceso(id, { usuario, correo, clave, mandar = true }) {
      await espera(300)
      const p = alguien(id)
      usuario = libre(usuario, id)
      correo = correoOpcional(correo)
      clave = String(clave ?? '').trim()
      if (clave && clave.length < CLAVE_MINIMA) no(`La contraseña necesita al menos ${CLAVE_MINIMA} caracteres`)
      if (!p.usuario && !clave) no('Para darle su usuario ponle también una contraseña')
      const antes = p.correo
      if (usuario !== p.usuario || correo !== p.correo) {
        anota('cambió', 'perfiles', id, { usuario: [p.usuario, usuario], correo: [p.correo, correo] })
        Object.assign(p, { usuario, correo })
        const persona = PERSONAS.find((x) => x.id === id)
        if (persona) persona.correo = correo
      }
      if (!clave) return { usuario, para: correo, enviado: false }
      p.clave_temporal = true
      return { usuario, clave, para: correo, enviado: Boolean(mandar && correo), aviso: '', motivo: correo !== antes ? 'correo' : 'clave' }
    },
    async cambiarMiClave(clave) {
      await espera(300)
      if (String(clave ?? '').trim().length < CLAVE_MINIMA) no(`La contraseña necesita al menos ${CLAVE_MINIMA} caracteres`)
      perfil().clave_temporal = false
    },
    async cambiarEmpresa(id, { activa }) {
      if (!admin()) no('Solo el admin')
      db.empresas.find((e) => e.id === id).activa = activa
      anota('cambió', 'empresas', id, { activa: [!activa, activa] })
    },
    // Ultron dentro del Centro de trabajo (en la muestra contesta aquí; en el
    // sistema real, el cerebro). Solo cosas del Centro de trabajo, con los
    // permisos de quien pregunta; nunca borra ni cambia nada.
    async ultron(texto) {
      await espera(800 + Math.random() * 600)
      const p = perfil()
      if (!p || !(p.ultron || admin())) no('Ultron solo atiende a la dirección')
      const q = sinTilde(texto).toLowerCase()
      const mias = db.tareas.filter(veoTarea)
      const hoy = new Date().toISOString().slice(0, 10)
      const emp = (id) => db.empresas.find((e) => e.id === id)?.nombre ?? id
      const empresaDe = (t) =>
        /semago/.test(t) ? 'mi-semago' : /cheese|queso|quesillo|cuajada|crema/.test(t) ? 'abuelito-cheese' : /meat|carne|chorizo|longaniza/.test(t) ? 'abuelito-meat' : /corn|pupusa|tortilla|tamal|maiz/.test(t) ? 'abuelito-corn' : null
      if (/borra|elimina|quita|cambia|modifica|edita|mueve el estatus/.test(q)) {
        return { texto: 'Desde el Centro de trabajo no borro ni cambio nada. Si algo cambió en una tarea, puedo **agregarle instrucciones nuevas** (quedan con fecha). Lo demás lo ve tu equipo.' }
      }
      if (/ana sofi|vivian|empleado|whatsapp|llama|ia de |otras ia/.test(q)) {
        return { texto: 'Eso no lo manejo desde aquí: en el Centro de trabajo solo veo tareas, biblioteca y catálogos. Pídemelo por **Telegram** o en mi **consola** y lo hago.' }
      }
      const crear = q.match(/crea(?:r)?(?: una)? tarea[:,]?\s*(.*)$/)
      if (crear) {
        const titulo = texto.slice(texto.length - crear[1].length).trim()
        if (!titulo) return { texto: 'Claro. Dime qué necesitas y para qué empresa, por ejemplo: “Crea una tarea: label de tamales de elote para Abuelito Corn”.' }
        const limpio = titulo.replace(/\s+para\s+(abuelito\s+\w+|mi semago)\s*$/i, '').trim()
        const e = empresaDe(q)
        const opciones = e ? [e] : db.empresas.filter((x) => x.activa && veo('tareas', x.id)).map((x) => x.id)
        return {
          texto: e ? `Te preparo la tarea **“${limpio}”** para **${emp(e)}**. ¿La registro?` : `¿Para qué empresa es **“${limpio}”**?`,
          acciones: opciones.map((id) => ({ etiqueta: e ? '✓ Sí, regístrala' : emp(id), crear: { empresa_id: id, titulo: limpio } })),
        }
      }
      const agregar = q.match(/agrega(?:r|le)?.*(?:tarea|folio)\s*#?(\d+)[:,]?\s*(.*)$/)
      if (agregar) {
        const t = mias.find((x) => String(x.folio) === agregar[1])
        if (!t) return { texto: `No encuentro la tarea #${agregar[1]} entre las tuyas.` }
        if (t.estatus === 'aprobada') return { texto: `La #${t.folio} ya está aprobada; ya no se le agrega nada.` }
        const nota = texto.slice(texto.length - agregar[2].length).trim()
        if (!nota) return { texto: `¿Qué instrucciones le agrego a la #${t.folio} ${t.titulo}?` }
        return { texto: `Le agrego a la **#${t.folio} ${t.titulo}**: “${nota}”. ¿Confirmas?`, acciones: [{ etiqueta: '✓ Sí, agrégalo', nota: { tarea_id: t.id, texto: nota } }] }
      }
      if (/atras|retras|tarde|venc/.test(q)) {
        const tarde = mias.filter((t) => t.compromiso && t.compromiso < hoy && !['entregada', 'aprobada'].includes(t.estatus))
        if (!tarde.length) return { texto: 'Nada atrasado. Todo lo que tiene fecha compromiso va a tiempo.' }
        return { texto: `Hay **${tarde.length}** atrasada${tarde.length === 1 ? '' : 's'}:\n${tarde.map((t) => `• #${t.folio} ${t.titulo} (${emp(t.empresa_id)}), compromiso ${t.compromiso}`).join('\n')}` }
      }
      if (/revis/.test(q)) {
        const rev = mias.filter((t) => t.estatus === 'entregada')
        return { texto: rev.length ? `Para revisar:\n${rev.map((t) => `• #${t.folio} ${t.titulo}`).join('\n')}` : 'No tienes nada pendiente de revisar.' }
      }
      if (/catalogo/.test(q)) {
        const cats = db.archivos.filter((a) => a.tipo === 'catalogo' && a.vigente && veoArchivo(a))
        const e = empresaDe(q)
        const cual = cats.find((a) => a.empresa_id === e) ?? cats[0]
        if (!cual) return { texto: 'No encontré un catálogo que puedas ver.' }
        return { texto: `Aquí está: **${cual.nombre}**. ¿Te lo mando a tu correo?`, acciones: [{ etiqueta: '✉️ A mi correo', archivo: cual.id }, { etiqueta: 'Ver', archivo: cual.id, ver: true }] }
      }
      if (/label|etiqueta|logo|pdf|archivo|manda/.test(q)) {
        const palabras = q.split(/\s+/).filter((w) => w.length > 3 && !/manda|mandame|label|labels|etiqueta|archivo|pdf/.test(w))
        const hallados = db.archivos.filter((a) => a.tipo === 'biblioteca' && a.vigente && veoArchivo(a) && palabras.every((w) => sinTilde(`${a.nombre} ${a.notas}`).toLowerCase().includes(w)))
        if (!hallados.length) return { texto: 'No lo encontré en la biblioteca. Dime el producto o la empresa y lo vuelvo a buscar.' }
        const a = hallados[0]
        return { texto: `Encontré **${a.nombre}** (${emp(a.empresa_id)}).${hallados.length > 1 ? ` Hay ${hallados.length - 1} más parecido${hallados.length > 2 ? 's' : ''}.` : ''}`, acciones: [{ etiqueta: '✉️ A mi correo', archivo: a.id }, { etiqueta: 'Ver', archivo: a.id, ver: true }] }
      }
      if (/resumen|hoy|como va|semana|que hay/.test(q)) {
        const pend = mias.filter((t) => t.estatus !== 'aprobada')
        const rev = mias.filter((t) => t.estatus === 'entregada')
        return {
          texto: `Resumen: **${pend.length}** tareas abiertas, **${rev.length}** esperando tu revisión, ${mias.filter((t) => t.estatus === 'en-correccion').length} en corrección, ${mias.filter((t) => t.urgente && t.estatus !== 'aprobada').length} urgente(s).`,
          acciones: rev.length ? [{ etiqueta: '¿Cuáles reviso?', pregunta: '¿Qué tengo para revisar?' }] : [],
        }
      }
      return { texto: 'Aquí te ayudo con el Centro de trabajo: “Resumen de hoy”, “¿Qué está atrasado?”, “Mándame el label de pupusas de frijol”, “Crea una tarea: …” o “Agrégale a la tarea #4: …”.' }
    },
    // -- la puerta a todo ----------------------------------------------------
    async enlaces() {
      if (!perfil() || vendedora()) return {}
      return copia(db.enlaces)
    },
    async guardarEnlace(clave, url) {
      if (!admin()) no('No tienes permiso para hacer eso')
      if (url && !/^https:\/\//.test(url)) no('El link debe empezar con https://')
      db.enlaces[clave] = url
    },
    async pase(sistema, ruta = '/') {
      await espera(500)
      const p = perfil()
      const a = sistema === 'inventario' ? 'inv_semago' : ruta === '/inventario' ? 'inv_abuelito' : 'abuelito_go'
      if (!tengo(a) && !(sistema === 'abuelito-go' && tengo('abuelito_go'))) no('No tienes ese acceso. Pídeselo a Eduardo.')
      if (sistema === 'abuelito-go' && !p.ag_usuario) no('Tu cuenta de Abuelito GO todavía no está ligada. Pídeselo a Eduardo (Usuarios → Accesos).')
      if (sistema === 'inventario' && !p.inv_correo) no('Tu cuenta del Inventario todavía no está ligada. Pídeselo a Eduardo (Usuarios → Accesos).')
      return { muestra: true, url: sistema === 'inventario' ? db.enlaces.inv_semago : `${db.enlaces.abuelito_go}${ruta}` }
    },
    async mapaAbuelito() {
      await espera(400)
      if (!tengo('mapa')) no('No tienes el acceso al mapa')
      // Clientes de ejemplo alrededor de New Jersey (en el sistema real salen de Abuelito GO).
      const lugares = [
        ['Paterson', 'NJ', 40.916, -74.172, 14], ['Newark', 'NJ', 40.735, -74.172, 12], ['Elizabeth', 'NJ', 40.664, -74.211, 9], ['Passaic', 'NJ', 40.857, -74.128, 8],
        ['Union City', 'NJ', 40.779, -74.024, 8], ['New Brunswick', 'NJ', 40.486, -74.452, 6], ['Trenton', 'NJ', 40.217, -74.743, 5], ['Plainfield', 'NJ', 40.634, -74.407, 5],
        ['Perth Amboy', 'NJ', 40.507, -74.265, 4], ['Vineland', 'NJ', 39.486, -75.026, 3], ['Lakewood', 'NJ', 40.098, -74.218, 3], ['Morristown', 'NJ', 40.797, -74.481, 3],
        ['Bronx', 'NY', 40.845, -73.865, 7], ['Queens', 'NY', 40.728, -73.794, 6], ['Yonkers', 'NY', 40.931, -73.899, 3], ['Brentwood', 'NY', 40.781, -73.246, 3],
        ['Allentown', 'PA', 40.608, -75.49, 5], ['Philadelphia', 'PA', 39.952, -75.165, 4], ['Reading', 'PA', 40.336, -75.927, 2],
        ['Bridgeport', 'CT', 41.187, -73.195, 2], ['Wilmington', 'DE', 39.739, -75.54, 1],
      ]
      let k = 0
      const puntos = []
      const r = (i) => ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1
      for (const [ciudad, estado, lat, lng, n] of lugares) {
        for (let i = 0; i < n; i++) {
          k++
          const tipo = k % 23 === 0 ? 'dejo' : k % 17 === 0 ? 'prospecto' : 'cliente'
          puntos.push({ id: `ag-${k}`, tipo, nombre: `${['Tienda', 'Carnicería', 'Pupusería', 'Supermercado', 'Taquería', 'Panadería'][k % 6]} ${['La Esperanza', 'El Sol', 'San Miguel', 'Guadalupe', 'La Placita', 'El Buen Precio', 'Los Primos'][k % 7]}`, ciudad, estado, lat: lat + (r(k) - 0.5) * 0.08, lng: lng + (r(k + 99) - 0.5) * 0.1 })
        }
      }
      return { ok: true, puntos, al: ahora(), muestra: true }
    },
    async mapaPuntos() {
      if (!tengo('mapa')) return []
      return copia(db.puntos)
    },
    async agregarPunto(x) {
      if (!tengo('mapa') || !equipo()) no('No tienes permiso para hacer eso')
      if (!/^[A-Z]{2}$/.test(x.estado || '')) no('El estado va en 2 letras (TX, NJ…)')
      const n = { id: uid(), tipo: 'cliente', ciudad: '', notas: '', lat: null, lng: null, ...x, creado_por: yo, creado: ahora() }
      db.puntos.push(n)
      anota('creó', 'mapa_puntos', n.id, { nombre: n.nombre })
      return copia(n)
    },
    async borrarPunto(id) {
      if (!admin()) no('Solo el administrador borra')
      db.puntos = db.puntos.filter((x) => x.id !== id)
      anota('borró', 'mapa_puntos', id)
    },
    async piezas() {
      return copia(db.piezas.filter(veoPieza).map((x) => ({ ...x, archivos: db.piezas_archivos.filter((a) => a.pieza_id === x.id) })).sort((a, b) => String(b.creada).localeCompare(String(a.creada))))
    },
    async subirPieza({ archivos = [], ...x }) {
      await espera(500)
      if (!suboContenido()) no('No tienes permiso para hacer eso')
      if (!String(x.titulo || '').trim()) no('Ponle un título')
      const n = pieza({ ...x, creada: ahora(), creado_por: yo })
      for (const f of archivos) db.piezas_archivos.push({ id: uid(), pieza_id: n.id, ruta: guardarBlob(f), nombre: f.name, tipo_mime: f.type || '', tamano: f.size })
      anota('creó', 'piezas', n.id, { titulo: n.titulo })
      return copia(n)
    },
    async cambiarPieza(id, cambios) {
      if (!suboContenido()) no('No tienes permiso para hacer eso')
      Object.assign(db.piezas.find((x) => x.id === id), cambios)
      anota('cambió', 'piezas', id, cambios)
    },
    async borrarPieza(x) {
      if (!admin()) no('Solo el administrador borra')
      db.piezas = db.piezas.filter((y) => y.id !== x.id)
      anota('borró', 'piezas', x.id)
    },
    async urlPieza(a) {
      const real = db.piezas_archivos.find((x) => x.id === a.id)
      const x = real && db.piezas.find((y) => y.id === real.pieza_id)
      if (!x || !veoPieza(x)) no('No puedes ver ese archivo')
      return URL.createObjectURL(blobs.get(real.ruta))
    },
    anotarUso(pieza_id, accion) {
      const x = db.piezas.find((y) => y.id === pieza_id)
      if (x && veoPieza(x)) db.usos.unshift({ id: db.usos.length + 1, pieza_id, quien: yo, accion, cuando: ahora() })
    },
    anotarEntrada() {
      if (perfil()) db.entradas.unshift({ id: db.entradas.length + 1, quien: yo, cuando: ahora() })
    },
    async pedidosContenido() {
      if (!perfil()) return []
      return copia(db.pedidos.filter((x) => x.pedido_por === yo || suboContenido() || tengo('vendedoras')))
    },
    async pedirContenido({ empresa_id = null, tipo, que, para_cuando }) {
      await espera(400)
      if (!vendedora()) no('Solo las vendedoras piden contenido aquí')
      if (String(que || '').trim().length < 3) no('Escribe qué necesitas')
      const n = { id: uid(), pedido_por: yo, empresa_id, tipo: tipo || 'otro', que: que.trim(), para_cuando: String(para_cuando || '').trim(), estado: 'pedido', respuesta: '', pieza_id: null, creado: ahora(), actualizado: ahora() }
      db.pedidos.unshift(n)
      return copia(n)
    },
    async moverPedido(id, cambios) {
      if (!suboContenido()) no('No tienes permiso para hacer eso')
      const x = db.pedidos.find((y) => y.id === id)
      for (const k of ['estado', 'respuesta', 'pieza_id']) if (k in cambios) x[k] = cambios[k]
      x.actualizado = ahora()
    },
    async ranking() {
      if (!tengo('vendedoras')) return []
      return db.perfiles
        .filter((p) => p.rol === 'vendedora' && !p.eliminado)
        .map((p) => {
          const u = db.usos.filter((x) => x.quien === p.id)
          const n = (a) => u.filter((x) => x.accion === a).length
          return { id: p.id, nombre: p.nombre, activo: p.activo, ultimo_acceso: db.entradas.find((e) => e.quien === p.id)?.cuando ?? null, vio: n('vio'), descargo: n('descargo'), compartio: n('compartio'), copio: n('copio'), sirvio: n('sirvio'), no_sirvio: n('no_sirvio'), pedidos: db.pedidos.filter((x) => x.pedido_por === p.id).length, ultima_accion: u.map((x) => x.cuando).sort().at(-1) ?? null }
        })
    },
    async usos() {
      if (!perfil()) return []
      return copia(db.usos.filter((x) => x.quien === yo || tengo('vendedoras')).sort((a, b) => String(b.cuando).localeCompare(String(a.cuando))).slice(0, 500))
    },
    async mesasFiesta() {
      if (!perfil() || vendedora()) return null
      db.mesasF ??= { mesas: 17, sillas: 8, nombres: { 1: 'Dueños' }, fijos: {} }
      return copia(db.mesasF)
    },
    async fijarMesas(lista) {
      if (!(admin() || tengo('mesas'))) no('No tienes permiso para hacer eso')
      db.mesasF ??= { mesas: 17, sillas: 8, nombres: {}, fijos: {} }
      for (const x of lista) {
        if (x.mesa) db.mesasF.fijos[x.asistente_id] = x.mesa
        else delete db.mesasF.fijos[x.asistente_id]
      }
    },
    async quitarTodasLasMesas() {
      if (!(admin() || tengo('mesas'))) no('No tienes permiso para hacer eso')
      db.mesasF.fijos = {}
    },
    async ajustesMesas({ mesas, sillas }) {
      if (!(admin() || tengo('mesas'))) no('No tienes permiso para hacer eso')
      Object.assign(db.mesasF, { mesas, sillas })
    },
    async nombrarMesa(numero, nombre) {
      if (!(admin() || tengo('mesas'))) no('No tienes permiso para hacer eso')
      db.mesasF.nombres[numero] = String(nombre || '').trim().slice(0, 40)
    },
    // 🏷️ Etiquetas (muestra: tres empresas de ejemplo; una prueba puede poner las de verdad en window.__etiquetasMuestra).
    async etiquetas() {
      if (!perfil() || !(tengo('etiquetas') || tengo('etiquetas_editar'))) return []
      db.etiquetas ??= copia(globalThis.__etiquetasMuestra ?? ETIQUETAS_EJEMPLO).map((d, i) => ({ id: d.id, nombre: d.nombre, tipo: d.tipo, datos: d, version: 1, actualizado: new Date(Date.now() - (i + 1) * 3600e3 * 7).toISOString(), quien: 'Ana Sofi', origen: 'cerebro', borrado: false }))
      return copia(db.etiquetas)
    },
    async inventarioPersonas(d) {
      await espera(200)
      if (!admin()) no('Solo el administrador')
      db.inv ??= [
        { id: 'i-admin', nombre: 'Eduardo Ramos', cargo: 'Administrador', rol: 'admin', activo: true, etiquetas: 'no', con_codigo: false },
        { id: 'i-senen', nombre: 'Senén', cargo: 'Dueño', rol: 'dueno', activo: true, etiquetas: 'ver', con_codigo: true },
        { id: 'i-karla', nombre: 'Karla', cargo: 'Secretaria · compras', rol: 'compras', activo: true, etiquetas: 'no', con_codigo: false },
        { id: 'i-alfred', nombre: 'Alfred', cargo: 'Encargado de etiquetas', rol: 'almacen', activo: true, etiquetas: 'editar', con_codigo: true },
      ]
      const p = db.inv.find((x) => x.id === d.id)
      if (d.accion === 'lista') return { ok: true, personas: copia(db.inv) }
      if (d.accion === 'sugerir') return { ok: true, codigo: String(Math.floor(200000 + Math.random() * 700000)) }
      if (d.accion === 'crear') db.inv.push({ id: uid(), nombre: d.nombre, cargo: d.cargo, rol: d.rol, activo: true, etiquetas: d.etiquetas, con_codigo: true })
      if (d.accion === 'guardar') Object.assign(p, { nombre: d.nombre, cargo: d.cargo, rol: d.rol, etiquetas: d.etiquetas, activo: d.activo })
      if (d.accion === 'codigo') p.con_codigo = true
      if (d.accion === 'quitar-codigo') p.con_codigo = false
      return { ok: true }
    },
    // 🔢 UPCs Generator (muestra): lo mismo que hace la base de verdad.
    async upcs() {
      if (!perfil() || !(admin() || tengo('etiquetas') || tengo('etiquetas_editar'))) return { upcs: [], empresas: [] }
      await this.etiquetas()
      db.upcs ??= []
      db.upcEmpresas ??= [{ set_id: 'mi-semago', prefijo: '000000', siguiente: 103, paso: 1, interno: false }]
      for (const s of db.etiquetas) if (s.tipo === 'gs1' && !s.borrado) for (const p of s.datos.productos) if (/^\d{12}$/.test(p.upc || '') && !db.upcs.some((u) => u.upc === p.upc)) db.upcs.push({ upc: p.upc, set_id: s.id, nombre: [p.brand, p.name1, p.name2, p.pack].filter(Boolean).join(' ').toUpperCase(), code: p.code, origen: 'etiqueta', anulado: false, quien: s.quien || 'Etiquetas', creado: s.actualizado, cambiado: null, cambio_quien: '' })
      return copia({ upcs: [...db.upcs].sort((a, b) => a.upc.localeCompare(b.upc)), empresas: db.upcEmpresas })
    },
    async generarUpc(set_id, nombre, code = '') {
      await espera(250)
      if (!(admin() || tengo('etiquetas_editar'))) no('No tienes permiso para generar UPC')
      const n = String(nombre || '').replace(/\s+/g, ' ').trim().toUpperCase()
      if (n.length < 2) no('Escribe primero el nombre del producto')
      await this.upcs()
      const e = db.upcEmpresas.find((x) => x.set_id === set_id)
      if (!e) no('Esta empresa todavía no tiene su numeración de UPC. Pídele a la oficina que la ponga en UPCs Generator.')
      const enUso = new Set(db.etiquetas.flatMap((s) => (s.borrado ? [] : s.datos.productos.map((p) => p.upc))))
      const libre = db.upcs.find((u) => u.set_id === set_id && u.origen === 'generado' && !u.anulado && u.nombre === n && !enUso.has(u.upc))
      if (libre) return copia(libre)
      const digito = (d) => String((10 - ([...d].reduce((a, ch, i) => a + Number(ch) * (i % 2 ? 1 : 3), 0) % 10)) % 10)
      let upc
      do {
        const cuerpo = e.prefijo + String(e.siguiente).padStart(11 - e.prefijo.length, '0')
        if (cuerpo.length > 11) no('Se acabaron los números de ese prefijo. Avísale a la oficina.')
        upc = cuerpo + digito(cuerpo)
        e.siguiente += e.paso
      } while (db.upcs.some((u) => u.upc === upc))
      const fila = { upc, set_id, nombre: n, code: String(code || '').toUpperCase(), origen: 'generado', anulado: false, quien: perfil().nombre, creado: ahora(), cambiado: null, cambio_quien: '' }
      db.upcs.push(fila)
      return copia(fila)
    },
    async guardarUpcEmpresa(set_id, { prefijo, siguiente, paso, interno }) {
      await espera(200)
      if (!(admin() || tengo('upc_admin'))) no('No tienes permiso para hacer eso')
      await this.upcs()
      const e = db.upcEmpresas.find((x) => x.set_id === set_id)
      if (e) Object.assign(e, { prefijo, siguiente, paso, interno: Boolean(interno) })
      else db.upcEmpresas.push({ set_id, prefijo, siguiente, paso, interno: Boolean(interno) })
    },
    async cambiarUpc(upc, cambios) {
      await espera(200)
      if (!(admin() || tengo('upc_admin'))) no('No tienes permiso para cambiar un UPC')
      Object.assign(db.upcs.find((u) => u.upc === upc), cambios, { cambiado: ahora(), cambio_quien: perfil().nombre })
    },
    async cargarEtiquetas() {
      return { ok: true, cargadas: 0, productos: 0 }
    },
    async guardarEtiquetas(set, datos, que = '') {
      await espera(300)
      if (!(admin() || tengo('etiquetas_editar'))) no('No tienes permiso para hacer eso')
      db.etiquetas ??= []
      if (!set) {
        if (db.etiquetas.some((x) => x.id === datos.id)) no('Ya existe una empresa con ese nombre')
        db.etiquetas.push({ id: datos.id, nombre: datos.nombre, tipo: datos.tipo, datos: copia(datos), version: 1, actualizado: ahora(), quien: perfil().nombre, que, origen: 'crm', borrado: false })
        return
      }
      const x = db.etiquetas.find((y) => y.id === set.id)
      if (x.version !== set.version) no('Alguien más cambió esta empresa hace un momento. Toca ↻ Actualizar y vuelve a intentarlo.')
      Object.assign(x, { datos: copia(datos), nombre: datos.nombre, version: x.version + 1, actualizado: ahora(), quien: perfil().nombre, que, origen: 'crm' })
    },
    // 🖨️ En la muestra no hay impresora: el "cerebro" de mentira la marca enviada en un momento.
    async imprimirEtiqueta({ set_id, code, cantidad, fecha, logo = '', por = 'boton' }) {
      await espera(300)
      if (!(admin() || tengo('etiquetas') || tengo('etiquetas_editar'))) no('No tienes permiso para hacer eso')
      const s = (db.etiquetas ?? []).find((x) => x.id === set_id && !x.borrado)
      if (!s?.datos.productos.some((p) => p.code === code)) no('Ese producto ya no está en las etiquetas')
      if (!(cantidad >= 1 && cantidad <= 500)) no('La cantidad va de 1 a 500')
      db.impresiones ??= []
      const x = { id: db.impresiones.length + 1, set_id, code, cantidad, fecha, logo, por, quien: perfil().nombre, estado: 'pendiente', nota: '' }
      db.impresiones.push(x)
      setTimeout(() => (x.estado = 'enviada'), 1500)
      return { id: x.id, estado: x.estado, nota: '' }
    },
    async impresionEtiqueta(id) {
      const x = (db.impresiones ?? []).find((y) => y.id === id)
      return { id, estado: x?.estado ?? 'error', nota: x?.nota ?? '' }
    },
    async cerebroEtiquetas() {
      return new Date().toISOString()
    },
    async claveGrupoEtiquetas() {
      if (!admin()) no('Solo el administrador')
      return (db.claveEtiquetas ??= 'ejemplo0clave0de0muestra0123456789abcdef')
    },
    async cambiarClaveGrupoEtiquetas() {
      db.claveEtiquetas = Math.random().toString(16).slice(2) + Math.random().toString(16).slice(2)
    },
    async verComo(id) {
      if (!dueno()) no('Solo el administrador principal')
      const p = db.perfiles.find((x) => x.id === id)
      if (!p || !p.activo) no('Esa persona tiene el acceso apagado')
      return { muestra: true, nombre: p.nombre }
    },
    async bitacora() {
      if (!admin()) return []
      return copia(db.bitacora.slice(0, 300))
    },
  }
}
