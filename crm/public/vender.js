// Contenido para vender: el material que las vendedoras comparten con sus
// clientes (promos, precios, fotos de producto, videos), lo que piden cuando
// les falta algo y, para Eduardo y Senen, quién lo usa (con fecha y hora).
//
// · La vendedora entra desde su portal de Abuelito GO y SOLO ve esto: lo de
//   "vendedoras" o "las dos", de sus empresas y sin vencer (lo cuida la base).
// · El equipo (con el acceso "contenido") sube cada pieza y dice para quién es.
// · Quien tiene el acceso "vendedoras" ve el ranking y el historial.
//
// La página principal (app.js) le pasa sus herramientas en `c` (montar()).

const TIPOS = { promo: ['Promos', '🏷️'], precio: ['Precios', '💲'], producto: ['Productos', '🧀'], video: ['Videos', '🎬'], otro: ['Otros', '📎'] }
const PARA = { vendedoras: 'Vendedoras', redes: 'Redes', ambas: 'Las dos' }
const ESTADO_PEDIDO = { pedido: 'Pedido', en_proceso: 'En proceso', listo: 'Listo' }
const ACCION = { vio: 'abrió', descargo: 'descargó', compartio: 'compartió', copio: 'copió el texto de', sirvio: 'dijo que le sirvió', no_sirvio: 'dijo que no le sirvió' }

let c // herramientas de app.js
const miniaturas = new Map() // id del archivo → url
const archivosListos = new Map() // id del archivo → File (para compartir al instante)

export function montar(herramientas) {
  c = herramientas
  document.addEventListener('click', alClic)
}

const S = () => c.S
const D = () => c.D()
const h = (s) => c.h(s)
const hoyEste = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' })
const vencida = (x) => Boolean(x.vence && x.vence < hoyEste())
const nombreDe = (id) => c.quien(id)
const esImagen = (a) => /^image\//.test(a?.tipo_mime || '') || /\.(png|jpe?g|webp|gif|svg)$/i.test(a?.nombre || '')
const esVideo = (a) => /^video\//.test(a?.tipo_mime || '') || /\.(mp4|mov|m4v|webm)$/i.test(a?.nombre || '')
const primerArchivo = (x) => (x.archivos ?? [])[0]

export const suboContenido = () => c.esAdmin() || (c.esEquipo() && c.tengo('contenido'))
export const veoVendedoras = () => c.tengo('vendedoras')

/** Lo que se carga al entrar (según lo que la persona puede ver). */
export async function cargar() {
  const s = S()
  const [piezas, pedidos, ranking, usos] = await Promise.all([
    D().piezas ? D().piezas() : [],
    D().pedidosContenido ? D().pedidosContenido() : [],
    veoVendedoras() && D().ranking ? D().ranking() : [],
    D().usos && (veoVendedoras() || c.esVendedora()) ? D().usos() : [],
  ])
  Object.assign(s, { piezas, pedidosC: pedidos, rankingV: ranking, usosV: usos })
  s.cTab ??= 'ver'
  s.cTipo ??= ''
  s.cPara ??= ''
  s.cVend ??= ''
}

/** Las pestañas de la sección (en el celular de la vendedora van en la barra de abajo). */
export function pestanas() {
  if (c.esVendedora()) return [['ver', 'Contenido', '🗂️'], ['pedir', 'Pedir', '➕'], ['mis', 'Mis pedidos', '📬']]
  const t = [['ver', 'Contenido', '🗂️']]
  if (suboContenido() || veoVendedoras()) t.push(['pedidos', 'Pedidos', '📬'])
  if (veoVendedoras()) t.push(['ranking', 'Vendedoras', '🏆'], ['historial', 'Historial', '🕒'])
  return t
}

function piezasVisibles() {
  const s = S()
  return (s.piezas ?? []).filter(
    (x) =>
      c.enMarca(x.empresa_id) &&
      (!s.cTipo || x.tipo === s.cTipo) &&
      (c.esVendedora() || !s.cPara || x.para === s.cPara || (s.cPara !== 'redes' && x.para === 'ambas')) &&
      (c.esVendedora() || s.cVencidas || (!vencida(x) && x.activa)),
  )
}

function etiquetaVence(x) {
  if (!x.activa) return '<span class="chip">Escondida</span>'
  if (!x.vence) return ''
  if (vencida(x)) return '<span class="chip urgente">Venció</span>'
  const dias = Math.round((new Date(`${x.vence}T12:00:00`) - new Date(`${hoyEste()}T12:00:00`)) / 864e5)
  return `<span class="chip v-vence">${dias === 0 ? 'Vence hoy' : dias === 1 ? 'Vence mañana' : `Vence en ${dias} días`}</span>`
}

function tarjeta(x) {
  const a = primerArchivo(x)
  const [tipo, ico] = TIPOS[x.tipo] ?? TIPOS.otro
  const mini = a && esImagen(a) ? `<img alt="" data-mini="${a.id}" ${miniaturas.has(a.id) ? `src="${miniaturas.get(a.id)}"` : ''}>` : `<span class="v-ico">${a && esVideo(a) ? '▶' : ico}</span>`
  return `<button class="v-card" data-v-abrir="${x.id}" style="--color-emp:${c.color(x.empresa_id)}">
    <div class="v-mini">${mini}${a && esVideo(a) ? '<i class="v-play">▶</i>' : ''}</div>
    <div class="v-info">
      <b>${h(x.titulo)}</b>
      <span class="v-chips"><span class="chip">${ico} ${tipo.replace(/s$/, '')}</span>${c.esVendedora() ? '' : `<span class="chip v-para-${x.para}">${PARA[x.para]}</span>`}${etiquetaVence(x)}</span>
      <small>${h(c.empresa(x.empresa_id).nombre)} · ${c.fecha(x.creada)}</small>
    </div>
  </button>`
}

export function vista() {
  const s = S()
  const tabs = pestanas()
  if (!tabs.some(([k]) => k === s.cTab)) s.cTab = 'ver'
  const cuerpo = { ver: vistaVer, pedir: vistaPedir, mis: vistaMis, pedidos: vistaPedidos, ranking: vistaRanking, historial: vistaHistorial }[s.cTab] ?? vistaVer
  const ocultarTabs = c.esVendedora() && c.esMovil()
  return `
    ${c.esVendedora() ? `<div class="v-hola"><b>Hola, ${h(c.primerNombre(s.yo.nombre))} 👋</b><span>Aquí está el material para vender. Compártelo con tus clientes en un toque.</span></div>` : `<div class="fiesta-cabeza"><div><h2>📣 Contenido para vender</h2><p class="ayuda">Todo el material en un solo lugar. Cada pieza dice si es para <b>redes</b>, para las <b>vendedoras</b> o para <b>las dos</b>; las promos se esconden solas cuando vencen.</p></div>
      <div class="fiesta-botones">${suboContenido() ? '<button class="btn principal" data-v-accion="subir">+ Subir contenido</button>' : ''}<button class="btn chico" data-v-accion="recargar">↻ Actualizar</button></div></div>`}
    ${ocultarTabs || tabs.length < 2 ? '' : `<div class="segmento v-tabs">${tabs.map(([k, n, i]) => `<button class="${s.cTab === k ? 'on' : ''}" data-v-tab="${k}">${i} ${n}${k === 'pedidos' && pendientes() ? ` <i class="pestana-num">${pendientes()}</i>` : ''}</button>`).join('')}</div>`}
    ${cuerpo()}`
}
const pendientes = () => (S().pedidosC ?? []).filter((p) => p.estado === 'pedido').length

function vistaVer() {
  const s = S()
  const lista = piezasVisibles()
  const tiposConAlgo = Object.keys(TIPOS).filter((t) => (s.piezas ?? []).some((x) => x.tipo === t && c.enMarca(x.empresa_id)))
  return `
    <div class="v-filtros">
      <button class="v-chip ${!s.cTipo ? 'on' : ''}" data-v-tipo="">Todo</button>
      ${tiposConAlgo.map((t) => `<button class="v-chip ${s.cTipo === t ? 'on' : ''}" data-v-tipo="${t}">${TIPOS[t][1]} ${TIPOS[t][0]}</button>`).join('')}
    </div>
    ${
      c.esVendedora()
        ? ''
        : `<div class="v-filtros chicos">
      <span class="ayuda">Para:</span>
      ${[['', 'Todo'], ['vendedoras', 'Vendedoras'], ['redes', 'Redes']].map(([k, n]) => `<button class="v-chip ${s.cPara === k ? 'on' : ''}" data-v-para="${k}">${n}</button>`).join('')}
      <label class="casilla" style="margin:0 0 0 8px"><input type="checkbox" data-v-vencidas ${s.cVencidas ? 'checked' : ''}> Ver vencidas y escondidas</label>
    </div>`
    }
    ${
      !lista.length
        ? `<div class="vacio-msg">${(s.piezas ?? []).length ? 'Nada con ese filtro.' : c.esVendedora() ? 'Todavía no hay contenido. Si necesitas algo, pídelo en “Pedir”.' : suboContenido() ? 'Todavía no hay contenido. Toca “+ Subir contenido”.' : 'Todavía no hay contenido.'}</div>`
        : `<div class="v-grid">${lista.map(tarjeta).join('')}</div>`
    }`
}

function vistaPedir() {
  return `
    <form id="v-form-pedir" class="seccion v-pedir">
      <h3 style="margin-top:0">¿Qué necesitas?</h3>
      <div class="v-filtros">${Object.entries(TIPOS)
        .map(([k, [n, i]], j) => `<label class="v-chip ${j === 0 ? 'on' : ''}"><input type="radio" name="v-tipo" value="${k}" ${j === 0 ? 'checked' : ''} hidden>${i} ${n.replace(/s$/, '')}</label>`)
        .join('')}</div>
      <div class="campo"><label for="v-que">Cuéntanos (qué, para qué cliente o tienda)</label><textarea id="v-que" rows="4" maxlength="1000" required placeholder="Por ejemplo: video del queso Oaxaca para enseñar en tiendas"></textarea></div>
      <div class="campo"><label for="v-cuando">¿Para cuándo?</label><input id="v-cuando" type="text" maxlength="80" placeholder="Por ejemplo: este viernes"></div>
      <button class="btn principal grande" style="width:100%" data-ocupado="Enviando…">Enviar pedido</button>
      <p class="ayuda" style="text-align:center;margin-bottom:0">Le llega al equipo. Lo ves avanzar en “Mis pedidos”.</p>
    </form>`
}

function lineaEstado(p) {
  const pasos = ['pedido', 'en_proceso', 'listo']
  const i = pasos.indexOf(p.estado)
  return `<div class="v-pasos">${pasos.map((k, j) => `<span class="${j <= i ? 'on' : ''} ${j === i ? 'ahora' : ''}">${ESTADO_PEDIDO[k]}</span>`).join('<i>→</i>')}</div>`
}

function tarjetaPedido(p, { equipo = false } = {}) {
  const pieza = p.pieza_id && (S().piezas ?? []).find((x) => x.id === p.pieza_id)
  const [, ico] = TIPOS[p.tipo] ?? TIPOS.otro
  return `<div class="tarjeta v-pedido v-est-${p.estado}">
    <div class="tarjeta-titulo">${ico} ${h(p.que)}</div>
    <div class="tarjeta-meta">${equipo ? `<span>👤 <b>${h(nombreDe(p.pedido_por))}</b></span>` : ''}<span>Pedido ${c.fecha(p.creado, true)}</span>${p.para_cuando ? `<span>Para: <b>${h(p.para_cuando)}</b></span>` : ''}</div>
    ${lineaEstado(p)}
    ${p.respuesta ? `<p class="v-resp">💬 ${h(p.respuesta)}</p>` : ''}
    <div class="v-botones">
      ${pieza ? `<button class="btn chico ok" data-v-abrir="${pieza.id}">Ver el contenido</button>` : ''}
      ${
        equipo && suboContenido()
          ? `${p.estado === 'pedido' ? `<button class="btn chico" data-v-pedido="${p.id}" data-v-estado="en_proceso">Tomarlo (en proceso)</button>` : ''}
             ${p.estado !== 'listo' ? `<button class="btn chico principal" data-v-responder="${p.id}">Subir lo que pidió</button><button class="btn chico" data-v-pedido="${p.id}" data-v-estado="listo">Marcar listo</button>` : ''}`
          : ''
      }
    </div>
  </div>`
}

function vistaMis() {
  const mios = (S().pedidosC ?? []).filter((p) => p.pedido_por === S().yo.id)
  return mios.length ? `<div class="v-lista">${mios.map((p) => tarjetaPedido(p)).join('')}</div>` : '<div class="vacio-msg">Todavía no pides nada. Si te falta algo, pídelo en “Pedir”.</div>'
}

function vistaPedidos() {
  const todos = S().pedidosC ?? []
  const orden = { pedido: 0, en_proceso: 1, listo: 2 }
  const lista = [...todos].sort((a, b) => orden[a.estado] - orden[b.estado] || String(b.creado).localeCompare(String(a.creado)))
  return lista.length ? `<div class="v-lista">${lista.map((p) => tarjetaPedido(p, { equipo: true })).join('')}</div>` : '<div class="vacio-msg">Ninguna vendedora ha pedido contenido todavía.</div>'
}

const puntos = (r) => r.compartio * 3 + r.descargo * 2 + r.copio + r.vio + r.pedidos * 2 + r.sirvio
function haceCuanto(iso) {
  if (!iso) return null
  const dias = Math.floor((Date.now() - new Date(iso)) / 864e5)
  return dias <= 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`
}

function vistaRanking() {
  const lista = [...(S().rankingV ?? [])].sort((a, b) => puntos(b) - puntos(a) || a.nombre.localeCompare(b.nombre, 'es'))
  if (!lista.length) return '<div class="vacio-msg">Todavía no entra ninguna vendedora. Aparecen aquí la primera vez que tocan “Contenido para vender” en Abuelito GO.</div>'
  const max = Math.max(1, ...lista.map(puntos))
  return `
    <p class="ayuda">Puntos de uso = compartir (3) + descargar (2) + pedir (2) + abrir, copiar y decir si le sirvió (1). Toca a una vendedora para ver su historial.</p>
    <div class="v-rank">${lista
      .map((r, i) => {
        const entro = haceCuanto(r.ultimo_acceso)
        const alerta = !entro ? 'Nunca ha entrado' : Date.now() - new Date(r.ultimo_acceso) > 7 * 864e5 ? `Sin entrar ${entro}` : ''
        return `<button class="v-rank-fila ${r.activo ? '' : 'apagado'}" data-v-vend="${r.id}">
          <span class="v-pos">${i + 1}</span>
          <span class="m-av">${h(r.nombre.slice(0, 1).toUpperCase())}</span>
          <span class="v-rank-txt"><b>${h(r.nombre)}</b>${alerta ? `<em class="v-alerta">${alerta}</em>` : `<small>Entró ${entro}</small>`}
            <small>📲 ${r.compartio} compartidos · ⬇️ ${r.descargo} descargas · 📬 ${r.pedidos} pedidos${r.sirvio || r.no_sirvio ? ` · 👍 ${r.sirvio} 👎 ${r.no_sirvio}` : ''}</small>
            <span class="v-barra"><i style="width:${Math.round((puntos(r) / max) * 100)}%"></i></span></span>
          <span class="v-pts"><b>${puntos(r)}</b><small>puntos</small></span>
        </button>`
      })
      .join('')}</div>`
}

function vistaHistorial() {
  const s = S()
  const vendedoras = s.rankingV ?? []
  const usos = (s.usosV ?? []).filter((u) => !s.cVend || u.quien === s.cVend)
  const pedidos = (s.pedidosC ?? []).filter((p) => !s.cVend || p.pedido_por === s.cVend).map((p) => ({ quien: p.pedido_por, cuando: p.creado, accion: 'pidio', texto: p.que }))
  const filas = [...usos, ...pedidos].sort((a, b) => String(b.cuando).localeCompare(String(a.cuando))).slice(0, 300)
  const titulo = (id) => (s.piezas ?? []).find((x) => x.id === id)?.titulo ?? 'una pieza que ya no está'
  return `
    <div class="barra"><select data-v-filtro-vend aria-label="Vendedora"><option value="">Todas las vendedoras</option>${vendedoras.map((v) => `<option value="${v.id}" ${s.cVend === v.id ? 'selected' : ''}>${h(v.nombre)}</option>`).join('')}</select></div>
    ${
      filas.length
        ? `<div class="v-hist">${filas.map((u) => `<div class="v-hist-fila"><time>${c.fecha(u.cuando, true)}</time><span><b>${h(nombreDe(u.quien))}</b> ${u.accion === 'pidio' ? `pidió: “${h(u.texto)}”` : `${ACCION[u.accion] ?? u.accion} <b>${h(titulo(u.pieza_id))}</b>`}</span></div>`).join('')}</div>`
        : '<div class="vacio-msg">Todavía no hay movimientos.</div>'
    }`
}

// -- miniaturas y archivos ------------------------------------------------------

/** Después de pintar: las fotos de las tarjetas, sin trabar la página. */
export async function despues() {
  for (const img of document.querySelectorAll('img[data-mini]:not([src])')) {
    const id = img.dataset.mini
    try {
      if (!miniaturas.has(id)) {
        const a = (S().piezas ?? []).flatMap((x) => x.archivos ?? []).find((y) => y.id === id)
        if (!a) continue
        miniaturas.set(id, await D().urlPieza(a))
      }
      img.src = miniaturas.get(id)
    } catch {}
  }
}

async function prepararArchivo(a) {
  if (archivosListos.has(a.id)) return archivosListos.get(a.id)
  const url = miniaturas.get(a.id) ?? (await D().urlPieza(a))
  const blob = await (await fetch(url)).blob()
  const f = new File([blob], a.nombre || 'contenido', { type: a.tipo_mime || blob.type })
  archivosListos.set(a.id, f)
  return f
}

function abrir(id) {
  const x = (S().piezas ?? []).find((y) => y.id === id)
  if (!x) return
  D().anotarUso?.(x.id, 'vio')
  const a = primerArchivo(x)
  const otros = (x.archivos ?? []).slice(1)
  c.abrirVentana(
    h(x.titulo),
    `<div class="v-hoja">
      <div class="v-vista" id="v-vista">${a ? '<div class="cargando">Cargando…</div>' : `<span class="v-ico grande">${(TIPOS[x.tipo] ?? TIPOS.otro)[1]}</span>`}</div>
      <div class="v-chips">${etiquetaVence(x)}<span class="chip">${h(c.empresa(x.empresa_id).nombre)}</span>${c.esVendedora() ? '' : `<span class="chip v-para-${x.para}">Para: ${PARA[x.para]}</span>`}</div>
      ${x.texto ? `<div class="v-texto">${h(x.texto).replace(/\n/g, '<br>')}</div>` : ''}
      ${otros.length ? `<p class="ayuda">${otros.length + 1} archivos en esta pieza.</p>` : ''}
      <div class="v-acciones">
        <button class="btn grande v-wa" data-v-compartir="${x.id}">📲 Compartir por WhatsApp</button>
        ${a ? `<button class="btn" data-v-descargar="${x.id}">⬇️ Descargar${otros.length ? ' todo' : ''}</button>` : ''}
        ${x.texto ? `<button class="btn" data-v-copiar="${x.id}">📋 Copiar texto</button>` : ''}
      </div>
      <div class="v-sirvio" id="v-sirvio"><span>¿Te sirvió?</span><button class="btn chico" data-v-sirvio="${x.id}" data-v-si="1">👍 Sí</button><button class="btn chico" data-v-sirvio="${x.id}" data-v-si="0">👎 No</button></div>
      ${
        suboContenido()
          ? `<div class="v-admin"><div class="etiqueta">Solo el equipo</div>
        <div class="v-filtros">${Object.entries(PARA).map(([k, n]) => `<button class="v-chip ${x.para === k ? 'on' : ''}" data-v-cambiar-para="${k}" data-v-id="${x.id}">${n}</button>`).join('')}</div>
        <div class="v-botones"><label class="ayuda">Vence <input type="date" data-v-vence="${x.id}" value="${x.vence ?? ''}"></label>
        <button class="btn chico" data-v-esconder="${x.id}">${x.activa ? '🙈 Esconder' : '👁 Mostrar'}</button>
        ${c.esAdmin() ? `<button class="btn chico peligro" data-v-borrar="${x.id}">Borrar</button>` : ''}</div></div>`
          : ''
      }
    </div>`,
  )
  if (!a) return
  ;(async () => {
    try {
      const url = miniaturas.get(a.id) ?? (await D().urlPieza(a))
      if (esImagen(a)) miniaturas.set(a.id, url)
      const caja = document.getElementById('v-vista')
      if (!caja) return
      caja.innerHTML = esImagen(a) ? `<img src="${url}" alt="">` : esVideo(a) ? `<video src="${url}" controls playsinline preload="metadata"></video>` : `<a class="btn" href="${url}" target="_blank" rel="noopener">Abrir ${h(a.nombre)} ↗</a>`
      // Para que "Compartir" mande el archivo al instante (el iPhone lo pide así).
      for (const y of x.archivos) prepararArchivo(y).catch(() => {})
    } catch (err) {
      const caja = document.getElementById('v-vista')
      if (caja) caja.innerHTML = `<p class="error">${h(err.message)}</p>`
    }
  })()
}

async function compartir(x) {
  const files = (x.archivos ?? []).map((a) => archivosListos.get(a.id)).filter(Boolean)
  try {
    if (files.length && navigator.canShare?.({ files })) {
      await navigator.share({ files, text: x.texto || x.titulo })
      D().anotarUso?.(x.id, 'compartio')
      return
    }
  } catch (err) {
    if (err?.name === 'AbortError') return
  }
  // En la computadora (o sin archivo): WhatsApp con el texto; el archivo se descarga para adjuntarlo.
  window.open(`https://wa.me/?text=${encodeURIComponent(x.texto || x.titulo)}`, '_blank', 'noopener')
  D().anotarUso?.(x.id, 'compartio')
  if (x.archivos?.length) {
    await descargar(x, false)
    c.avisar('Se descargó el archivo: adjúntalo en WhatsApp 📎')
  }
}

async function descargar(x, anotar = true) {
  for (const a of x.archivos ?? []) {
    const url = await D().urlPieza(a, { descargar: true })
    const link = document.createElement('a')
    link.href = url
    link.download = a.nombre || 'contenido'
    document.body.appendChild(link)
    link.click()
    link.remove()
  }
  if (anotar) D().anotarUso?.(x.id, 'descargo')
}

// -- subir --------------------------------------------------------------------

function formSubir(pedido = null) {
  const emps = c.empresasActivas().filter((e) => c.enMarca(e.id))
  const sel = pedido?.empresa_id || emps[0]?.id || ''
  c.abrirVentana(
    pedido ? 'Subir lo que pidió' : 'Subir contenido',
    `<form id="v-form-subir">
      ${pedido ? `<p class="ayuda" style="margin-top:0">Pedido de <b>${h(nombreDe(pedido.pedido_por))}</b>: “${h(pedido.que)}”. Al guardar, su pedido queda <b>Listo</b> y lo ve en “Mis pedidos”.</p>` : ''}
      <div class="campo"><label for="vs-titulo">Título</label><input id="vs-titulo" type="text" maxlength="160" required value="${h(pedido ? pedido.que.slice(0, 80) : '')}" placeholder="Promo fin de mes: quesillo"></div>
      <div class="campo"><label for="vs-empresa">Empresa</label><select id="vs-empresa">${c.opcionesEmpresa(emps, sel)}</select></div>
      <div class="campo"><label>Tipo</label><div class="v-filtros">${Object.entries(TIPOS)
        .map(([k, [n, i]]) => `<label class="v-chip ${k === (pedido?.tipo ?? 'promo') ? 'on' : ''}"><input type="radio" name="vs-tipo" value="${k}" ${k === (pedido?.tipo ?? 'promo') ? 'checked' : ''} hidden>${i} ${n.replace(/s$/, '')}</label>`)
        .join('')}</div></div>
      <div class="campo"><label>¿Para quién es?</label><div class="v-filtros">${Object.entries(PARA)
        .map(([k, n]) => `<label class="v-chip ${k === (pedido ? 'vendedoras' : 'ambas') ? 'on' : ''}"><input type="radio" name="vs-para" value="${k}" ${k === (pedido ? 'vendedoras' : 'ambas') ? 'checked' : ''} hidden>${n}</label>`)
        .join('')}</div><span class="ayuda">Las vendedoras solo ven lo de “Vendedoras” y “Las dos”.</span></div>
      <div class="campo"><label for="vs-vence">Vence (opcional: el día que deja de verse)</label><input id="vs-vence" type="date"></div>
      <div class="campo"><label for="vs-texto">Texto listo para mandar (opcional)</label><textarea id="vs-texto" rows="4" maxlength="3000" placeholder="El mensaje que la vendedora copia y manda con la imagen"></textarea></div>
      <div class="campo"><label>Archivos (imagen, video o PDF)</label><button type="button" class="btn" id="vs-elegir">📎 Elegir archivos</button><span class="ayuda" id="vs-lista">Ninguno todavía</span></div>
      <button class="btn principal grande" style="width:100%" data-ocupado="Subiendo…">Guardar</button>
    </form>`,
    { chica: true },
  )
  let archivos = []
  document.getElementById('vs-elegir').onclick = async () => {
    const fs = await c.elegirArchivos({ multiple: true, accept: 'image/*,video/*,application/pdf' })
    if (fs?.length) archivos = [...fs]
    document.getElementById('vs-lista').textContent = archivos.length ? archivos.map((f) => f.name).join(', ') : 'Ninguno todavía'
  }
  document.getElementById('v-form-subir').addEventListener('submit', async (e) => {
    e.preventDefault()
    const v = (sel) => document.querySelector(sel)?.value ?? ''
    const datos = {
      titulo: v('#vs-titulo').trim(),
      empresa_id: v('#vs-empresa'),
      tipo: v('input[name="vs-tipo"]:checked') || 'otro',
      para: v('input[name="vs-para"]:checked') || 'ambas',
      vence: v('#vs-vence') || null,
      texto: v('#vs-texto').trim(),
      pedido_id: pedido?.id ?? null,
    }
    if (!datos.titulo) return c.avisar('Ponle un título', true)
    if (!archivos.length && !datos.texto) return c.avisar('Agrega un archivo o el texto', true)
    await c.ocupado(e.submitter, async () => {
      try {
        const x = await D().subirPieza({ ...datos, archivos })
        if (pedido) await D().moverPedido(pedido.id, { estado: 'listo', pieza_id: x.id, respuesta: 'Ya está en Contenido' })
        c.cerrarVentana()
        c.avisar('Listo: ya está en Contenido')
        await recargar()
      } catch (err) {
        c.falla(err)
      }
    })
  })
}

async function recargar() {
  try {
    await cargar()
    c.pintarVista()
  } catch (err) {
    c.falla(err)
  }
}

// -- clics ----------------------------------------------------------------------

async function alClic(e) {
  const b = e.target.closest('[data-v-tab], [data-v-tipo], [data-v-para], [data-v-abrir], [data-v-accion], [data-v-compartir], [data-v-descargar], [data-v-copiar], [data-v-sirvio], [data-v-cambiar-para], [data-v-esconder], [data-v-borrar], [data-v-pedido], [data-v-responder], [data-v-vend], label.v-chip')
  if (!b || !c) return
  const d = b.dataset
  const pieza = (id) => (S().piezas ?? []).find((x) => x.id === id)
  try {
    if (b.matches('label.v-chip')) {
      // Los chips que son radios (tipo y para quién en los formularios).
      const grupo = b.closest('.v-filtros')
      grupo?.querySelectorAll('label.v-chip').forEach((x) => x.classList.toggle('on', x === b))
      return
    }
    if (d.vTab) {
      S().cTab = d.vTab
      c.pintar()
      scrollTo(0, 0)
      return
    }
    if (d.vTipo !== undefined) {
      S().cTipo = d.vTipo
      c.pintarVista()
      return
    }
    if (d.vPara !== undefined) {
      S().cPara = d.vPara
      c.pintarVista()
      return
    }
    if (d.vAbrir) return abrir(d.vAbrir)
    if (d.vVend) {
      S().cVend = d.vVend
      S().cTab = 'historial'
      c.pintar()
      return
    }
    if (d.vAccion === 'subir') return formSubir()
    if (d.vAccion === 'recargar') return recargar()
    if (d.vCompartir) return compartir(pieza(d.vCompartir))
    if (d.vDescargar) return c.ocupado(b, () => descargar(pieza(d.vDescargar)))
    if (d.vCopiar) {
      await navigator.clipboard.writeText(pieza(d.vCopiar).texto)
      D().anotarUso?.(d.vCopiar, 'copio')
      c.avisar('Texto copiado: pégalo en WhatsApp')
      return
    }
    if (d.vSirvio) {
      D().anotarUso?.(d.vSirvio, d.vSi === '1' ? 'sirvio' : 'no_sirvio')
      const caja = document.getElementById('v-sirvio')
      if (caja) caja.innerHTML = `<span>${d.vSi === '1' ? '¡Gracias! Así sabemos qué contenido sí sirve 🙌' : 'Gracias. Si te falta algo, pídelo en “Pedir”.'}</span>`
      return
    }
    if (d.vCambiarPara) {
      await D().cambiarPieza(d.vId, { para: d.vCambiarPara })
      c.cerrarVentana()
      await recargar()
      return abrir(d.vId)
    }
    if (d.vEsconder) {
      const x = pieza(d.vEsconder)
      await D().cambiarPieza(x.id, { activa: !x.activa })
      c.cerrarVentana()
      return recargar()
    }
    if (d.vBorrar) {
      const x = pieza(d.vBorrar)
      if (!(await c.preguntar('Borrar contenido', `¿Borrar “${x.titulo}” y sus archivos? No se puede deshacer.`, { boton: 'Borrar', peligro: true }))) return
      await D().borrarPieza(x)
      c.cerrarVentana()
      return recargar()
    }
    if (d.vPedido) {
      await c.ocupado(b, () => D().moverPedido(d.vPedido, { estado: d.vEstado }))
      return recargar()
    }
    if (d.vResponder) return formSubir((S().pedidosC ?? []).find((p) => p.id === d.vResponder))
  } catch (err) {
    c.falla(err)
  }
}

/** Cambios en selects y fechas de la sección. */
export async function alCambiar(e) {
  const t = e.target
  if (t.matches('[data-v-vencidas]')) {
    S().cVencidas = t.checked
    c.pintarVista()
    return true
  }
  if (t.matches('[data-v-filtro-vend]')) {
    S().cVend = t.value
    c.pintarVista()
    return true
  }
  if (t.matches('[data-v-vence]')) {
    try {
      await D().cambiarPieza(t.dataset.vVence, { vence: t.value || null })
      c.avisar('Guardado')
      await cargar()
    } catch (err) {
      c.falla(err)
    }
    return true
  }
  return false
}

/** El formulario de "Pedir" (se engancha después de pintar). */
export function engancharPedir() {
  const f = document.getElementById('v-form-pedir')
  if (!f) return
  f.addEventListener('submit', async (e) => {
    e.preventDefault()
    const tipo = document.querySelector('input[name="v-tipo"]:checked')?.value || 'otro'
    const que = document.getElementById('v-que').value.trim()
    const para_cuando = document.getElementById('v-cuando').value.trim()
    if (que.length < 3) return c.avisar('Escribe qué necesitas', true)
    await c.ocupado(e.submitter, async () => {
      try {
        await D().pedirContenido({ tipo, que, para_cuando, empresa_id: (S().yo.empresas ?? [])[0] ?? null })
        c.avisar('✅ Pedido enviado al equipo')
        S().cTab = 'mis'
        await cargar()
        c.pintar()
      } catch (err) {
        c.falla(err)
      }
    })
  })
}
