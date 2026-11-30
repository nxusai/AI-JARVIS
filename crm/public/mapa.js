// El mapa de Estados Unidos de cada empresa: dónde está, dónde ya tiene
// clientes y dónde hay prospectos o leads.
//
// · El Abuelito INC: sus clientes y prospectos salen de Abuelito GO (función
//   "mapa", solo lectura).
// · Mi Semago: los clientes y distribuidores que se agregan aquí a mano, y sus
//   leads (de WhatsApp) contados por estado.
// Cada estado se pinta más fuerte entre más clientes tiene; tocarlo acerca el
// mapa (con sus condados) y la lista de al lado cambia a sus ciudades.
//
// Sin Google Maps ni llaves: el dibujo de los estados es público (us-atlas) y
// se dibuja aquí mismo con d3-geo.

const CDN = 'https://cdn.jsdelivr.net/npm'
const ANCHO = 975
const ALTO = 610
const ESTADOS = {
  Alabama: 'AL', Alaska: 'AK', Arizona: 'AZ', Arkansas: 'AR', California: 'CA', Colorado: 'CO', Connecticut: 'CT', Delaware: 'DE', 'District of Columbia': 'DC', Florida: 'FL', Georgia: 'GA', Hawaii: 'HI', Idaho: 'ID', Illinois: 'IL', Indiana: 'IN', Iowa: 'IA', Kansas: 'KS', Kentucky: 'KY', Louisiana: 'LA', Maine: 'ME', Maryland: 'MD', Massachusetts: 'MA', Michigan: 'MI', Minnesota: 'MN', Mississippi: 'MS', Missouri: 'MO', Montana: 'MT', Nebraska: 'NE', Nevada: 'NV', 'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY', 'North Carolina': 'NC', 'North Dakota': 'ND', Ohio: 'OH', Oklahoma: 'OK', Oregon: 'OR', Pennsylvania: 'PA', 'Rhode Island': 'RI', 'South Carolina': 'SC', 'South Dakota': 'SD', Tennessee: 'TN', Texas: 'TX', Utah: 'UT', Vermont: 'VT', Virginia: 'VA', Washington: 'WA', 'West Virginia': 'WV', Wisconsin: 'WI', Wyoming: 'WY', 'Puerto Rico': 'PR',
}
const NOMBRE_ESTADO = Object.fromEntries(Object.entries(ESTADOS).map(([n, a]) => [a, n]))
// Cada estado con su propio color (el ángulo de oro reparte los tonos para que no se repitan).
const ORDEN_ESTADOS = Object.values(ESTADOS)
export const colorEstado = (ab) => `hsl(${Math.round((Math.max(0, ORDEN_ESTADOS.indexOf(ab)) * 137.508) % 360)} 72% 56%)`
const MARCAS = {
  abuelito: { nombre: 'El Abuelito INC', color: '#f59e0b', capas: { cliente: ['Clientes', '#f59e0b'], prospecto: ['Prospectos', '#38bdf8'], dejo: ['Dejaron de comprar', '#f43f5e'] } },
  'mi-semago': { nombre: 'Mi Semago', color: '#2dd4bf', capas: { cliente: ['Clientes', '#2dd4bf'], distribuidor: ['Distribuidores', '#a78bfa'], prospecto: ['Prospectos', '#38bdf8'] } },
}

let c
let geo = null // { d3, topo, estados, malla, nacion }
let condados = null
let estado = { zoom: '', capas: null, colorear: 'clientes', sel: null, cargando: false, error: '' }
let datos = { abuelito: null, 'mi-semago': null }
let vb = [0, 0, ANCHO, ALTO]

export function montar(herramientas) {
  c = herramientas
  document.addEventListener('click', alClic)
}

const S = () => c.S
const D = () => c.D()
const h = (s) => c.h(s)

/** Qué marca se ve: la del selector de arriba, o la que se eligió aquí. */
function marca() {
  const s = S()
  if (s.marca) return s.marca
  return s.mapaMarca || 'abuelito'
}

async function librerias() {
  if (geo) return geo
  const [d3, topo, us] = await Promise.all([import(`${CDN}/d3-geo@3.1.1/+esm`), import(`${CDN}/topojson-client@3.1.0/+esm`), fetch(`${CDN}/us-atlas@3.0.1/states-albers-10m.json`).then((r) => r.json())])
  const estados = topo.feature(us, us.objects.states).features
  geo = {
    d3,
    topo,
    us,
    estados,
    malla: topo.mesh(us, us.objects.states, (a, b) => a !== b),
    nacion: topo.feature(us, us.objects.nation),
    camino: d3.geoPath(),
    proy: d3.geoAlbersUsa().scale(1300).translate([487.5, 305]),
  }
  return geo
}

/** Estado de dos letras de "Houston, TX" o "Houston, Texas". */
export function estadoDe(texto) {
  const t = String(texto || '').trim()
  const m = t.match(/,\s*([A-Za-z]{2})\.?\s*(\d{5})?\s*$/)
  if (m && NOMBRE_ESTADO[m[1].toUpperCase()]) return m[1].toUpperCase()
  for (const [n, a] of Object.entries(ESTADOS)) if (new RegExp(`\\b${n}\\b`, 'i').test(t)) return a
  return ''
}

async function cargarDatos(m) {
  if (datos[m]) return datos[m]
  if (m === 'abuelito') {
    const r = await D().mapaAbuelito()
    datos[m] = { puntos: r.puntos.map((p) => ({ ...p, tipo: p.tipo === 'inactivo' ? 'dejo' : p.tipo })), al: r.al, leads: {} }
  } else {
    const puntos = D().mapaPuntos ? await D().mapaPuntos() : []
    const leads = {}
    for (const l of S().leads ?? []) {
      const e = estadoDe(l.ciudad)
      if (e) leads[e] = (leads[e] ?? 0) + 1
    }
    datos[m] = { puntos, leads, al: new Date().toISOString() }
  }
  return datos[m]
}

export function olvidar() {
  datos = { abuelito: null, 'mi-semago': null }
}

// -- la vista -------------------------------------------------------------------

export function vista() {
  const m = marca()
  const conf = MARCAS[m]
  estado.capas ??= {}
  estado.capas[m] ??= Object.fromEntries(Object.keys(conf.capas).map((k) => [k, true]))
  const elegir = S().marca ? '' : `<div class="segmento">${Object.entries(MARCAS).map(([k, x]) => `<button class="${k === m ? 'on' : ''}" data-mapa-marca="${k}">${x.nombre}</button>`).join('')}</div>`
  return `
    <div class="fiesta-cabeza">
      <div><h2>🗺️ Mapa · ${h(conf.nombre)}</h2><p class="ayuda">${m === 'abuelito' ? 'Los clientes y prospectos de <b>Abuelito GO</b>, en vivo (solo lectura).' : 'Los clientes y distribuidores de Mi Semago, y sus leads por estado.'} Toca un estado para acercarte.</p></div>
      <div class="fiesta-botones">${elegir}
        ${m === 'mi-semago' && c.esEquipo() ? '<button class="btn chico principal" data-mapa-accion="agregar">+ Agregar al mapa</button>' : ''}
        <button class="btn chico" data-mapa-accion="recargar">↻ Actualizar</button></div>
    </div>
    <div class="mapa-caja" style="--marca:${conf.color}">
      <div class="mapa-lienzo">
        <div class="mapa-capas">${Object.entries(conf.capas)
          .map(([k, [n, col]]) => `<button class="mapa-capa ${estado.capas[m][k] ? 'on' : ''}" data-mapa-capa="${k}" style="--c:${col}"><i></i>${n}</button>`)
          .join('')}${m === 'mi-semago' ? `<button class="mapa-capa ${estado.colorear === 'leads' ? 'on' : ''}" data-mapa-colorear style="--c:#facc15"><i></i>Colorear por leads</button>` : ''}</div>
        <div id="mapa-svg" class="mapa-svg"><div class="cargando">Cargando el mapa…</div></div>
        ${estado.zoom ? `<button class="btn chico mapa-volver" data-mapa-accion="alejar">← Todo el país</button>` : ''}
        <div class="mapa-leyenda"><span>Cada estado con su color · más vivo = más ${m === 'mi-semago' && estado.colorear === 'leads' ? 'leads' : 'clientes'}</span></div>
      </div>
      <aside class="mapa-lado" id="mapa-lado"></aside>
    </div>`
}

/** Después de pintar la vista: dibujar. */
export async function despues() {
  const caja = document.getElementById('mapa-svg')
  if (!caja) return
  const m = marca()
  try {
    const [g, d] = await Promise.all([librerias(), cargarDatos(m)])
    if (!document.getElementById('mapa-svg') || marca() !== m) return
    dibujar(g, d, m)
  } catch (err) {
    caja.innerHTML = `<div class="vacio-msg">${h(/AG_SERVICE_KEY/.test(err.message) ? 'Falta conectar Abuelito GO: Eduardo pone su llave en Netlify (AG_SERVICE_KEY).' : err.message || 'No se pudo cargar el mapa')}</div>`
  }
}

function conteos(d, m) {
  const capas = estado.capas[m]
  const visibles = d.puntos.filter((p) => capas[p.tipo] !== false)
  const porEstado = {}
  for (const p of visibles) {
    if (!p.estado) continue
    const e = (porEstado[p.estado] ??= { total: 0 })
    e.total++
    e[p.tipo] = (e[p.tipo] ?? 0) + 1
  }
  return { visibles, porEstado }
}

function posicion(g, p, centros) {
  if (typeof p.lat === 'number' && typeof p.lng === 'number') {
    const xy = g.proy([p.lng, p.lat])
    if (xy) return xy
  }
  const cen = centros[p.estado]
  if (!cen) return null
  // Sin coordenadas: cerca del centro de su estado (un poco movido para que no se encimen).
  let n = 0
  for (const ch of String(p.id)) n = (n * 31 + ch.charCodeAt(0)) % 9973
  return [cen[0] + ((n % 13) - 6) * 2.2, cen[1] + ((Math.floor(n / 13) % 13) - 6) * 2.2]
}

function dibujar(g, d, m) {
  const conf = MARCAS[m]
  const { visibles, porEstado } = conteos(d, m)
  const valor = (ab) => (m === 'mi-semago' && estado.colorear === 'leads' ? d.leads[ab] ?? 0 : porEstado[ab]?.[m === 'abuelito' ? 'cliente' : 'total'] ?? 0)
  const max = Math.max(1, ...g.estados.map((f) => valor(ESTADOS[f.properties.name])))
  const centros = Object.fromEntries(g.estados.map((f) => [ESTADOS[f.properties.name], g.camino.centroid(f)]))
  // Su color, más vivo entre más clientes (o leads) tiene; sin nadie, apagado.
  const relleno = (ab, v) => `color-mix(in srgb, ${colorEstado(ab)} ${v ? Math.round(38 + 57 * Math.sqrt(v / max)) : 16}%, #0b1230)`
  const caja = document.getElementById('mapa-svg')
  const zoomF = estado.zoom ? g.estados.find((f) => ESTADOS[f.properties.name] === estado.zoom) : null
  const objetivo = zoomF ? encuadre(g.camino.bounds(zoomF)) : [0, 0, ANCHO, ALTO]
  const k = objetivo[2] / ANCHO
  const puntos = visibles
    .map((p) => [p, posicion(g, p, centros)])
    .filter(([, xy]) => xy)
    .sort(([a], [b]) => (a.tipo === 'cliente') - (b.tipo === 'cliente'))
  caja.innerHTML = `<svg viewBox="${vb.join(' ')}" role="img" aria-label="Mapa de Estados Unidos · ${h(conf.nombre)}">
    <defs><filter id="mapa-brillo" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${2.2 * k}"/></filter></defs>
    <path class="mapa-nacion" d="${g.camino(g.nacion)}"/>
    <g class="mapa-estados">${g.estados
      .map((f) => {
        const ab = ESTADOS[f.properties.name]
        const v = valor(ab)
        return `<path d="${g.camino(f)}" fill="${relleno(ab, v)}" data-mapa-estado="${ab}" class="${estado.zoom === ab ? 'sel' : ''}"><title>${h(f.properties.name)}: ${v} ${m === 'mi-semago' && estado.colorear === 'leads' ? 'leads' : 'clientes'}</title></path>`
      })
      .join('')}</g>
    <path class="mapa-malla" d="${g.camino(g.malla)}" style="stroke-width:${0.8 * k}"/>
    <g id="mapa-condados"></g>
    <g class="mapa-puntos">${puntos
      .map(([p, [x, y]]) => {
        const col = conf.capas[p.tipo]?.[1] ?? conf.color
        const r = (p.tipo === 'cliente' || p.tipo === 'distribuidor' ? 3.2 : 2.6) * Math.max(k, 0.12) * (zoomF ? 1.8 : 1)
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${col}" class="${p.tipo === 'prospecto' ? 'hueco' : ''}" style="--c:${col};stroke-width:${(0.6 * k).toFixed(2)}" data-mapa-punto="${h(p.id)}"><title>${h(p.nombre)}${p.ciudad ? ` · ${h(p.ciudad)}` : ''}${p.estado ? `, ${p.estado}` : ''}</title></circle>`
      })
      .join('')}</g>
    ${!zoomF ? Object.entries(porEstado).filter(([, x]) => x.total >= Math.max(3, max * 0.2)).map(([ab, x]) => (centros[ab] ? `<text class="mapa-num" x="${centros[ab][0]}" y="${centros[ab][1]}">${x.total}</text>` : '')).join('') : ''}
  </svg>`
  animar(objetivo)
  if (zoomF) dibujarCondados(zoomF, k)
  lado(d, m, porEstado, visibles)
}

function encuadre([[x0, y0], [x1, y1]]) {
  const w = x1 - x0
  const hh = y1 - y0
  const pad = 0.18
  let W = w * (1 + pad * 2)
  let H = hh * (1 + pad * 2)
  if (W / H > ANCHO / ALTO) H = (W * ALTO) / ANCHO
  else W = (H * ANCHO) / ALTO
  return [x0 + w / 2 - W / 2, y0 + hh / 2 - H / 2, W, H]
}

function animar(objetivo) {
  const svg = document.querySelector('#mapa-svg svg')
  if (!svg) return
  const desde = [...vb]
  const t0 = performance.now()
  const dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650
  const paso = (t) => {
    const a = dur ? Math.min(1, (t - t0) / dur) : 1
    const e = a < 0.5 ? 4 * a * a * a : 1 - (-2 * a + 2) ** 3 / 2
    vb = desde.map((v, i) => v + (objetivo[i] - v) * e)
    svg.setAttribute('viewBox', vb.join(' '))
    if (a < 1) requestAnimationFrame(paso)
  }
  requestAnimationFrame(paso)
}

async function dibujarCondados(f, k) {
  try {
    if (!condados) condados = await fetch(`${CDN}/us-atlas@3.0.1/counties-albers-10m.json`).then((r) => r.json())
    const g = document.getElementById('mapa-condados')
    if (!g) return
    const fips = String(f.id).padStart(2, '0')
    const malla = geo.topo.mesh(condados, condados.objects.counties, (a, b) => a !== b && String(a.id).padStart(5, '0').startsWith(fips) && String(b.id).padStart(5, '0').startsWith(fips))
    g.innerHTML = `<path class="mapa-condados" d="${geo.camino(malla)}" style="stroke-width:${(0.9 * k).toFixed(2)}"/>`
  } catch {}
}

function lado(d, m, porEstado, visibles) {
  const conf = MARCAS[m]
  const el = document.getElementById('mapa-lado')
  if (!el) return
  const clientes = visibles.filter((p) => p.tipo === 'cliente' || p.tipo === 'distribuidor').length
  const estadosCon = Object.keys(porEstado).length
  const sel = estado.sel && d.puntos.find((p) => p.id === estado.sel)
  let lista
  if (estado.zoom) {
    const aqui = visibles.filter((p) => p.estado === estado.zoom)
    const ciudades = {}
    for (const p of aqui) ciudades[p.ciudad || 'Sin ciudad'] = (ciudades[p.ciudad || 'Sin ciudad'] ?? 0) + 1
    const top = Object.entries(ciudades).sort((a, b) => b[1] - a[1])
    const maxC = Math.max(1, ...top.map(([, n]) => n))
    lista = `<h3>${h(NOMBRE_ESTADO[estado.zoom] ?? estado.zoom)}</h3>
      <div class="mapa-cifras"><div><b>${aqui.length}</b><span>en el mapa</span></div><div><b>${top.length}</b><span>ciudades</span></div>${m === 'mi-semago' ? `<div><b>${d.leads[estado.zoom] ?? 0}</b><span>leads</span></div>` : ''}</div>
      <div class="mapa-lista">${top.map(([n, v]) => `<div class="mapa-fila"><span>${h(n)}</span><i style="width:${Math.round((v / maxC) * 100)}%"></i><b>${v}</b></div>`).join('') || '<p class="ayuda">Nadie todavía.</p>'}</div>
      <div class="mapa-lista nombres">${aqui
        .slice(0, 80)
        .map((p) => `<button class="mapa-nombre" data-mapa-punto="${h(p.id)}"><i style="background:${conf.capas[p.tipo]?.[1] ?? conf.color}"></i>${h(p.nombre)}<small>${h(p.ciudad)}</small></button>`)
        .join('')}</div>`
  } else {
    const filas = Object.entries(porEstado).sort((a, b) => b[1].total - a[1].total)
    const maxE = Math.max(1, ...filas.map(([, x]) => x.total))
    lista = `<h3>Por estado</h3>
      <div class="mapa-cifras"><div><b>${clientes}</b><span>${m === 'abuelito' ? 'clientes' : 'clientes y dist.'}</span></div><div><b>${estadosCon}</b><span>estados</span></div>${m === 'mi-semago' ? `<div><b>${Object.values(d.leads).reduce((a, b) => a + b, 0)}</b><span>leads</span></div>` : `<div><b>${visibles.filter((p) => p.tipo === 'prospecto').length}</b><span>prospectos</span></div>`}</div>
      <div class="mapa-lista">${
        filas.length
          ? filas.map(([ab, x]) => `<button class="mapa-fila" data-mapa-estado="${ab}"><span><em class="mapa-color" style="background:${colorEstado(ab)}"></em>${h(NOMBRE_ESTADO[ab] ?? ab)}</span><i style="width:${Math.round((x.total / maxE) * 100)}%;background:${colorEstado(ab)}"></i><b>${x.total}</b></button>`).join('')
          : `<p class="ayuda">${m === 'mi-semago' ? 'Todavía no hay nadie en el mapa. Toca “+ Agregar al mapa”.' : 'Sin datos.'}</p>`
      }</div>
      ${visibles.some((p) => !p.estado) ? `<p class="ayuda">${visibles.filter((p) => !p.estado).length} sin estado (les falta ciudad, estado o ZIP en ${m === 'abuelito' ? 'Abuelito GO' : 'el mapa'}).</p>` : ''}
      ${m === 'mi-semago' && Object.keys(d.leads).length ? `<h3 style="margin-top:14px">Leads por estado</h3><div class="mapa-lista">${Object.entries(d.leads).sort((a, b) => b[1] - a[1]).map(([ab, n]) => `<button class="mapa-fila leads" data-mapa-estado="${ab}"><span>${h(NOMBRE_ESTADO[ab] ?? ab)}</span><b>${n}</b></button>`).join('')}</div>` : ''}`
  }
  const info = sel
    ? `<div class="mapa-info"><b>${h(sel.nombre)}</b><span>${h([sel.ciudad, sel.estado].filter(Boolean).join(', '))} · ${h(conf.capas[sel.tipo]?.[0]?.replace(/s$/, '') ?? sel.tipo)}</span>
       <div class="v-botones">${typeof sel.lat === 'number' ? `<a class="btn chico" href="https://www.google.com/maps/search/?api=1&query=${sel.lat},${sel.lng}" target="_blank" rel="noopener">Abrir en Google Maps ↗</a>` : ''}
       ${m === 'mi-semago' && c.esAdmin() ? `<button class="btn chico peligro" data-mapa-borrar="${h(sel.id)}">Quitar del mapa</button>` : ''}<button class="btn chico fantasma" data-mapa-accion="cerrar-info">✕</button></div></div>`
    : ''
  el.innerHTML = `${info}${lista}<p class="ayuda mapa-al">Actualizado ${c.fecha(d.al, true)}</p>`
}

// -- agregar (Mi Semago) ------------------------------------------------------------

/** "…/@40.91,-74.17,15z", "?q=40.91,-74.17" o "40.91, -74.17" → { lat, lng } */
export function coordenadas(t) {
  const s = String(t || '')
  const m = s.match(/@(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/) || s.match(/[?&](?:q|query|ll)=(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/) || s.match(/^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/)
  if (!m) return null
  const lat = Number(m[1])
  const lng = Number(m[2])
  return lat > 15 && lat < 72 && lng > -180 && lng < -60 ? { lat, lng } : null
}

function formAgregar() {
  const opciones = Object.entries(NOMBRE_ESTADO)
    .sort((a, b) => a[1].localeCompare(b[1]))
    .map(([a, n]) => `<option value="${a}" ${a === estado.zoom ? 'selected' : ''}>${h(n)}</option>`)
    .join('')
  c.abrirVentana(
    'Agregar al mapa de Mi Semago',
    `<form id="mapa-form">
      <div class="campo"><label for="mp-nombre">Nombre</label><input id="mp-nombre" type="text" maxlength="120" required placeholder="Distribuidora El Sol"></div>
      <div class="campo"><label for="mp-tipo">Qué es</label><select id="mp-tipo"><option value="cliente">Cliente</option><option value="distribuidor">Distribuidor</option><option value="prospecto">Prospecto</option></select></div>
      <div class="campo"><label for="mp-ciudad">Ciudad</label><input id="mp-ciudad" type="text" maxlength="80" placeholder="Houston"></div>
      <div class="campo"><label for="mp-estado">Estado</label><select id="mp-estado" required><option value="">Elige…</option>${opciones}</select></div>
      <div class="campo"><label for="mp-donde">Link de Google Maps (opcional)</label><input id="mp-donde" type="text" placeholder="Pega el link del lugar para ponerlo exacto"><span class="ayuda">Sin link, el punto va en su estado.</span></div>
      <button class="btn principal grande" style="width:100%" data-ocupado="Guardando…">Agregar</button>
    </form>`,
    { chica: true },
  )
  document.getElementById('mapa-form').addEventListener('submit', async (e) => {
    e.preventDefault()
    const v = (id) => document.getElementById(id).value.trim()
    const donde = v('mp-donde')
    const xy = donde ? coordenadas(donde) : null
    if (donde && !xy) return c.avisar('No encontré las coordenadas en ese link. Ábrelo en Google Maps, toca el lugar y copia el link de la barra (el que trae @…).', true)
    if (!v('mp-estado')) return c.avisar('Elige el estado', true)
    await c.ocupado(e.submitter, async () => {
      try {
        await D().agregarPunto({ marca: 'mi-semago', nombre: v('mp-nombre'), tipo: v('mp-tipo'), ciudad: v('mp-ciudad'), estado: v('mp-estado'), lat: xy?.lat ?? null, lng: xy?.lng ?? null })
        datos['mi-semago'] = null
        c.cerrarVentana()
        c.avisar('Agregado al mapa')
        c.pintarVista()
      } catch (err) {
        c.falla(err)
      }
    })
  })
}

// -- clics ------------------------------------------------------------------------

async function alClic(e) {
  const b = e.target.closest('[data-mapa-estado], [data-mapa-punto], [data-mapa-accion], [data-mapa-capa], [data-mapa-marca], [data-mapa-colorear], [data-mapa-borrar]')
  if (!b || !c || !document.getElementById('mapa-svg')) return
  const d = b.dataset
  try {
    if (d.mapaMarca) {
      S().mapaMarca = d.mapaMarca
      estado.zoom = ''
      estado.sel = null
      vb = [0, 0, ANCHO, ALTO]
      return c.pintarVista()
    }
    if (d.mapaEstado) {
      estado.zoom = estado.zoom === d.mapaEstado && b.tagName === 'path' ? '' : d.mapaEstado
      estado.sel = null
      return c.pintarVista()
    }
    if (d.mapaPunto) {
      estado.sel = d.mapaPunto
      const m = marca()
      const dd = datos[m]
      if (dd) lado(dd, m, conteos(dd, m).porEstado, conteos(dd, m).visibles)
      document.getElementById('mapa-lado')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      return
    }
    if (d.mapaCapa) {
      const m = marca()
      estado.capas[m][d.mapaCapa] = !estado.capas[m][d.mapaCapa]
      return c.pintarVista()
    }
    if (d.mapaColorear !== undefined) {
      estado.colorear = estado.colorear === 'leads' ? 'clientes' : 'leads'
      return c.pintarVista()
    }
    if (d.mapaAccion === 'alejar') {
      estado.zoom = ''
      estado.sel = null
      return c.pintarVista()
    }
    if (d.mapaAccion === 'cerrar-info') {
      estado.sel = null
      return c.pintarVista()
    }
    if (d.mapaAccion === 'recargar') {
      datos[marca()] = null
      return c.pintarVista()
    }
    if (d.mapaAccion === 'agregar') return formAgregar()
    if (d.mapaBorrar) {
      const p = datos['mi-semago']?.puntos.find((x) => x.id === d.mapaBorrar)
      if (!(await c.preguntar('Quitar del mapa', `¿Quitar “${p?.nombre ?? ''}” del mapa?`, { boton: 'Quitar', peligro: true }))) return
      await D().borrarPunto(d.mapaBorrar)
      datos['mi-semago'] = null
      estado.sel = null
      return c.pintarVista()
    }
  } catch (err) {
    c.falla(err)
  }
}
