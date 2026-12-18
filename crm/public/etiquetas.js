// 🏷️ Etiquetas Zebra: TODAS las etiquetas de todas las empresas en una sola
// página, ordenadas por empresa y con su dibujo (igual que en la impresora).
//
// · Se actualiza sola: el cerebro (Ana Sofi) sube cada cambio a la tabla
//   etiquetas_sets y esta página la vuelve a leer cada 30 s mientras está abierta.
// · Agregar es fácil: una empresa nueva o un producto nuevo con un formulario
//   que se llena con lo de siempre (código siguiente, días, dirección) y enseña
//   la etiqueta mientras se escribe. Lo guardado baja solo al cerebro.
// · Ver: acceso "etiquetas"; agregar y cambiar: "etiquetas_editar"; quitar: solo
//   el administrador. El grupo de Ana Sofi las ve con un link de solo ver.
//
// La usa la página principal (app.js) y la página del grupo (/etiquetas/).

import { arreglado, camposPara, hacerLogo, hoyEste, idDeNombre, limpiarProducto, opcionesDe, opcionLogo, ordenar, repetidos, sePuedeDibujar, siguienteCodigo, svgEtiqueta, zplEtiqueta } from './etiqueta-dibujo.js'
import * as Zebra from './zebra.js'
import * as Upcs from './upcs.js'

let c // herramientas de quien la usa
const E = { sets: [], cargado: false, error: '', busca: '', tipo: '', fecha: '', reloj: null, ultima: 0, cerebro: null, zebra: { estado: '', texto: '' }, modo: '' }

export function montar(herramientas) {
  c = herramientas
  document.addEventListener('click', alClic)
  document.addEventListener('input', alEscribir)
  document.addEventListener('change', alCambiar)
  document.addEventListener('submit', alImprimir)
  if (c.D) Upcs.montar(c, repintar)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && enPantalla() && cargar(true))
}

const h = (s) => c.h(s)
// La página del grupo (solo ver, sin cuenta) no trae los UPC.
const hayUpcs = () => Boolean(c.D && c.veoEtiquetas?.() && c.administraUpc)
const enPantalla = () => Boolean(document.getElementById('etq'))
const puedoEditar = () => Boolean(c.puedoEditar?.())
const puedoImprimir = () => Boolean(c.puedoImprimir?.())
// El cerebro deja su hora cada minuto: si se vio hace poco, el pedido llega a la Zebra.
const impresoraLista = () => Boolean(E.cerebro) && Date.now() - new Date(E.cerebro).getTime() < 3 * 60e3
const sinAcentos = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const total = () => E.sets.reduce((n, s) => n + (s.datos.productos?.length ?? 0), 0)
const setDe = (id) => E.sets.find((s) => s.id === id)
function haceCuanto(iso) {
  if (!iso) return ''
  const min = Math.round((Date.now() - new Date(iso)) / 60000)
  if (min < 1) return 'ahora'
  if (min < 60) return `hace ${min} min`
  const hrs = Math.round(min / 60)
  if (hrs < 24) return `hace ${hrs} h`
  return `el ${new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}`
}

/** Trae las etiquetas (y repinta si cambió algo). */
export async function cargar(callado = false) {
  try {
    // Quien ve las etiquetas trae, una vez por visita, las empresas guardadas que falten (las nuevas que pidió la oficina).
    if (!E.traidas && puedoImprimir()) {
      E.traidas = true
      await c.D().cargarEtiquetas?.().catch((err) => {
        E.avisoCarga = `No pude agregar las empresas nuevas: ${err.message || err}`
      })
    }
    const [filas, cerebro] = await Promise.all([c.D().etiquetas(), puedoImprimir() ? c.D().cerebroEtiquetas?.().catch(() => null) : null])
    const listaAntes = impresoraLista()
    E.cerebro = cerebro ?? null
    const antes = JSON.stringify(E.sets.map((s) => [s.id, s.version]))
    E.sets = ordenar((filas ?? []).filter((x) => !x.borrado))
    // Las etiquetas que traían la dirección en el nombre se acomodan solas (dirección junto al logo).
    for (const s of E.sets) if (s.tipo === 'gs1' && Array.isArray(s.datos?.productos)) s.datos.productos = s.datos.productos.map(arreglado)
    E.cargado = true
    E.error = ''
    E.ultima = Date.now()
    if (antes !== JSON.stringify(E.sets.map((s) => [s.id, s.version])) || listaAntes !== impresoraLista() || !callado) repintar()
  } catch (err) {
    E.error = err.message || 'No se pudo cargar'
    E.cargado = true
    if (!callado) repintar()
  }
}

/** Mientras la página está abierta, cada 30 s revisa si hay algo nuevo. */
function vigilar() {
  clearInterval(E.reloj)
  E.reloj = setInterval(() => {
    if (!enPantalla()) return clearInterval(E.reloj)
    if (document.visibilityState === 'visible' && document.getElementById('modal')?.hidden !== false) cargar(true)
  }, 30_000)
}

function repintar() {
  const caja = document.getElementById('etq')
  if (!caja) return
  const y = scrollY
  caja.outerHTML = vista()
  scrollTo(0, y)
  despues()
}

function filtrados() {
  const palabras = sinAcentos(E.busca).split(/\s+/).filter(Boolean)
  return E.sets
    .filter((s) => !E.tipo || s.tipo === E.tipo)
    .map((s) => {
      const empresaCoincide = palabras.length && palabras.every((w) => sinAcentos(s.nombre).includes(w))
      const productos = (s.datos.productos ?? []).filter((p) => {
        if (!palabras.length || empresaCoincide) return true
        const hay = sinAcentos(`${s.nombre} ${p.code} ${p.brand ?? ''} ${p.name1} ${p.name2 ?? ''} ${p.english ?? ''} ${p.pack ?? ''} ${p.upc ?? ''} ${(p.lineas ?? []).join(' ')}`)
        return palabras.every((w) => hay.includes(w))
      })
      return { ...s, productos, empresaCoincide }
    })
    // Una empresa todavía sin etiquetas también sale: al verlas todas o al buscarla por su nombre.
    .filter((s) => s.productos.length || !palabras.length || s.empresaCoincide)
}

// ── la Zebra de esta computadora (programa Zebra Browser Print) ──
const RECUERDA_ZEBRA = 'etq-zebra'
const recuerdo = (v) => {
  try {
    if (v === undefined) return localStorage.getItem(RECUERDA_ZEBRA) === '1'
    if (v) localStorage.setItem(RECUERDA_ZEBRA, '1')
    else localStorage.removeItem(RECUERDA_ZEBRA)
  } catch {
    /* sin memoria en este navegador: se conecta a mano */
  }
  return false
}
function barraZebra() {
  const z = Zebra.conectada()
  const e = E.zebra
  const pastilla = z
    ? `<span class="etq-impresora si">🟢 Zebra conectada: ${h(z.modelo || z.nombre)} · toca una etiqueta y sale directo</span>`
    : e.estado === 'buscando'
      ? '<span class="etq-impresora">Buscando la Zebra…</span>'
      : e.estado === 'falta'
        ? '<span class="etq-impresora no">🔴 Zebra sin conectar</span>'
        : '<span class="etq-impresora si">🖨️ Toca una etiqueta para imprimirla desde esta computadora (la que tiene la Zebra)</span>'
  return `<div class="etq-zebra">${pastilla}
    <div class="etq-zebra-botones">
      <button class="btn chico" data-etq="zebra-conectar" data-ocupado="Buscando…">🔌 ${z ? 'Volver a conectar' : 'Conectar Zebra'}</button>
      ${z ? `<button class="btn chico" data-etq="zebra-prueba" data-ocupado="Mandando…">🧪 Imprimir prueba</button><button class="btn chico" data-etq="zebra-calibrar" data-ocupado="Calibrando…">📏 Calibrar</button>
        <label class="etq-dpi" title="Si la etiqueta sale más chica o más grande que 4×4, cambia esto">Impresora <select data-etq-dpi><option value="203" ${Zebra.dpi() === 203 ? 'selected' : ''}>203 dpi</option><option value="300" ${Zebra.dpi() === 300 ? 'selected' : ''}>300 dpi</option></select></label>` : ''}
    </div>
    ${e.texto ? `<p class="${e.estado === 'falta' ? 'error' : 'ayuda etq-ok'}">${h(e.texto)}${e.estado === 'falta' && e.falta === 'programa' ? ` <a href="${Zebra.DESCARGA}" target="_blank" rel="noopener">Descargar Zebra Browser Print ↗</a>. Mientras tanto se puede imprimir con la ventana de Windows.` : ''}</p>` : ''}
  </div>`
}
async function conectarZebra(callado = false) {
  E.zebra = { estado: 'buscando', texto: '' }
  if (!callado) repintar()
  const r = await Zebra.conectar()
  if (r.ok) {
    recuerdo(true)
    await Zebra.modelo()
    E.zebra = { estado: 'ok', texto: callado ? '' : 'Lista. Toca “Imprimir prueba” para ver que salga bien.' }
  } else E.zebra = callado ? { estado: '', texto: '' } : { estado: 'falta', falta: r.falta, texto: r.texto }
  repintar()
  return r
}
async function botonZebra(cual) {
  if (cual === 'zebra-conectar') return conectarZebra()
  const r = cual === 'zebra-prueba' ? await Zebra.prueba() : await Zebra.calibrar()
  E.zebra = r.ok
    ? { estado: 'ok', texto: cual === 'zebra-prueba' ? 'Mandé la etiqueta de prueba: el marco debe salir completo y medir 4 pulgadas (10.2 cm) por lado. Si sale corrida, toca Calibrar. Si sale más chica o más grande, cambia “Impresora” entre 203 y 300 dpi y vuelve a probar.' : 'Calibrando: la Zebra saca una o dos etiquetas en blanco y se ajusta sola. Luego toca Imprimir prueba.' }
    : { estado: 'falta', falta: r.falta, texto: r.texto }
  repintar()
}

export function vista() {
  if (!E.cargado) {
    cargar()
    vigilar()
    return '<div id="etq"><div class="cargando">Cargando las etiquetas…</div></div>'
  }
  vigilar()
  if (!E.zebraIntento && puedoImprimir() && recuerdo()) {
    E.zebraIntento = true
    conectarZebra(true)
  }
  const lista = filtrados()
  const n = lista.reduce((a, s) => a + s.productos.length, 0)
  const botones = [
    puedoEditar() && !c.soloEtiquetas?.() ? '<button class="btn principal" data-etq="nueva-empresa">+ Nueva empresa</button>' : '',
    c.esAdmin?.() && !E.sets.some((s) => s.origen === 'cerebro') ? '<button class="btn chico" data-etq="cargar-copia">📥 Cargar las etiquetas guardadas</button>' : '',
    c.linkPrograma?.() ? `<a class="btn chico" href="${h(c.linkPrograma())}" target="_blank" rel="noopener">🖨️ Programa de la Zebra ↗</a>` : '',
    c.esAdmin?.() ? '<button class="btn chico" data-etq="link-grupo">🔗 Link para el grupo de Ana Sofi</button>' : '',
    '<button class="btn chico" data-etq="recargar">↻ Actualizar</button>',
  ].join('')
  return `<div id="etq">
    <div class="fiesta-cabeza etq-cabeza">
      <div><h2>🏷️ Etiquetas Zebra</h2><p class="ayuda">${E.sets.length} empresas · ${total()} etiquetas, como salen en la impresora (4×4).<span class="solo-ancho"> Se actualiza sola cuando Ana Sofi o alguien agrega o cambia una.</span>${E.ultima ? ` Revisado ${haceCuanto(new Date(E.ultima).toISOString())}.` : ''}</p>
        ${puedoImprimir() ? barraZebra() : ''}</div>
      <div class="fiesta-botones">${botones}</div>
    </div>
    ${E.avisoCarga ? `<p class="error">${h(E.avisoCarga)}</p>` : ''}
    ${E.error ? `<div class="vacio-msg">${/etiquetas_sets|relation|does not exist|Could not find/i.test(E.error) ? 'Falta correr el bloque nuevo de la base de datos (Etiquetas) en Supabase.' : h(E.error)}</div>` : ''}
    ${
      !E.sets.length && !E.error
        ? `<div class="vacio-msg"><b>Todavía no hay etiquetas aquí</b>${c.esAdmin?.() ? 'Toca “📥 Cargar las etiquetas guardadas” para traer las 30 empresas, o “+ Nueva empresa” para empezar una.' : 'La oficina las está cargando. Vuelve en un momento y toca ↻ Actualizar.'}</div>`
        : ''
    }
    ${hayUpcs() && E.sets.length ? `<div class="segmento etq-modos"><button class="${E.modo === '' ? 'on' : ''}" data-etq-modo="">🏷️ Etiquetas</button><button class="${E.modo === 'upcs' ? 'on' : ''}" data-etq-modo="upcs">🔢 UPCs Generator</button></div>` : ''}
    ${
      E.modo === 'upcs' && hayUpcs() && E.sets.length
        ? Upcs.vista(E.sets)
        : E.sets.length
        ? `<div class="etq-barra">
      <input type="search" class="crece" data-etq-busca value="${h(E.busca)}" placeholder="Buscar: producto, código, UPC o empresa" aria-label="Buscar etiqueta">
      <div class="segmento">${[['', 'Todas'], ['gs1', 'Código de barras'], ['traza', 'Trazabilidad']].map(([k, t]) => `<button class="${E.tipo === k ? 'on' : ''}" data-etq-tipo="${k}">${t}</button>`).join('')}</div>
      <label class="etq-fecha">Producción <input type="date" data-etq-fecha value="${h(E.fecha)}"></label>
    </div>
    <div class="etq-indice">${lista.map((s) => `<a href="#etq-${s.id}" data-etq-ir="${s.id}">${h(s.nombre)} <small>${s.productos.length}</small></a>`).join('')}</div>
    ${E.busca || E.tipo ? `<p class="ayuda">${n} etiqueta${n === 1 ? '' : 's'} en ${lista.length} empresa${lista.length === 1 ? '' : 's'}.</p>` : ''}
    ${lista.length ? lista.map(seccion).join('') : '<div class="vacio-msg">Nada con esa búsqueda.</div>'}`
        : ''
    }
  </div>`
}

function seccion(s) {
  const d = s.datos
  return `<section class="etq-empresa" id="etq-${s.id}">
    <header>
      <div><h3>${h(s.nombre)}</h3>
        <span class="chip ${s.tipo === 'gs1' ? 'etq-gs1' : 'etq-traza'}">${s.tipo === 'gs1' ? 'Código de barras GS1' : 'Trazabilidad'}</span>
        <span class="ayuda">${(d.productos ?? []).length} etiqueta${(d.productos ?? []).length === 1 ? '' : 's'} · cambiada ${haceCuanto(s.actualizado)}${s.quien ? ` por ${h(s.quien)}` : ''}</span></div>
      ${puedoEditar() ? `<div class="etq-acciones">${s.tipo === 'gs1' ? `<button class="btn chico" data-etq-logo="${s.id}">🖼️ Logo</button>` : ''}<button class="btn chico" data-etq-agregar="${s.id}">+ Producto</button></div>` : ''}
    </header>
    <div class="etq-rejilla">${s.productos
      .map(
        (p) => `<button class="etq-carta" data-etq-ver="${s.id}" data-etq-code="${h(p.code)}">
          <div class="etq-dibujo" data-etq-dibujo="${s.id}" data-etq-code="${h(p.code)}"></div>
          <b>${h([p.brand, p.name1, p.name2].filter(Boolean).join(' '))}</b>
          <small>${h(p.code)}${p.pack ? ` · ${h(p.pack)}` : ''}</small>
        </button>`,
      )
      .join('')}${(d.productos ?? []).length ? '' : primera(s)}</div>
  </section>`
}

/** Una empresa todavía sin etiquetas: cómo va a salir (con su logo) y el botón para agregar la primera. */
function primera(s) {
  const d = s.datos
  const ej = s.tipo === 'gs1' ? { code: 'ITEM', brand: '', name1: 'NOMBRE DEL PRODUCTO', name2: '', english: 'Product name', pack: 'PRESENTACIÓN', upc: '000000000000', days: 30 } : { code: 'ITEM', name1: 'PRODUCTO', pack: 'PRESENTACIÓN', lineas: d.lineas_base ?? [], empaque: 'REGULAR', days: 30 }
  const dibujo = `<div class="etq-dibujo">${svgEtiqueta(d, ej) ?? ''}</div>`
  return puedoEditar()
    ? `<button class="etq-carta etq-primera" data-etq-agregar="${s.id}">${dibujo}<b>+ Agregar la primera etiqueta</b><small>Así va a salir. Llena los datos del producto.</small></button>`
    : `<div class="etq-carta etq-primera">${dibujo}<b>Todavía sin etiquetas</b><small>Así va a salir. Para agregarlas necesitas el permiso “Crear, cambiar e imprimir”: pídeselo a la oficina.</small></div>`
}

/** Dibuja las etiquetas que se ven en pantalla (las demás, al llegar a ellas). */
let observador = null
export function despues() {
  observador?.disconnect()
  observador = new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) {
        if (!e.isIntersecting) continue
        const el = e.target
        observador.unobserve(el)
        const s = setDe(el.dataset.etqDibujo)
        const p = s?.datos.productos.find((x) => x.code === el.dataset.etqCode)
        el.innerHTML = s && sePuedeDibujar(s.datos, p) ? svgEtiqueta(s.datos, p, { fecha: E.fecha || undefined }) : '<span class="etq-falta">Le falta el UPC</span>'
      }
    },
    { rootMargin: '600px 0px' },
  )
  document.querySelectorAll('[data-etq-dibujo]').forEach((el) => observador.observe(el))
}

// -- ver una etiqueta -----------------------------------------------------------------

function ver(id, code) {
  const s = setDe(id)
  const p = s?.datos.productos.find((x) => x.code === code)
  if (!p) return
  const f = camposPara(p, E.fecha || undefined)
  const filas = (s.tipo === 'gs1'
    ? [['Código (ITEM)', p.code], ['Marca', p.brand], ['Nombre', [p.name1, p.name2].filter(Boolean).join(' ')], ['En inglés', p.english], ['Dirección y teléfono', (p.dir ?? []).join(' · ')], ['Presentación', p.pack], ['UPC', p.upc], ['Días de vida', `${p.days} días`]]
    : [['Código', p.code], ['Nombre', p.name1], ['Presentación', p.pack], ['Empresa y dirección', (p.lineas ?? []).join(' · ')], ['Empaque', p.empaque], ['Nota', p.nota], ['Días de vida', `${p.days} días`]]
  ).filter(([, v]) => v)
  c.abrirVentana(
    `${h(p.name1)}${p.pack ? ` · ${h(p.pack)}` : ''}`,
    `<div class="etq-detalle">
      <div class="etq-grande">${sePuedeDibujar(s.datos, p) ? svgEtiqueta(s.datos, p, { fecha: E.fecha || undefined }) : '<p class="error">Le falta el UPC de 12 dígitos.</p>'}</div>
      <div class="etq-datos">
        <span class="chip ${s.tipo === 'gs1' ? 'etq-gs1' : 'etq-traza'}">${h(s.nombre)}</span>
        <table class="etq-tabla">${filas.map(([k, v]) => `<tr><th>${h(k)}</th><td>${h(v)}</td></tr>`).join('')}
          <tr><th>Con producción de hoy</th><td>Lote <b>${h(f.lot)}</b> · Sell by <b>${h(f.sellMDY)}</b></td></tr></table>
        ${puedoImprimir() ? formImprimir(s, p) : `<p class="ayuda">Para imprimir, pídeselo a Ana Sofi en el grupo (“imprime 10 de ${h(p.code)}”) o usa el programa de la Zebra.</p>`}
        ${puedoEditar() ? `<div class="v-botones"><button class="btn principal" data-etq-editar="${s.id}" data-etq-code="${h(p.code)}">✏️ Cambiar</button>${c.esAdmin?.() ? `<button class="btn peligro" data-etq-quitar="${s.id}" data-etq-code="${h(p.code)}">Quitar esta etiqueta</button>` : ''}</div>` : ''}
      </div>
    </div>`,
  )
}

// -- imprimir ---------------------------------------------------------------------------

/** Las opciones de logo de una empresa con código de barras: [valor, nombre]. */
function logosDe(s) {
  if (s.tipo !== 'gs1' || s.datos.sin_logo) return []
  const t = s.datos.texto_inicial ?? {}
  return [...Object.entries(s.datos.logos ?? {}).map(([k, l]) => [k, l.nombre || k]), ...(t.b1 || t.b2 || t.b3 ? [['texto', 'El texto de abajo']] : []), ['none', 'Sin logo']]
}

function formImprimir(s, p) {
  const logos = logosDe(s)
  const elegido = opcionesDe(s.datos).logo
  const lista = impresoraLista()
  return `<form class="etq-imprimir" id="etq-imprimir" data-set="${s.id}" data-code="${h(p.code)}">
    <div class="etq-imprimir-campos">
      <label>Cuántas<input type="number" id="ei-cantidad" min="1" max="500" value="1" required inputmode="numeric"></label>
      <label>Producción<input type="date" id="ei-fecha" value="${h(E.fecha || hoyEste())}" required></label>
      <label>Lote<input id="ei-lote" value="${h(camposPara(p, E.fecha || undefined).lot)}" maxlength="20" required style="text-transform:uppercase" autocapitalize="characters" autocomplete="off" spellcheck="false"></label>
      <label>Sell by (caducidad)<input type="date" id="ei-sell" value="${h(camposPara(p, E.fecha || undefined).sell)}" required></label>
      ${logos.length > 1 ? `<label>Logo<select id="ei-logo">${logos.map(([k, n]) => `<option value="${h(k)}" ${k === elegido ? 'selected' : ''}>${h(n)}</option>`).join('')}</select></label>` : ''}
    </div>
    <button class="btn principal grande" data-ocupado="Preparando…">🖨️ Imprimir</button>
    <button class="btn chico" id="ei-windows" data-ocupado="Preparando…">Imprimir con la ventana de Windows</button>
    ${lista ? '<button class="btn chico" id="ei-oficina" data-ocupado="Mandando…">Mandarla a la Zebra de la oficina (si no estás en esa computadora)</button>' : ''}
    <p class="ayuda">El lote y el sell by salen solos de la fecha de producción (${h(String(p.days))} días de vida). Si hoy son otros, cámbialos aquí: el código de barras se hace con lo que pongas.</p>
    <p class="ayuda" id="ei-estado">${Zebra.conectada() ? 'Sale directo en la <b>Zebra</b>, sin ventanas.' : 'Si la Zebra está conectada (botón <b>Conectar Zebra</b> arriba) sale directo. Si no, se abre la ventana de imprimir de esta computadora: elige la <b>Zebra</b> y toca Imprimir.'} Sale una etiqueta 4×4 por cada una que pidas.</p>
    ${Zebra.conectada() ? '' : '<p class="ayuda">Para que salga de 4×4 con la ventana de Windows: en esa ventana abre <b>More settings</b> y deja <b>Paper size</b> en 4×4, <b>Margins</b> en None y <b>Scale</b> en 100. Con <b>Conectar Zebra</b> sale del tamaño exacto sin tocar nada.</p>'}
  </form>`
}

const pausa = (ms) => new Promise((r) => setTimeout(r, ms))
const MAX_AQUI = 300

/**
 * Imprime desde esta computadora, con la ventana de imprimir del navegador: una
 * hoja de 4×4 pulgadas por etiqueta (igual que el programa de la Zebra cuando
 * imprime "con Windows"). No necesita al Mac mini de la oficina.
 */
export function imprimirAqui({ set_id, code, cantidad, fecha, logo = '', lote = '', sell = '' }, directo = false) {
  if (!puedoImprimir()) return { ok: false, texto: 'Esta persona no puede imprimir etiquetas desde el Centro de trabajo.' }
  const s = setDe(set_id)
  const p = s?.datos.productos.find((x) => x.code === code)
  if (!p) return { ok: false, texto: 'Ese producto ya no está en las etiquetas.' }
  const n = Number(cantidad)
  if (!Number.isInteger(n) || n < 1 || n > MAX_AQUI) return { ok: false, texto: `La cantidad va de 1 a ${MAX_AQUI}. Para más, imprime en tandas.` }
  const f = /^\d{4}-\d{2}-\d{2}$/.test(fecha || '') ? fecha : hoyEste()
  const opciones = opcionesDe(s.datos)
  const lot = String(lote).trim().toUpperCase()
  if (lot && !/^[\x20-\x7E]{1,20}$/.test(lot)) return { ok: false, texto: 'El lote solo lleva letras sin acento, números y guiones (hasta 20).' }
  if (sell && !/^\d{4}-\d{2}-\d{2}$/.test(sell)) return { ok: false, texto: 'La fecha de sell by no se ve bien.' }
  const como = { fecha: f, opciones: s.tipo === 'gs1' && logo ? { ...opciones, logo } : opciones, campos: lot && sell ? { lot, sell } : undefined }
  const svg = svgEtiqueta(s.datos, p, como)
  if (!svg) return { ok: false, texto: 'A esta etiqueta le falta su UPC de 12 números: complétalo en ✏️ Cambiar y vuelve a intentar.' }
  const nombre = `${n} × ${[p.brand, p.name1].filter(Boolean).join(' ')} (${s.nombre})`
  if (directo) return { ok: true, zpl: () => zplEtiqueta(s.datos, p, { ...como, copias: n, dpi: Zebra.dpi() }), nombre }
  document.getElementById('etq-hojas')?.remove()
  const area = document.createElement('div')
  area.id = 'etq-hojas'
  area.innerHTML = `<style>@page { size: 4in 4in; margin: 0; }
    @media screen { #etq-hojas { display: none; } }
    @media print {
      html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
      body > *:not(#etq-hojas) { display: none !important; }
      #etq-hojas .hoja { width: 4in; height: 4in; overflow: hidden; break-after: page; page-break-after: always; }
      #etq-hojas .hoja:last-child { break-after: auto; page-break-after: auto; }
      #etq-hojas svg { display: block; width: 4in; height: 4in; }
    }</style>${`<div class="hoja">${svg}</div>`.repeat(n)}`
  document.body.appendChild(area)
  const quitar = () => {
    window.removeEventListener('afterprint', quitar)
    area.remove()
  }
  window.addEventListener('afterprint', quitar)
  setTimeout(() => window.print(), 60)
  return { ok: true, texto: `Listo: ${n} × ${[p.brand, p.name1].filter(Boolean).join(' ')} (${s.nombre}). En la ventana elige la Zebra y toca Imprimir.` }
}

/**
 * Manda a imprimir y espera a que el cerebro lo tome (hasta ~30 s).
 * Regresa { ok, texto } para decírselo a la persona (o a Ultron).
 */
export async function imprimir({ set_id, code, cantidad, fecha, logo = '' }, por = 'boton') {
  if (!puedoImprimir()) return { ok: false, texto: 'Esta persona no puede imprimir etiquetas desde el Centro de trabajo.' }
  if (!E.cargado) await cargar(true)
  const s = setDe(set_id)
  const p = s?.datos.productos.find((x) => x.code === code)
  if (!p) return { ok: false, texto: 'Ese producto ya no está en las etiquetas.' }
  const n = Number(cantidad)
  if (!Number.isInteger(n) || n < 1 || n > 500) return { ok: false, texto: 'La cantidad va de 1 a 500.' }
  const f = /^\d{4}-\d{2}-\d{2}$/.test(fecha || '') ? fecha : hoyEste()
  if (!impresoraLista()) return { ok: false, texto: 'El Mac mini de la oficina no está conectado: por ahora no se puede imprimir desde aquí.' }
  const pedido = await c.D().imprimirEtiqueta({ set_id, code, cantidad: n, fecha: f, logo: s.tipo === 'gs1' ? logo : '', por })
  const nombre = `${n} × ${[p.brand, p.name1].filter(Boolean).join(' ')} (${s.nombre})`
  for (let i = 0; i < 20; i++) {
    await pausa(1500)
    const r = await c.D().impresionEtiqueta(pedido.id).catch(() => null)
    if (r?.estado === 'enviada') return { ok: true, texto: `Listo: ${nombre} va a la Zebra, sale en unos segundos.` }
    if (r?.estado === 'error') return { ok: false, texto: r.nota || 'No se pudo mandar a la impresora.' }
  }
  return { ok: false, texto: `Mandé ${nombre}, pero el Mac mini todavía no lo toma. Si en un minuto no sale, avísale a Ana Sofi.` }
}

/**
 * Directo a la Zebra con su programa (sin ventana). Si esta computadora no
 * tiene el programa, cae a la ventana de imprimir de Windows, como antes.
 */
async function imprimirDirecto(pedido) {
  const listo = imprimirAqui(pedido, true)
  if (!listo.ok) return listo
  if (!Zebra.conectada() && !recuerdo()) return imprimirAqui(pedido)
  const r = await Zebra.mandar(await listo.zpl())
  if (r.ok) {
    recuerdo(true)
    if (E.zebra.estado !== 'ok') E.zebra = { estado: 'ok', texto: '' }
    return { ok: true, texto: `Listo: ${listo.nombre} va directo a la Zebra.` }
  }
  if (r.falta === 'programa') return imprimirAqui(pedido)
  return { ok: false, texto: `${r.texto} O usa “Imprimir con la ventana de Windows”.` }
}

async function alImprimir(e) {
  const f = e.target.closest('#etq-imprimir')
  if (!f) return
  e.preventDefault()
  const boton = f.querySelector('button.principal')
  const estado = document.getElementById('ei-estado')
  await c.ocupado(boton, async () => {
    try {
      const pedido = { set_id: f.dataset.set, code: f.dataset.code, cantidad: Number(document.getElementById('ei-cantidad').value), fecha: document.getElementById('ei-fecha').value, logo: document.getElementById('ei-logo')?.value ?? '', lote: document.getElementById('ei-lote')?.value ?? '', sell: document.getElementById('ei-sell')?.value ?? '' }
      const r = e.submitter?.id === 'ei-oficina' ? await imprimir(pedido) : e.submitter?.id === 'ei-windows' ? imprimirAqui(pedido) : await imprimirDirecto(pedido)
      if (estado) {
        estado.textContent = r.texto
        estado.className = r.ok ? 'ayuda etq-ok' : 'error'
      }
      c.avisar(r.texto, !r.ok)
    } catch (err) {
      c.falla(err)
    }
  })
}

/** Buscar productos por palabras (nombre, código, UPC o empresa), para Ultron. */
function buscarProductos(texto) {
  const q = sinAcentos(texto).split(/\s+/).filter(Boolean)
  const hits = []
  for (const s of E.sets)
    for (const p of s.datos.productos ?? []) {
      const todo = sinAcentos(`${s.nombre} ${p.code} ${p.brand ?? ''} ${p.name1} ${p.name2 ?? ''} ${p.english ?? ''} ${p.pack ?? ''} ${p.upc ?? ''}`)
      if (q.every((w) => todo.includes(w))) hits.push({ s, p })
    }
  return hits
}

/** Las herramientas de Ultron (por voz, en el Centro de trabajo) para las etiquetas. */
export function herramientas() {
  return {
    buscar_etiqueta: async ({ texto = '' } = {}) => {
      if (!puedoImprimir() && !c.veoEtiquetas?.()) return 'Esta persona no tiene acceso a las etiquetas.'
      await cargar(true)
      if (!E.sets.length) return 'Todavía no hay etiquetas en el Centro de trabajo (el Mac mini no las ha subido).'
      const l = buscarProductos(texto)
      if (!l.length) return `No encontré etiquetas con "${texto}".`
      return `${l.length} etiquetas.\n${l.slice(0, 8).map(({ s, p }) => `código ${p.code}: ${[p.brand, p.name1, p.name2].filter(Boolean).join(' ')}${p.pack ? `, ${p.pack}` : ''}${p.empaque ? `, ${p.empaque.toLowerCase()}` : ''}${p.nota ? `, ${p.nota}` : ''} (${s.nombre})`).join('\n')}${l.length > 8 ? '\n…hay más: pide más detalle.' : ''}`
    },
    imprimir_etiquetas: async ({ codigo = '', cantidad = 0, fecha = '' } = {}) => {
      if (!puedoImprimir()) return 'Esta persona no puede imprimir etiquetas.'
      await cargar(true)
      const want = String(codigo).trim().toUpperCase()
      const hits = E.sets.flatMap((s) => (s.datos.productos ?? []).filter((p) => p.code.toUpperCase() === want).map((p) => ({ s, p })))
      if (!hits.length) return `No hay un producto con código ${codigo}. Búscalo con buscar_etiqueta.`
      const { s, p } = hits[0]
      const r = await imprimir({ set_id: s.id, code: p.code, cantidad, fecha, logo: opcionesDe(s.datos).logo }, 'ultron')
      return r.texto
    },
  }
}

// -- agregar y cambiar ----------------------------------------------------------------

/** Lo que se pre-llena para un producto nuevo: el código que sigue y lo de siempre de esa empresa. */
function base(s) {
  const ps = s.datos.productos ?? []
  const ultimo = ps.at(-1) ?? {}
  const masDias = Object.entries(ps.reduce((m, p) => ((m[p.days] = (m[p.days] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1])[0]?.[0]
  return s.tipo === 'traza'
    ? { code: siguienteCodigo(s.datos), lineas: s.datos.lineas_base ?? ultimo.lineas ?? [], empaque: ultimo.empaque ?? 'REGULAR', days: Number(masDias) || '' }
    : { code: siguienteCodigo(s.datos), brand: ultimo.brand ?? '', dir: ultimo.dir ?? [], dir_lado: ultimo.dir_lado ?? 'derecha', days: Number(masDias) || '' }
}

function formProducto(id, code = null) {
  const s = setDe(id)
  if (!s) return
  const viejo = code ? s.datos.productos.find((x) => x.code === code) : null
  const p = viejo ?? base(s)
  const traza = s.tipo === 'traza'
  const campo = (k, etiqueta, valor, extra = '') => `<div class="campo"><label for="ep-${k}">${etiqueta}</label><input id="ep-${k}" data-ep="${k}" value="${h(valor ?? '')}" ${extra}></div>`
  c.abrirVentana(
    `${viejo ? 'Cambiar' : 'Nueva'} etiqueta · ${h(s.nombre)}`,
    `<form id="etq-form" class="etq-form">
      <div class="etq-form-campos">
        ${
          traza
            ? `${campo('name1', 'Nombre del producto (la línea grande)', p.name1, 'required maxlength="40" placeholder="QUESILLO ABUELITO"')}
               ${campo('pack', 'Presentación (la banda negra)', p.pack, 'maxlength="40" placeholder="5 LIBRAS"')}
               ${
                 viejo
                   ? `<div class="campo"><label>Empresa y dirección (hasta 3 líneas)</label>${[0, 1, 2].map((i) => `<input data-ep-linea="${i}" value="${h((p.lineas ?? [])[i] ?? '')}" maxlength="50" placeholder="${['DISTRIBUTED BY: …', '607 MAIN ST', 'PATERSON, NJ · TEL (973) 555-0123'][i]}" style="margin-top:${i ? 6 : 0}px">`).join('')}</div>`
                   : camposDistribuidor(s.datos.distribuidor)
               }
               <div class="dos">
                 <div class="campo"><label for="ep-empaque">Empaque</label><select id="ep-empaque" data-ep="empaque">${['REGULAR', 'VACIO', ''].map((x) => `<option value="${x}" ${(p.empaque ?? '') === x ? 'selected' : ''}>${x || 'Sin empaque'}</option>`).join('')}</select></div>
                 ${campo('days', 'Días de vida (sell by)', p.days, 'type="number" min="1" max="365" required inputmode="numeric"')}
               </div>
               ${campo('nota', 'Nota (opcional)', p.nota, 'maxlength="50"')}`
            : `${campo('brand', 'Marca (opcional, arriba del nombre)', p.brand, 'maxlength="60" placeholder="MI SIEMBRA"')}
               ${campo('name1', 'Nombre del producto', p.name1, 'required maxlength="60" placeholder="QUESO OAXACA"')}
               ${campo('name2', 'Segunda línea del nombre (opcional)', p.name2, 'maxlength="60"')}
               ${campo('english', 'Nombre en inglés (opcional: si lo dejas vacío no sale y el nombre queda más grande)', p.english, 'maxlength="60"')}
               <fieldset class="etq-distribuidor"><legend>Dirección y teléfono del cliente (abajo, junto al logo)</legend>
                 ${[0, 1, 2].map((i) => `<div class="campo"><input data-ep-dir="${i}" value="${h((p.dir ?? [])[i] ?? '')}" maxlength="50" placeholder="${['2825 BRECKINRIDGE BLVD SUITE 100', 'DULUTH, GEORGIA', '(770) 414-5331'][i]}" aria-label="Dirección, renglón ${i + 1}"></div>`).join('')}
                 <div class="campo"><label for="ep-dir_lado">De qué lado va</label><select id="ep-dir_lado" data-ep="dir_lado"><option value="derecha" ${p.dir_lado === 'izquierda' ? '' : 'selected'}>Dirección a la derecha, logo a la izquierda</option><option value="izquierda" ${p.dir_lado === 'izquierda' ? 'selected' : ''}>Dirección a la izquierda, logo a la derecha</option></select></div>
                 <p class="ayuda">Opcional. No la escribas en el nombre: aquí sale abajo y el nombre queda lo más grande posible.</p>
               </fieldset>
               ${campo('pack', 'Presentación (la banda negra)', p.pack, 'maxlength="60" placeholder="12 / 12 OZ"')}
               <div class="dos">
                 ${campo('upc', 'UPC (12 dígitos, o 11 y el último sale solo)', p.upc, 'required inputmode="numeric" maxlength="14" placeholder="815944009916"')}
                 ${campo('days', 'Días de vida (sell by)', p.days, 'type="number" min="1" max="365" required inputmode="numeric"')}
               </div>
               ${hayUpcs() && !viejo?.upc ? '<div class="upc-generar"><button type="button" class="btn chico" id="ep-generar" data-ocupado="Generando…">🔢 Generar UPC</button><span class="ayuda" id="ep-generar-nota">Si el producto todavía no tiene UPC, genera el que sigue de esta empresa: queda guardado en UPCs Generator.</span></div>' : ''}`
        }
        ${campo('code', 'Código (ITEM)', p.code, `required maxlength="20" autocapitalize="characters" ${viejo ? 'readonly title="El código no se cambia: si es otro producto, agrégalo nuevo"' : ''}`)}
        <p class="error" id="ep-error" hidden></p>
        <button class="btn principal grande" style="width:100%" data-ocupado="Guardando…">${viejo ? 'Guardar cambios' : 'Agregar etiqueta'}</button>
        <p class="ayuda">Se guarda con tu nombre y la fecha. Baja sola al programa de la Zebra cuando el cerebro esté conectado.</p>
      </div>
      <div class="etq-form-vista"><div class="etiqueta">Así va a salir</div><div id="ep-vista" class="etq-grande"></div></div>
    </form>`,
  )
  const leer = () => {
    const v = {}
    document.querySelectorAll('#etq-form [data-ep]').forEach((el) => (v[el.dataset.ep] = el.value))
    if (!traza) v.dir = [...document.querySelectorAll('#etq-form [data-ep-dir]')].map((el) => el.value)
    if (traza) v.lineas = viejo ? [...document.querySelectorAll('#etq-form [data-ep-linea]')].map((el) => el.value) : (leerDistribuidor().lineas ?? [])
    return v
  }
  const vistaPrevia = () => {
    const dist = traza && !viejo ? leerDistribuidor() : {}
    const r = dist.error ? { error: dist.error } : limpiarProducto(leer(), s.tipo)
    const err = document.getElementById('ep-error')
    const caja = document.getElementById('ep-vista')
    if (!caja) return null
    if (r.error) {
      err.hidden = false
      err.textContent = r.error
      // Aun con un dato pendiente, enseña lo que ya se puede dibujar.
      const borrador = { ...leer(), code: leer().code || 'X', days: Number(leer().days) || 30, upc: '000000000000', name1: (leer().name1 || '…').toUpperCase() }
      caja.innerHTML = svgEtiqueta(s.datos, borrador, { fecha: E.fecha || undefined }) ?? ''
      caja.classList.add('borrador')
      return null
    }
    const rep = repetidos(s.datos, r.producto, viejo?.code)
    err.hidden = !rep
    err.textContent = rep ?? ''
    caja.innerHTML = svgEtiqueta(s.datos, r.producto, { fecha: E.fecha || undefined }) ?? ''
    caja.classList.remove('borrador')
    return rep ? null : r.producto
  }
  vistaPrevia()
  document.getElementById('ep-generar')?.addEventListener('click', async (e) => {
    const v = leer()
    const nota = document.getElementById('ep-generar-nota')
    const decir = (t, mal = false) => {
      nota.textContent = t
      nota.className = mal ? 'error' : 'ayuda etq-ok'
    }
    if (String(v.name1 || '').trim().length < 2) return decir('Escribe primero el nombre del producto: el UPC queda guardado con ese nombre.', true)
    if (/^\d{11,12}$/.test(String(v.upc || '').trim()) && !confirm('Ya hay un UPC escrito. ¿Cambiarlo por uno generado?')) return
    await c.ocupado(e.currentTarget, async () => {
      try {
        const upc = await Upcs.generar(s.id, [v.brand, v.name1, v.name2, v.pack].filter(Boolean).join(' '), v.code)
        document.getElementById('ep-upc').value = upc
        decir(`Generado y guardado para ${s.nombre}: ${Upcs.bonito(upc)}`)
        vistaPrevia()
      } catch (err) {
        decir(err.message || String(err), true)
      }
    })
  })
  document.getElementById('etq-form').addEventListener('input', vistaPrevia)
  document.getElementById('etq-form').addEventListener('change', vistaPrevia)
  document.getElementById('etq-form').addEventListener('submit', async (e) => {
    e.preventDefault()
    const producto = vistaPrevia()
    if (!producto) return c.avisar(document.getElementById('ep-error').textContent || 'Revisa los datos', true)
    const datos = structuredClone(s.datos)
    datos.productos = viejo ? datos.productos.map((x) => (x.code === viejo.code ? producto : x)) : [...datos.productos, producto]
    // Lo que escribieron queda como el de la empresa para la próxima etiqueta.
    if (traza && !viejo) {
      const d = leerDistribuidor()
      datos.distribuidor = d.distribuidor
      datos.lineas_base = d.lineas
    }
    await c.ocupado(e.submitter || document.querySelector('#etq-form button.principal'), async () => {
      try {
        await c.D().guardarEtiquetas(s, datos, viejo ? `cambió ${producto.code} ${producto.name1}` : `agregó ${producto.code} ${producto.name1}`)
        c.cerrarVentana()
        c.avisar(viejo ? 'Guardado' : `Listo: ${producto.name1} quedó en ${s.nombre}`)
        await cargar()
        document.querySelector(`[data-etq-ver="${s.id}"][data-etq-code="${CSS.escape(producto.code)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      } catch (err) {
        c.falla(err)
      }
    })
  })
}

// -- "Distributed by", dirección y teléfono (obligatorios en lo nuevo) -----------------

const LINEA_MAX = 50
const mayus = (v) => String(v ?? '').replace(/\s+/g, ' ').trim().toUpperCase()
/** El teléfono como se lee en EE. UU.: (973) 555-0123. */
function telefono(v) {
  const d = String(v ?? '').replace(/\D/g, '')
  const n = d.length === 11 && d[0] === '1' ? d.slice(1) : d
  if (n.length === 10) return `(${n.slice(0, 3)}) ${n.slice(3, 6)}-${n.slice(6)}`
  return d.length >= 7 && d.length <= 15 ? String(v).replace(/\s+/g, ' ').trim() : ''
}
/** Los 4 campos, con lo que ya tenga la empresa. */
function camposDistribuidor(d = {}) {
  const f = (k, etiqueta, ph, extra = '') => `<div class="campo"><label for="ed-${k}">${etiqueta}</label><input id="ed-${k}" data-ed="${k}" value="${h(d[k] ?? '')}" required ${extra} placeholder="${ph}"></div>`
  return `<fieldset class="etq-distribuidor"><legend>Distributed by (sale en la etiqueta)</legend>
    ${f('nombre', 'Quién lo distribuye', 'QUESOS LA ESPERANZA LLC', 'maxlength="34"')}
    ${f('direccion', 'Dirección (calle y número)', '123 MAIN ST', 'maxlength="50"')}
    <div class="dos">${f('ciudad', 'Ciudad, estado y ZIP', 'PATERSON, NJ 07501', 'maxlength="40"')}${f('telefono', 'Teléfono', '(973) 555-0123', 'inputmode="tel" maxlength="20"')}</div>
  </fieldset>`
}
/** Lee los 4 campos: { distribuidor, lineas } o { error }. Tres líneas de 50 letras como máximo. */
function leerDistribuidor() {
  const v = (k) => document.getElementById(`ed-${k}`)?.value ?? ''
  const d = { nombre: mayus(v('nombre')), direccion: mayus(v('direccion')), ciudad: mayus(v('ciudad')), telefono: telefono(v('telefono')) }
  if (!d.nombre) return { error: 'Falta quién lo distribuye (Distributed by).' }
  if (!d.direccion) return { error: 'Falta la dirección.' }
  if (!d.ciudad) return { error: 'Falta la ciudad, estado y ZIP.' }
  if (!d.telefono) return { error: 'Falta el teléfono (10 números).' }
  const lineas = [`DISTRIBUTED BY: ${d.nombre}`, d.direccion, `${d.ciudad} · TEL ${d.telefono}`]
  const larga = lineas.find((l) => l.length > LINEA_MAX)
  if (larga) return { error: `Esta línea no cabe en la etiqueta, abréviala: “${larga}”` }
  return { distribuidor: d, lineas }
}

function formEmpresa() {
  c.abrirVentana(
    'Nueva empresa de etiquetas',
    `<form id="etq-empresa" class="etq-form-chica">
      <div class="campo"><label for="ee-nombre">Nombre de la empresa (como sale en la lista)</label><input id="ee-nombre" required maxlength="60" placeholder="Quesos La Esperanza"></div>
      <div class="campo"><label>¿Sus etiquetas llevan código de barras (UPC)?</label>
        <div class="segmento" id="ee-tipo"><button type="button" class="on" data-ee-tipo="traza">No · trazabilidad</button><button type="button" data-ee-tipo="gs1">Sí · código de barras GS1</button></div>
        <span class="ayuda" id="ee-explica">Etiqueta con el nombre grande, la presentación, a quién va y su dirección, lote y sell by.</span></div>
      ${camposDistribuidor()}
      <p class="error" id="ee-error" hidden></p>
      <div class="etq-ee-vista"><div class="etiqueta">Así va a salir</div><div id="ee-vista" class="etq-grande"></div></div>
      <button class="btn principal grande" style="width:100%" data-ocupado="Creando…">Crear y agregar su primera etiqueta</button>
    </form>`,
    { chica: true },
  )
  let tipo = 'traza'
  // La vista previa con un producto de ejemplo y lo que lleven escrito.
  const vistaEmpresa = () => {
    const r = leerDistribuidor()
    const err = document.getElementById('ee-error')
    const algo = ['nombre', 'direccion', 'ciudad', 'telefono'].some((k) => document.getElementById(`ed-${k}`)?.value.trim())
    err.hidden = !(r.error && algo)
    err.textContent = r.error ?? ''
    const lineas = r.lineas ?? ['DISTRIBUTED BY: …', '…', '… · TEL …']
    const ej = tipo === 'traza'
      ? { datos: { tipo, sin_logo: true }, p: { code: 'X1', name1: 'PRODUCTO', pack: '5 LIBRAS', lineas, empaque: 'REGULAR', days: 30 } }
      : { datos: { tipo, logo_inicial: 'texto', texto_inicial: { b1: lineas[0], b2: lineas[1], b3: lineas[2] }, logos: {} }, p: { code: 'X1', brand: '', name1: 'PRODUCTO', name2: '', english: 'Product', pack: '12 / 12 OZ', upc: '000000000000', days: 30 } }
    document.getElementById('ee-vista').innerHTML = svgEtiqueta(ej.datos, ej.p) ?? ''
    return r
  }
  document.getElementById('etq-empresa').addEventListener('input', vistaEmpresa)
  vistaEmpresa()
  document.getElementById('ee-tipo').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ee-tipo]')
    if (!b) return
    tipo = b.dataset.eeTipo
    document.querySelectorAll('#ee-tipo button').forEach((x) => x.classList.toggle('on', x === b))
    vistaEmpresa()
    document.getElementById('ee-explica').textContent = tipo === 'gs1' ? 'Etiqueta de caja con código de barras GS1-128 (UPC + sell by + lote), nombre en español e inglés, presentación, ITEM y UPC.' : 'Etiqueta con el nombre grande, la presentación, a quién va y su dirección, lote y sell by.'
  })
  document.getElementById('etq-empresa').addEventListener('submit', async (e) => {
    e.preventDefault()
    const nombre = document.getElementById('ee-nombre').value.replace(/\s+/g, ' ').trim()
    const id = idDeNombre(nombre)
    if (id.length < 2) return c.avisar('Escribe el nombre de la empresa', true)
    if (id === 'depensa') return c.avisar('Esa empresa está retirada de las etiquetas', true)
    if (setDe(id) || E.sets.some((s) => sinAcentos(s.nombre) === sinAcentos(nombre))) return c.avisar(`Ya existe “${setDe(id)?.nombre ?? nombre}”. Agrégale productos ahí.`, true)
    const r = vistaEmpresa()
    if (r.error) return c.avisar(r.error, true)
    const { distribuidor, lineas } = r
    const datos =
      tipo === 'traza'
        ? { id, nombre, tipo, store: `et-${id}`, diseno: {}, logos: {}, logo_inicial: 'none', texto_inicial: {}, sin_logo: true, distribuidor, lineas_base: lineas, productos: [] }
        : { id, nombre, tipo, store: `et-${id}`, diseno: {}, logos: {}, logo_inicial: 'texto', texto_inicial: { b1: lineas[0], b2: lineas[1], b3: lineas[2] }, sin_logo: false, distribuidor, productos: [] }
    await c.ocupado(e.submitter, async () => {
      try {
        await c.D().guardarEtiquetas(null, datos, `creó la empresa ${nombre}`)
        c.cerrarVentana()
        await cargar()
        formProducto(id)
      } catch (err) {
        c.falla(/duplicate|already|23505/i.test(err.message) ? new Error('Ya existe una empresa con ese nombre') : err)
      }
    })
  })
}

/**
 * Poner el logo de una empresa (solo las de código de barras: las de trazabilidad no llevan).
 * La imagen se prepara aquí igual que cuando se la mandan a Ana Sofi: blanco y negro
 * para la Zebra. Un logo al centro, o dos lado a lado.
 */
function formLogo(id) {
  const s = setDe(id)
  if (!s || s.tipo !== 'gs1') return
  if (s.datos.sin_logo) return c.avisar(`${s.nombre} está puesta para salir sin logo. Para cambiar eso, pídeselo a Eduardo.`, true)
  const muestra = s.datos.productos.find((p) => sePuedeDibujar(s.datos, p)) ?? { code: 'X1', brand: '', name1: 'PRODUCTO', name2: '', english: 'Product', pack: '12 / 12 OZ', upc: '000000000000', days: 30 }
  const logos = Object.entries(s.datos.logos ?? {})
  const piezas = { a: null, b: null }
  c.abrirVentana(
    `Logo · ${h(s.nombre)}`,
    `<form id="etq-logo" class="etq-form">
      <div class="etq-form-campos">
        ${
          logos.length
            ? `<div class="campo"><label>Logos que ya tiene</label><div class="etq-logos">${logos
                .map(
                  ([k, l]) => `<div class="etq-logo-fila"><span>${h(l.nombre || k)}${s.datos.logo_inicial === k ? ' <b>· sale por defecto</b>' : ''}</span>
                    ${s.datos.logo_inicial === k ? '' : `<button type="button" class="btn chico" data-logo-usar="${h(k)}">Usar por defecto</button>`}
                    ${c.esAdmin?.() ? `<button type="button" class="btn chico peligro" data-logo-quitar="${h(k)}">Quitar</button>` : ''}</div>`,
                )
                .join('')}</div></div>`
            : ''
        }
        <div class="campo"><label for="lg-nombre">Nombre del logo (como sale en el programa)</label><input id="lg-nombre" required maxlength="40" value="${h(s.nombre)}"></div>
        <div class="campo"><label>Cómo va</label>
          <div class="segmento"><button type="button" class="on" data-lg-modo="uno">Uno al centro</button><button type="button" data-lg-modo="dos">Dos lado a lado</button></div></div>
        <div class="campo"><label for="lg-a" id="lg-a-t">La imagen del logo (PNG o JPG)</label><input id="lg-a" type="file" accept="image/png,image/jpeg,image/webp"></div>
        <div class="campo" id="lg-b-c" hidden><label for="lg-b">La imagen de la derecha</label><input id="lg-b" type="file" accept="image/png,image/jpeg,image/webp"></div>
        <label class="casilla"><input type="checkbox" id="lg-defecto" checked> Que salga por defecto en las etiquetas de ${h(s.nombre)}</label>
        <p class="error" id="lg-error" hidden></p>
        <button class="btn principal grande" style="width:100%" data-ocupado="Guardando…">Guardar logo</button>
        <p class="ayuda"><b>Ojo:</b> el logo va en lugar del texto de abajo (Distributed by, dirección y teléfono). Usa un logo que ya los traiga, como el de Triangle Quality Foods, o déjalo con el texto.</p>
        <p class="ayuda">Sale en blanco y negro, como lo imprime la Zebra. Mejor un logo con fondo blanco o transparente. También se lo puedes mandar a Ana Sofi en el grupo.</p>
      </div>
      <div class="etq-form-vista"><div class="etiqueta">Así va a salir</div><div id="lg-vista" class="etq-grande"></div></div>
    </form>`,
  )
  const $ = (q) => document.getElementById(q)
  let modo = 'uno'
  const listas = () => (modo === 'uno' ? [piezas.a] : [piezas.a, piezas.b])
  const pintar = () => {
    const caja = $('lg-vista')
    if (!caja) return
    const listo = listas().every(Boolean)
    const datos = listo ? { ...s.datos, logos: { ...s.datos.logos, __nuevo: opcionLogo('nuevo', listas()) } } : s.datos
    caja.innerHTML = svgEtiqueta(datos, muestra, { opciones: { logo: listo ? '__nuevo' : 'none', b: ['', '', ''] } }) ?? ''
    caja.classList.toggle('borrador', !listo)
  }
  const cargarPieza = async (input, cual) => {
    const f = input.files?.[0]
    piezas[cual] = null
    $('lg-error').hidden = true
    if (f) {
      try {
        piezas[cual] = await hacerLogo(f, modo === 'uno' ? 'centro' : cual === 'a' ? 'izquierda' : 'derecha')
      } catch (err) {
        $('lg-error').hidden = false
        $('lg-error').textContent = err.message
      }
    }
    pintar()
  }
  const form = $('etq-logo')
  form.addEventListener('change', (e) => {
    if (e.target.id === 'lg-a') cargarPieza(e.target, 'a')
    if (e.target.id === 'lg-b') cargarPieza(e.target, 'b')
  })
  const guardar = async (datos, que, boton) =>
    c.ocupado(boton, async () => {
      try {
        await c.D().guardarEtiquetas(s, datos, que)
        c.cerrarVentana()
        c.avisar(`Listo: ${que}`)
        await cargar()
        document.getElementById(`etq-${s.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      } catch (err) {
        c.falla(err)
      }
    })
  form.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-lg-modo], [data-logo-usar], [data-logo-quitar]')
    if (!b) return
    const d = b.dataset
    if (d.lgModo) {
      modo = d.lgModo
      form.querySelectorAll('[data-lg-modo]').forEach((x) => x.classList.toggle('on', x === b))
      $('lg-b-c').hidden = modo === 'uno'
      $('lg-a-t').textContent = modo === 'uno' ? 'La imagen del logo (PNG o JPG)' : 'La imagen de la izquierda'
      // Cambia el tamaño de cada pieza: se vuelven a preparar.
      if ($('lg-a').files?.[0]) await cargarPieza($('lg-a'), 'a')
      if (modo === 'dos' && $('lg-b').files?.[0]) await cargarPieza($('lg-b'), 'b')
      return pintar()
    }
    if (d.logoUsar) {
      const datos = { ...structuredClone(s.datos), logo_inicial: d.logoUsar }
      return guardar(datos, `puso por defecto el logo «${s.datos.logos[d.logoUsar]?.nombre || d.logoUsar}»`, b)
    }
    if (d.logoQuitar) {
      const nombre = s.datos.logos[d.logoQuitar]?.nombre || d.logoQuitar
      if (!(await c.preguntar('Quitar logo', `¿Quitar el logo «${nombre}» de ${s.nombre}? Queda en el historial.`, { boton: 'Quitar', peligro: true }))) return
      const datos = structuredClone(s.datos)
      delete datos.logos[d.logoQuitar]
      if (datos.logo_inicial === d.logoQuitar) datos.logo_inicial = Object.keys(datos.logos)[0] ?? 'none'
      return guardar(datos, `quitó el logo «${nombre}»`, b)
    }
  })
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const err = (t) => {
      $('lg-error').hidden = false
      $('lg-error').textContent = t
      c.avisar(t, true)
    }
    const nombre = $('lg-nombre').value.trim()
    if (!nombre) return err('Ponle nombre al logo.')
    if (!listas().every(Boolean)) return err(modo === 'uno' ? 'Falta la imagen del logo.' : 'Faltan las dos imágenes.')
    let k = idDeNombre(nombre).slice(0, 20).replace(/-+$/, '') || 'logo'
    if (k === 'none' || k === 'texto') k = `logo-${k}`
    const datos = structuredClone(s.datos)
    datos.logos = { ...(datos.logos ?? {}), [k]: opcionLogo(nombre, listas()) }
    if ($('lg-defecto').checked) datos.logo_inicial = k
    await guardar(datos, `logo «${nombre}»${$('lg-defecto').checked ? ', el que sale por defecto' : ''}`, e.submitter || form.querySelector('button.principal'))
  })
  pintar()
}

async function quitar(id, code) {
  const s = setDe(id)
  const p = s?.datos.productos.find((x) => x.code === code)
  if (!p || !(await c.preguntar('Quitar etiqueta', `¿Quitar ${p.code} ${p.name1} de ${s.nombre}? Queda en el historial y se puede regresar.`, { boton: 'Quitar', peligro: true }))) return
  const datos = structuredClone(s.datos)
  datos.productos = datos.productos.filter((x) => x.code !== code)
  await c.D().guardarEtiquetas(s, datos, `quitó ${p.code} ${p.name1}`)
  c.cerrarVentana()
  c.avisar('Quitada (queda en el historial)')
  await cargar()
}

async function linkGrupo() {
  const clave = await c.D().claveGrupoEtiquetas()
  const url = `${location.origin}/etiquetas/#k=${clave}`
  c.abrirVentana(
    'Link para el grupo de Ana Sofi',
    `<p class="ayuda" style="margin-top:0">Quien tenga este link ve todas las etiquetas (solo ver, sin usuario). Mándalo al grupo de Telegram de las etiquetas. Ana Sofi también lo da si se lo piden (“¿dónde veo las etiquetas?”).</p>
     <div class="etq-link"><input readonly value="${h(url)}" id="etq-link"><button class="btn principal" data-etq="copiar-link">📋 Copiar</button></div>
     <p class="ayuda">¿Se compartió con alguien que no debía? Cámbialo: el link de antes deja de servir.</p>
     <button class="btn peligro chico" data-etq="cambiar-link">🔄 Cambiar el link</button>`,
    { chica: true },
  )
}

// -- eventos ------------------------------------------------------------------------

async function alClic(e) {
  const b = e.target.closest('[data-etq], [data-etq-modo], [data-etq-tipo], [data-etq-ver], [data-etq-logo], [data-etq-agregar], [data-etq-editar], [data-etq-quitar], [data-etq-ir]')
  if (!b || !c) return
  const d = b.dataset
  try {
    if (d.etqIr) {
      e.preventDefault()
      document.getElementById(`etq-${d.etqIr}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    if (d.etqModo !== undefined) {
      E.modo = d.etqModo
      return repintar()
    }
    if (d.etqTipo !== undefined) {
      E.tipo = d.etqTipo
      return repintar()
    }
    if (d.etqVer) return ver(d.etqVer, d.etqCode)
    if (d.etqLogo) return formLogo(d.etqLogo)
    if (d.etqAgregar) return formProducto(d.etqAgregar)
    if (d.etqEditar) return formProducto(d.etqEditar, d.etqCode)
    if (d.etqQuitar) return quitar(d.etqQuitar, d.etqCode)
    if (d.etq === 'recargar') return c.ocupado(b, () => cargar())
    if (d.etq?.startsWith('zebra-')) return c.ocupado(b, () => botonZebra(d.etq))
    if (d.etq === 'nueva-empresa') return formEmpresa()
    if (d.etq === 'cargar-copia')
      return c.ocupado(b, async () => {
        const r = await c.D().cargarEtiquetas()
        c.avisar(r.cargadas ? `Listo: entraron ${r.cargadas} empresas con ${r.productos} etiquetas` : 'Ya estaban todas: no faltaba ninguna')
        await cargar()
      })
    if (d.etq === 'link-grupo') return linkGrupo()
    if (d.etq === 'copiar-link') {
      await navigator.clipboard.writeText(document.getElementById('etq-link').value)
      return c.avisar('Link copiado: pégalo en el grupo')
    }
    if (d.etq === 'cambiar-link') {
      if (!(await c.preguntar('Cambiar el link', 'El link de antes deja de servir y hay que mandar el nuevo al grupo. ¿Seguro?', { boton: 'Cambiar', peligro: true }))) return
      await c.D().cambiarClaveGrupoEtiquetas()
      return linkGrupo()
    }
  } catch (err) {
    c.falla(err)
  }
}

let espera = null
function alEscribir(e) {
  if (alCambiarImpresion(e)) return
  if (!e.target.matches?.('[data-etq-busca]')) return
  E.busca = e.target.value
  clearTimeout(espera)
  espera = setTimeout(() => {
    const pos = e.target.selectionStart
    repintar()
    const q = document.querySelector('[data-etq-busca]')
    q?.focus()
    q?.setSelectionRange(pos, pos)
  }, 180)
}
/** En la ventana de imprimir: la producción llena lote y sell by; con cualquier cambio se redibuja la etiqueta. */
function alCambiarImpresion(e) {
  if (e.target.matches?.('[data-etq-dpi]')) {
    Zebra.ponerDpi(e.target.value)
    E.zebra = { estado: 'ok', texto: `Listo: ahora imprime a ${Zebra.dpi()} dpi. Toca “Imprimir prueba” y mide el marco.` }
    repintar()
    return true
  }
  const f = e.target.closest?.('#etq-imprimir')
  if (!f || !e.target.matches('#ei-fecha, #ei-lote, #ei-sell, #ei-logo')) return false
  const s = setDe(f.dataset.set)
  const p = s?.datos.productos.find((x) => x.code === f.dataset.code)
  if (!p) return true
  const v = (id) => document.getElementById(id)?.value ?? ''
  if (e.target.id === 'ei-fecha' && /^\d{4}-\d{2}-\d{2}$/.test(v('ei-fecha'))) {
    const auto = camposPara(p, v('ei-fecha'))
    document.getElementById('ei-lote').value = auto.lot
    document.getElementById('ei-sell').value = auto.sell
  }
  const caja = document.querySelector('.etq-detalle .etq-grande')
  const opciones = opcionesDe(s.datos)
  const svg = svgEtiqueta(s.datos, p, { fecha: v('ei-fecha') || undefined, opciones: s.tipo === 'gs1' && v('ei-logo') ? { ...opciones, logo: v('ei-logo') } : opciones, campos: { lot: v('ei-lote').trim().toUpperCase(), sell: v('ei-sell') } })
  if (caja && svg) caja.innerHTML = svg
  return true
}
function alCambiar(e) {
  if (alCambiarImpresion(e)) return
  if (!e.target.matches?.('[data-etq-fecha]')) return
  E.fecha = e.target.value
  repintar()
}

/** Para Ultron y el buscador: las etiquetas cargadas. */
export const todas = () => E.sets
