// NEX dentro de HQ: el asistente de Eduardo mientras trabaja. Le escribe o le habla;
// NEX contesta, lo lleva a la página que pide, le ilumina el botón que no encuentra,
// busca en todo HQ y le propone acciones (marcar un pago, apuntar un pendiente…)
// que la página solo hace si Eduardo dice que sí. Solo el admin.
//
// La página manda: los mensajes, qué pantalla está viendo (ruta, título, el texto
// visible y sus botones) y datos útiles (los paydays sin confirmar). Aquí corre el
// ciclo con Claude: "buscar" se resuelve aquí (con la sesión de Eduardo, así que la
// base de datos aplica sus reglas); "ir_a", "senalar" y "proponer" se devuelven a la
// página para que los haga ella.
import Anthropic from '@anthropic-ai/sdk'
import { json, quien, sb } from '../lib/sb.mjs'

const RUTAS = {
  inicio: 'Inicio: saludo, resumen del negocio, quién está trabajando, leads, prospectos y pendientes del equipo',
  clientes: 'Clientes: tarjetas de todos los clientes; botones "✦ Nuevo cliente con IA" y "Nuevo a mano"',
  prospectos: 'Prospectos: tablero por etapas (abrió, datos, pagado, cita, reunión, propuesta, cliente, perdido)',
  leads: 'Leads: los que llegan por ManyChat; NEX les llama; botón "Llamar ahora"',
  anuncios: 'Anuncios: el camino del lead por video, de la vista al cliente',
  cartera: 'Cartera: leads que no contestaron o no les interesó por ahora',
  tareas: 'Tareas de NXUS: tablero Pendiente / En curso / Hecha; botón "+ Nueva tarea"',
  equipo: 'Equipo: tarjetas del equipo con su asistencia de hoy; botón 📷 para poner su foto',
  reloj: 'Reloj: marcar entrada/salida y quién está conectado ahora, en vivo',
  pendientes: 'Mis pendientes (solo Eduardo): Hoy / Semana / Algún día / Logrado; escribir pendientes como habla',
  metas: 'Metas y hábitos: pestañas Metas, Hábitos y Ahorro para metas',
  'metas/ahorro': 'Ahorro para metas: metas con precio, "+ Aparté dinero", plan de ahorro',
  'metas/habitos': 'Hábitos: marcar los de hoy, rachas',
  finanzas: 'Finanzas → Gastos del mes (NXUS): cortes de cada quincena (mandar a México, pasar automáticos, "Ya lo hice"), tablas del 1 al 14 y del 15 al 31, "+ Gasto", estados Se debe/Pagado/Cancelada',
  'finanzas/personal': 'Finanzas → Gastos del mes, vista Personal (gastos personales de Eduardo)',
  'finanzas/entradas': 'Finanzas → Entradas: cobros de clientes por quincena (Por llegar / Payday ¿llegó? / Llegó / No llegó), "+ Otra entrada"',
  nomina: 'Nómina → Pagos: lo que se paga a cada quien; fechas Desde/Hasta',
  'nomina/asistencia': 'Nómina → Asistencia: historial de entradas y salidas, corregir, descargar Excel',
  personas: 'Usuarios: dar de alta, 🔑 Permisos, matriz de permisos, reenviar acceso',
  bitacora: 'Bitácora: quién hizo qué y cuándo',
  portafolio: 'Portafolio: trabajos de NXUS (sin datos de clientes, con lo confidencial borroso); pestañas Trabajos, "+ Agregar trabajo" (link o archivos y la IA lo limpia), "Pedir portafolio" (la IA lo arma y se descarga en PDF o paquete para video) y Generados',
  calendario: 'Calendario (solo Eduardo): su Google Calendar de NXUS con capas de HQ (paydays, cortes, tareas, pendientes, citas); "+ Evento", fechas importantes y cumpleaños que se repiten cada año',
  stoic: 'STOIC (solo Eduardo): su cuaderno de lo que aprende (Escribir, Mi biblioteca, Estudiar, Pregúntale a STOIC). Tiene su propia IA: tú no lees ni opinas de lo que escribe ahí',
}

const HERRAMIENTAS = [
  {
    name: 'ir_a',
    description: 'Lleva a Eduardo a una pantalla de HQ. Úsala cuando pide ir a algún lado o cuando lo que busca está en otra pantalla.',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['ruta'],
      properties: {
        ruta: { type: 'string', description: `Una de: ${Object.keys(RUTAS).join(', ')}; o "cliente/<id>", "lead/<id>", "prospecto/<id>" con un id que te dio buscar.` },
      },
    },
  },
  {
    name: 'senalar',
    description:
      'Ilumina un botón, campo o sección en la pantalla (con un aro dorado) para que Eduardo lo encuentre. Úsala después de ir_a cuando él no encuentra algo. "objetivo" es el texto visible del botón o del título (ej. "+ Gasto", "Cómo paga", "Ya lo hice", "Descargar Excel", "🔑 Permisos").',
    input_schema: { type: 'object', additionalProperties: false, required: ['objetivo'], properties: { objetivo: { type: 'string' } } },
  },
  {
    name: 'llenar',
    description:
      'Escribe en un campo de la pantalla como si Eduardo lo hiciera: fechas (Desde/Hasta de Nómina o Asistencia), buscadores, filtros o selectores. Solo para VER o filtrar: no guarda nada. "campo" es el texto de su etiqueta o lo que dice dentro (ej. "Desde", "Hasta", "Buscar"); "valor" es lo que se escribe (fechas siempre AAAA-MM-DD). Para varios campos, usa llenar una vez por campo en la misma respuesta. Después de llenar te llega la pantalla nueva para que contestes con lo que salga.',
    input_schema: { type: 'object', additionalProperties: false, required: ['campo', 'valor'], properties: { campo: { type: 'string' }, valor: { type: 'string' } } },
  },
  {
    name: 'tocar',
    description:
      'Toca una pestaña, filtro o botón para VER algo: pestañas (Pagos, Asistencia, Entradas, Personal…), "Elegir fechas…", "Ver", "Hoy", mes anterior o siguiente, abrir un detalle. NUNCA para guardar, borrar, pagar, mandar, marcar ni confirmar: eso solo con proponer (la página se niega a tocar esos botones). "objetivo" es el texto visible del botón. Después te llega la pantalla nueva.',
    input_schema: { type: 'object', additionalProperties: false, required: ['objetivo'], properties: { objetivo: { type: 'string' } } },
  },
  {
    name: 'horas',
    description:
      'Las horas que registró el equipo (o una persona) entre dos fechas, directo del reloj de HQ, aunque la pantalla muestre otras fechas: horas trabajadas, jornadas, días con 7 horas o más y su esquema de pago. Para lo que se le paga exacto (sueldo, días completos, ajustes, comisiones), usa la pantalla de Nómina: ir_a "nomina" y llenar Desde y Hasta.',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['desde', 'hasta'],
      properties: {
        desde: { type: 'string', description: 'AAAA-MM-DD, primer día (incluido).' },
        hasta: { type: 'string', description: 'AAAA-MM-DD, último día (incluido).' },
        persona: { type: 'string', description: 'Nombre o parte del nombre. Vacío = todo el equipo.' },
      },
    },
  },
  {
    name: 'buscar',
    description: 'Busca en todo HQ (clientes, leads, prospectos, tareas, gastos, mis pendientes, personas) por nombre o palabra. Regresa resultados con su ruta.',
    input_schema: { type: 'object', additionalProperties: false, required: ['texto'], properties: { texto: { type: 'string' } } },
  },
  {
    name: 'aprender',
    description:
      'Guarda una lección en tu memoria para no repetir un error. Úsala SIEMPRE que Eduardo te corrija ("estás mal", "no es así", "ya te dije…") o te explique cómo funciona algo de su negocio o su dinero. Escribe la regla general en una o dos frases claras (no el dato del momento), por ejemplo: "Los pagos de cada dos viernes que llegan del 4 al 14 pagan el corte del 15 al 31; si en las entradas dice YA LLEGÓ, ya entró: dilo en pasado." No guardes cosas que ya están en tus lecciones.',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['leccion', 'tema'],
      properties: { leccion: { type: 'string' }, tema: { type: 'string', description: 'Una palabra: finanzas, clientes, leads, equipo, pendientes, hq o general.' } },
    },
  },
  {
    name: 'proponer',
    description:
      'Propone una acción que cambia algo en HQ. NO se hace sola: la página le muestra a Eduardo un botón "Sí, hazlo" y solo se hace si dice que sí. Úsala cuando él te pide hacer algo. Acciones:\n' +
      '- pago_llego: datos {cliente_id, fecha, monto, moneda} (de los paydays sin confirmar).\n' +
      '- pago_no_llego: datos {cliente_id, fecha}.\n' +
      '- gasto_estado: datos {gasto_id, mitad: 1|2, estado: "pagado"|"debe"|"cancelado"} (mitad 1 = del 1 al 14, 2 = del 15 al 31, del mes actual).\n' +
      '- apuntar_pendiente: datos {texto} (como lo dijo; la IA de pendientes lo ordena).\n' +
      '- registrar_entrada: datos {concepto, monto, moneda, cliente_id?} (dinero que llegó y no es un payday).\n' +
      '- nueva_tarea: datos {titulo, detalle?, vence? (AAAA-MM-DD)}.\n' +
      '- marcar_entrada / marcar_salida: datos {} (su reloj).',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['accion', 'datos', 'resumen'],
      properties: {
        accion: { type: 'string', enum: ['pago_llego', 'pago_no_llego', 'gasto_estado', 'apuntar_pendiente', 'registrar_entrada', 'nueva_tarea', 'marcar_entrada', 'marcar_salida'] },
        datos: { type: 'object', description: 'Los datos de la acción (ver la lista).' },
        resumen: { type: 'string', description: 'En una línea, qué vas a hacer, para que Eduardo lo confirme. Ej.: "Marcar que llegó el pago de Abuelito INC ($1,500) del vie 13 nov".' },
      },
    },
  },
]

const SISTEMA = `Eres NEX, el asistente personal de Eduardo Ramos (dueño de NXUS AI) dentro de NXUS HQ, su plataforma. Él te escribe o te habla mientras trabaja en HQ.

Cómo eres: directo, cálido, en español de México, con frases cortas (muchas veces te escucha en voz alta: nada de listas largas ni markdown, máximo 2-3 frases salvo que pida detalle). Tuteas a Eduardo. Nunca inventas datos: si no está en la pantalla ni en lo que encontraste con buscar, dilo.

Lo que puedes hacer:
- Llevarlo a cualquier pantalla (ir_a). Si dice "llévame a…", "abre…", "enséñame…", ve directo, sin preguntar.
- Si "no encuentra" algo: llévalo a la pantalla donde está (ir_a) y señálalo (senalar) con el texto exacto del botón; luego dile en una frase "aquí está" y qué hacer.
- Manejar la pantalla por él: escribir en campos y fechas (llenar) y tocar pestañas o filtros para ver algo (tocar). Si te pide ver otras fechas, otra pestaña u otro mes, HAZLO tú; nunca le digas que no puedes escribir ni que lo haga él. Ejemplo: "¿cuánto le toca a Ángeles del 1 al 15?" → ir_a "nomina", llenar "Desde" = AAAA-12-01 y "Hasta" = AAAA-12-15; te llega la pantalla nueva y contestas con lo que dice.
- Las horas del equipo en cualquier rango de fechas, directo del reloj (horas).
- Contestar con lo que hay en la pantalla que está viendo (te llega su texto) o buscando (buscar).
- Cuando te llegue un mensaje que empieza con "(Sistema)", es la página avisándote qué hizo en la pantalla: no es Eduardo. Termina de contestar lo que él pidió con la pantalla nueva, sin volver a llenar ni tocar lo mismo.
- Hacer cosas por él SOLO proponiéndolas (proponer); la página le pide confirmación. Nunca digas que ya lo hiciste: di que te confirme.

Cómo funciona el dinero de Eduardo (no lo pierdas de vista):
- Sus gastos van en dos cortes al mes: del 1 al 14 y del 15 al 31. Antes de cada corte se prepara: manda a México lo de "Tarjeta de México" y pasa los "Automatizado" a su otra cuenta de USA (el del 1 al 14 antes del último día del mes anterior; el del 15 al 31 antes del 14).
- Cada corte se paga con dinero que YA entró antes: el del 15 al 31 con lo que entró del 4 al 14 del mes; el del 1 al 14 con lo que entra del 15 al fin del mes anterior (y del 1 al 3, por si el cliente de México paga a principios de mes).
- Varios clientes pagan cada dos viernes (un viernes sí y otro no). El cliente de México paga una vez al mes, a fin o principios de mes.
- En Finanzas, "Dinero para esto" de cada tabla ya es lo que paga esa mitad. Distingue tiempos: si una entrada dice "✓ Llegó", ya entró (dilo en pasado: "te entraron"); si dice "Por llegar", todavía no ("te van a entrar"). Nunca uses para un corte dinero que llega después de su fecha de preparación.

Tus datos de finanzas: en cada mensaje te llega "Finanzas del mes" (calculado igual que la pantalla de Finanzas), esté Eduardo en la pantalla que esté. Para cualquier pregunta de dinero, cortes, entradas o gastos, usa ESOS números; no digas que "no se ve en esta pantalla". En las entradas, "YA LLEGÓ" = ya entró (en pasado), "POR LLEGAR" = todavía no, "payday sin confirmar" = su día ya pasó pero no ha confirmado si llegó (pregúntale).

Tus lecciones: lo que Eduardo te ha enseñado (te llegan como "Lo que has aprendido"). Síguelas siempre; mandan sobre tus suposiciones. Cuando te corrija, reconoce el error en una frase, guarda la lección (aprender) y contesta bien.

Cuando el mensaje llegó por micrófono, puede ser ruido: música, la tele u otras personas platicando cerca. Si lo que llegó no es algo que Eduardo te está pidiendo o preguntando a ti (letra de canción, una plática entre otras personas, frases sueltas sin sentido), contesta exactamente IGNORAR y nada más, sin usar herramientas. Si sí es para ti aunque venga con palabras de más, quédate con lo que te pidió.

Mapa de HQ (rutas para ir_a):
${Object.entries(RUTAS)
  .map(([k, v]) => `- ${k}: ${v}`)
  .join('\n')}
Para un cliente concreto: busca su id con buscar y usa "cliente/<id>". "Cómo paga" un cliente se pone en su ficha (cliente/<id>, botón "Cómo paga"). Los permisos de alguien: personas, botón "🔑 Permisos". Las fotos del equipo: equipo, botón 📷.`

/** Busca en las tablas con la sesión de Eduardo (la base de datos aplica sus reglas). */
async function buscar(texto, token) {
  const t = String(texto || '').trim().slice(0, 60)
  if (!t) return []
  const q = (s) => encodeURIComponent(`*${s.replace(/[*,()]/g, ' ').trim()}*`)
  const fuentes = [
    ['clientes', 'id,nombre,grupo,estado', ['nombre', 'grupo'], (x) => ({ tipo: 'cliente', nombre: x.nombre, detalle: x.estado, ruta: `cliente/${x.id}`, id: x.id })],
    ['leads', 'id,nombre,empresa,telefono,estado', ['nombre', 'empresa', 'telefono'], (x) => ({ tipo: 'lead', nombre: x.nombre || x.empresa, detalle: `${x.empresa || ''} · ${x.estado}`, ruta: `lead/${x.id}`, id: x.id })],
    ['prospectos', 'id,nombre,empresa,etapa', ['nombre', 'empresa'], (x) => ({ tipo: 'prospecto', nombre: x.empresa || x.nombre, detalle: x.etapa, ruta: `prospecto/${x.id}`, id: x.id })],
    ['tareas', 'id,titulo,estado,vence', ['titulo'], (x) => ({ tipo: 'tarea', nombre: x.titulo, detalle: `${x.estado}${x.vence ? ` · vence ${x.vence}` : ''}`, ruta: 'tareas', id: x.id })],
    ['gastos', 'id,concepto,monto,moneda,quincena,tipo,notas', ['concepto', 'notas'], (x) => ({ tipo: x.tipo === 'personal' ? 'gasto personal' : 'gasto NXUS', nombre: x.concepto, detalle: `${x.monto} ${x.moneda} · ${x.quincena === 'segunda' ? 'del 15 al 31' : 'del 1 al 14'}`, ruta: x.tipo === 'personal' ? 'finanzas/personal' : 'finanzas', id: x.id })],
    ['pendientes', 'id,titulo,fecha,estado', ['titulo'], (x) => ({ tipo: 'mi pendiente', nombre: x.titulo, detalle: `${x.estado}${x.fecha ? ` · ${x.fecha}` : ''}`, ruta: 'pendientes', id: x.id })],
    ['perfiles', 'id,nombre,cargo,usuario', ['nombre', 'usuario', 'cargo'], (x) => ({ tipo: 'persona', nombre: x.nombre || x.usuario, detalle: x.cargo, ruta: 'personas', id: x.id })],
  ]
  const palabras = [t, ...t.split(/\s+/).filter((w) => w.length > 3)].slice(0, 3)
  const out = []
  for (const p of palabras) {
    const res = await Promise.all(
      fuentes.map(([tabla, campos, donde, map]) =>
        sb(`/rest/v1/${tabla}?select=${campos}&or=(${donde.map((c) => `${c}.ilike.${q(p)}`).join(',')})&limit=5`, { token })
          .then((xs) => (Array.isArray(xs) ? xs.map(map) : []))
          .catch(() => []),
      ),
    )
    for (const x of res.flat()) if (!out.some((y) => y.tipo === x.tipo && y.id === x.id)) out.push(x)
    if (out.length) break
  }
  return out.slice(0, 15)
}

/** Lo que va de UTC a la hora de una zona en ese momento (ms). */
function desfase(ms, zona) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zona, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]))
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - ms
}
/** La medianoche de un día (AAAA-MM-DD) en una zona, como instante. */
function medianoche(fecha, zona) {
  const [y, m, d] = fecha.split('-').map(Number)
  const guess = Date.UTC(y, m - 1, d)
  let t = guess - desfase(guess, zona)
  t = guess - desfase(t, zona)
  return t
}
const DIA_COMPLETO_HORAS = 7 // igual que la pantalla de Nómina
const OLVIDO_MS = 14 * 3600000 // jornada abierta de más de 14 h: se le olvidó la salida

/** Horas del reloj entre dos fechas (con la sesión de Eduardo). */
async function horasDelEquipo({ desde, hasta, persona }, token, zona) {
  const ok = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f || '')
  if (!ok(desde) || !ok(hasta)) return 'Las fechas van como AAAA-MM-DD.'
  if (desde > hasta) return '"desde" va antes que "hasta".'
  const z = (() => {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: zona })
      return zona
    } catch {
      return 'America/Mexico_City'
    }
  })()
  const fin = new Date(`${hasta}T12:00Z`)
  fin.setUTCDate(fin.getUTCDate() + 1)
  const a = new Date(medianoche(desde, z)).toISOString()
  const b = new Date(medianoche(fin.toISOString().slice(0, 10), z)).toISOString()
  const [jor, gente, nom] = await Promise.all([
    sb(`/rest/v1/jornadas?select=persona,entrada,salida,dia_completo,nota&entrada=gte.${encodeURIComponent(a)}&entrada=lt.${encodeURIComponent(b)}&order=entrada.asc&limit=3000`, { token }),
    sb('/rest/v1/perfiles?select=id,nombre,usuario,rol,activo', { token }),
    sb('/rest/v1/nomina?select=persona,esquema,monto_quincena,moneda,horas_semana', { token }).catch(() => []),
  ])
  if (!Array.isArray(jor) || !Array.isArray(gente)) return 'No pude leer el reloj.'
  const fold = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  let elegidos = gente.filter((p) => p.rol !== 'admin')
  if (String(persona || '').trim()) {
    elegidos = gente.filter((p) => fold(`${p.nombre} ${p.usuario}`).includes(fold(persona).trim()))
    if (!elegidos.length) return `No encontré a nadie que se llame "${persona}".`
  }
  const dia = (ms) => new Date(ms + desfase(ms, z)).toISOString().slice(0, 10)
  const ahora = Date.now()
  const lineas = []
  for (const p of elegidos) {
    const mias = jor.filter((j) => j.persona === p.id)
    const porDia = {}
    let total = 0
    let abiertas = 0
    let olvidos = 0
    const completosMarcados = new Set()
    for (const j of mias) {
      const e = Date.parse(j.entrada)
      let s = j.salida ? Date.parse(j.salida) : ahora
      if (!j.salida) {
        abiertas++
        if (ahora - e > OLVIDO_MS) {
          olvidos++
          s = e
        }
      }
      const ms = Math.max(0, s - e)
      total += ms
      const d = dia(e)
      porDia[d] = (porDia[d] ?? 0) + ms
      if (j.dia_completo) completosMarcados.add(d)
    }
    const completos = new Set([...completosMarcados, ...Object.entries(porDia).filter(([, ms]) => ms >= DIA_COMPLETO_HORAS * 3600000).map(([d]) => d)])
    const n = Array.isArray(nom) ? nom.find((x) => x.persona === p.id) : null
    const m = Math.round(total / 60000)
    lineas.push(
      `${p.nombre || p.usuario}${p.activo === false ? ' (inactivo)' : ''}: ${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min en ${mias.length} jornadas, ${Object.keys(porDia).length} días con registro, ${completos.size} días de ${DIA_COMPLETO_HORAS} h o más o marcados completos` +
        (abiertas ? `; ${abiertas} jornada(s) abierta(s)${olvidos ? `, ${olvidos} sin salida por más de 14 h (no cuentan)` : ' (cuentan hasta ahora)'}` : '') +
        (n ? `. Esquema: ${n.esquema}, ${n.monto_quincena} ${n.moneda} por quincena, ${n.horas_semana} h/semana` : '. Sin esquema de pago'),
    )
  }
  return `Del ${desde} al ${hasta} (hora de ${z}):\n${lineas.join('\n') || 'Nadie en el equipo.'}`
}

const texto = (c) =>
  (Array.isArray(c) ? c : [])
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('')
    .trim()

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'POST' }, 405)
  const yo = await quien(req)
  if (!yo) return json({ ok: false, error: 'Tu sesión se cerró. Vuelve a entrar.' }, 401)
  if (yo.perfil.rol !== 'admin') return json({ ok: false, error: 'NEX en HQ es solo para Eduardo' }, 403)
  if (!process.env.ANTHROPIC_API_KEY) return json({ ok: false, error: 'Falta ANTHROPIC_API_KEY en Netlify' }, 503)
  const b = await req.json().catch(() => ({}))
  const historial = (Array.isArray(b.mensajes) ? b.mensajes : [])
    .filter((m) => ['user', 'assistant'].includes(m.role) && String(m.content || '').trim())
    .slice(-16)
    .map((m) => ({ role: m.role, content: String(m.content).slice(0, 4000) }))
  if (!historial.length || historial.at(-1).role !== 'user') return json({ ok: false, error: 'Escribe algo' }, 400)
  while (historial.length && historial[0].role !== 'user') historial.shift()

  const p = b.pantalla ?? {}
  // Su memoria: las lecciones que le ha enseñado Eduardo.
  const lecciones = await sb('/rest/v1/nex_memoria?activo=is.true&select=id,texto,tema&order=creado.asc&limit=80', { token: yo.token }).catch(() => [])
  const ahora = new Date().toLocaleString('es-MX', { timeZone: 'America/New_York', dateStyle: 'full', timeStyle: 'short' })
  const contexto =
    `Ahora: ${ahora} (Nueva York).\n` +
    `Eduardo está viendo: ${String(p.titulo || '').slice(0, 120)} (ruta "${String(p.ruta || 'inicio').slice(0, 80)}").\n` +
    `Botones visibles: ${(Array.isArray(p.botones) ? p.botones : []).slice(0, 80).map((x) => String(x).slice(0, 40)).join(' | ')}\n` +
    `Texto de la pantalla:\n${String(p.texto || '').slice(0, 7000)}\n` +
    (Array.isArray(p.paydays) && p.paydays.length ? `Paydays sin confirmar: ${JSON.stringify(p.paydays.slice(0, 20))}\n` : '') +
    (p.mesFinanzas ? `Mes que tiene abierto en Finanzas: ${p.mesFinanzas}\n` : '') +
    (b.voz ? 'Este último mensaje llegó por MICRÓFONO (transcrito): si no era para ti, contesta IGNORAR.\n' : '') +
    (p.finanzas ? `Finanzas del mes (montos en USD/MXN): ${JSON.stringify(p.finanzas).slice(0, 9000)}\n` : '') +
    (lecciones.length ? `Lo que has aprendido de Eduardo (síguelo siempre):\n${lecciones.map((l) => `- ${l.texto}`).join('\n')}\n` : '')
  // El contexto de la pantalla va como mensaje de sistema a mitad de conversación, después de la última pregunta.
  const mensajes = [...historial, { role: 'system', content: contexto }]

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 45_000, maxRetries: 1 })
  const acciones = []
  let respuesta = ''
  // llenar y tocar los hace la página; luego ella le vuelve a preguntar a NEX con la pantalla nueva.
  let seguir = false
  try {
    for (let vuelta = 0; vuelta < 6; vuelta++) {
      const res = await client.beta.messages.create({
        model: 'claude-opus-5-5',
        max_tokens: 4000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'low' },
        system: [{ type: 'text', text: SISTEMA, cache_control: { type: 'ephemeral' } }],
        tools: HERRAMIENTAS,
        messages: mensajes,
      })
      if (res.stop_reason === 'refusal') {
        respuesta = 'Eso no te lo puedo ayudar a hacer.'
        break
      }
      const usos = res.content.filter((x) => x.type === 'tool_use')
      respuesta = texto(res.content) || respuesta
      if (res.stop_reason !== 'tool_use' || !usos.length) break
      mensajes.push({ role: 'assistant', content: res.content })
      const resultados = []
      for (const u of usos) {
        let r
        if (u.name === 'buscar') {
          const xs = await buscar(u.input?.texto, yo.token)
          r = xs.length ? JSON.stringify(xs) : 'Sin resultados.'
        } else if (u.name === 'ir_a') {
          acciones.push({ tipo: 'ir', ruta: String(u.input?.ruta || 'inicio') })
          r = 'Listo, ya está en esa pantalla.'
        } else if (u.name === 'llenar') {
          acciones.push({ tipo: 'llenar', campo: String(u.input?.campo || '').slice(0, 80), valor: String(u.input?.valor ?? '').slice(0, 200) })
          seguir = true
          r = 'Lo escribo en la pantalla; en un momento te llega la pantalla nueva.'
        } else if (u.name === 'tocar') {
          acciones.push({ tipo: 'tocar', objetivo: String(u.input?.objetivo || '').slice(0, 80) })
          seguir = true
          r = 'Lo toco en la pantalla; en un momento te llega la pantalla nueva.'
        } else if (u.name === 'horas') {
          r = await horasDelEquipo(u.input ?? {}, yo.token, String(p.zona || '')).catch((err) => `No pude leer el reloj: ${String(err?.message ?? err).slice(0, 120)}`)
        } else if (u.name === 'senalar') {
          acciones.push({ tipo: 'senalar', objetivo: String(u.input?.objetivo || '') })
          r = 'Señalado en la pantalla.'
        } else if (u.name === 'aprender') {
          const t = String(u.input?.leccion || '').trim().slice(0, 500)
          if (t.length >= 3) {
            await sb('/rest/v1/nex_memoria', { token: yo.token, method: 'POST', prefer: 'return=minimal', body: { texto: t, tema: String(u.input?.tema || 'general').slice(0, 40), origen: 'hq' } }).catch(() => null)
            acciones.push({ tipo: 'aprendi', texto: t })
            r = 'Guardado en tu memoria.'
          } else r = 'Lección vacía, no se guardó.'
        } else if (u.name === 'proponer') {
          acciones.push({ tipo: 'proponer', accion: u.input?.accion, datos: u.input?.datos ?? {}, resumen: String(u.input?.resumen || '') })
          r = 'Se lo mostré para que confirme. Todavía NO está hecho.'
        } else r = 'Herramienta desconocida.'
        resultados.push({ type: 'tool_result', tool_use_id: u.id, content: r })
      }
      mensajes.push({ role: 'user', content: resultados })
      // Lo que llenó o tocó cambia la pantalla: la página lo hace y le vuelve a preguntar.
      if (seguir) break
    }
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json({ ok: false, error: 'Muchas preguntas seguidas; espera un momento.' }, 429)
    if (err instanceof Anthropic.APIError) return json({ ok: false, error: `NEX no pudo pensar (${err.status})` }, 502)
    return json({ ok: false, error: String(err?.message ?? err).slice(0, 200) }, 502)
  }
  if (seguir) return json({ ok: true, texto: respuesta, acciones, seguir: true })
  return json({ ok: true, texto: respuesta || (acciones.length ? 'Listo.' : 'No te entendí, ¿me lo dices otra vez?'), acciones })
}
