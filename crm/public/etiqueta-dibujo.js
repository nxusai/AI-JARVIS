// El dibujo de la etiqueta Zebra 4×4, igual que en el programa de la impresora
// (bridge/etiquetas/plantilla.html): el mismo código de barras GS1-128, la misma
// acomodada de textos (gs1 con código de barras y traza sin él), el mismo lote y
// sell by. Si cambia el diseño allá, cambiarlo aquí igual.

// ── Code 128 (GS1) ──
const PAT = ('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 ' +
  '123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 ' +
  '232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 ' +
  '313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 ' +
  '111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 ' +
  '111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 ' +
  '114311 411113 411311 113141 114131 311141 411131 211412 211214 211232').split(' ')
function gs1(gtin14, sell, lot) {
  const digits = '01' + gtin14 + '16' + sell + '10'
  const vals = [105, 102]
  for (let i = 0; i < digits.length; i += 2) vals.push(+digits.substr(i, 2))
  let zpl = '>;>8' + digits
  if (/^\d+$/.test(lot) && lot.length % 2 === 0) {
    for (let i = 0; i < lot.length; i += 2) vals.push(+lot.substr(i, 2))
    zpl += lot
  } else {
    vals.push(100)
    for (const ch of lot) vals.push(ch.charCodeAt(0) - 32)
    zpl += '>6' + lot
  }
  let sum = vals[0]
  for (let i = 1; i < vals.length; i++) sum += i * vals[i]
  vals.push(sum % 103)
  const widths = (vals.map((v) => PAT[v]).join('') + '2331112').split('').map(Number)
  return { widths, zpl }
}

// ── fechas y lote ──
const pad = (n) => String(n).padStart(2, '0')
const parseISO = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const mdy = (s) => {
  const d = parseISO(s)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}`
}
const yymmdd = (s) => {
  const d = parseISO(s)
  return `${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
}
function julian(s) {
  const d = parseISO(s)
  return Math.round((d - new Date(d.getFullYear(), 0, 1)) / 864e5) + 1
}
// La letra del lote es el mes, sin la I: A=ene … M=dic.
const MONTHS = 'ABCDEFGHJKLM'
export const hoyEste = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' })

/** Lote y sell by para una fecha de producción (como el programa de la Zebra). */
export function camposPara(p, fecha = hoyEste()) {
  const lot = MONTHS[parseISO(fecha).getMonth()] + String(julian(fecha)).padStart(3, '0')
  const d = parseISO(fecha)
  d.setDate(d.getDate() + (Number(p.days) || 0))
  const sell = toISO(d)
  return { lot, sell6: yymmdd(sell), sellMDY: mdy(sell), sell }
}

/** El logo con el que sale la empresa (el que tiene puesto, como en el programa). */
export function opcionesDe(c) {
  const logos = c.tipo === 'traza' ? {} : c.logos ?? {}
  const logo = c.sin_logo || c.tipo === 'traza' ? 'none' : c.logo_inicial && (logos[c.logo_inicial] || c.logo_inicial === 'texto') ? c.logo_inicial : 'none'
  const t = c.texto_inicial ?? {}
  return { logo, b: [t.b1 ?? '', t.b2 ?? '', t.b3 ?? ''].map((x) => String(x).trim()) }
}

// ── la acomodada ──
function layout(c, p, f, o) {
  const L = c.tipo === 'traza' ? layoutTraza(p, f) : layoutGs1(c, p, f, o)
  const D = c.diseno || {}
  const tam = D.tam || {}
  const txt = D.textos || {}
  const ver = D.mostrar || {}
  L.items = L.items
    .filter((it) => !it.k || ver[it.k] !== false)
    .map((it) => {
      if (it.t !== 'text' || it.auto) return it
      const m = Math.min(1.15, Math.max(0.8, Number(tam[it.k]) || 1))
      const s = it.k && typeof txt[it.k] === 'string' && txt[it.k].trim() && ['keep', 'lote_titulo', 'sell_titulo'].includes(it.k) ? txt[it.k].trim() : it.s
      return { ...it, h: Math.round(it.h * m), s }
    })
  return L
}
// ── el nombre lo más grande que quepa, y la dirección junto al logo ──
let medidor = null
function anchoDe(s, size) {
  medidor ??= document.createElement('canvas').getContext('2d')
  medidor.font = `bold ${size}px Arial, Helvetica, sans-serif`
  return medidor.measureText(s).width
}
/** El nombre en 1 o 2 renglones, el que deje la letra más grande dentro de su espacio. */
function nombreGrande(name, x, y, w, H) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const formas = [[words.join(' ')]]
  for (let i = 1; i < words.length; i++) formas.push([words.slice(0, i).join(' '), words.slice(i).join(' ')])
  let mejor = null
  for (const rows of formas) {
    const alto = rows.length === 1 ? H : (H - 4) / 2
    const unidad = Math.max(...rows.map((r) => anchoDe(r, 100))) / 100
    const size = Math.min(alto * 0.86, 104, (w - 4) / unidad)
    // Si empatan en tamaño, gana el acomodo más parejo.
    if (!mejor || size > mejor.size + 0.5 || (size > mejor.size - 0.5 && rows.length === mejor.rows.length && unidad < mejor.unidad)) mejor = { rows, size, unidad }
  }
  const h = Math.max(12, Math.floor(mejor.size / 0.86))
  const total = mejor.rows.length * h + (mejor.rows.length - 1) * 4
  const y0 = Math.round(y + (H - total) / 2)
  return mejor.rows.map((r, i) => ({ t: 'text', x, y: y0 + i * (h + 4), w, h, s: r, k: 'nombre', auto: true }))
}
/** Unas líneas de texto dentro de una caja de abajo, con la letra más grande que quepa. */
function bloque(lineas, caja, k) {
  const y = LOGO_ARRIBA
  const H = LOGO_ALTO
  for (let h = 46; h >= 16; h -= 2) {
    const size = Math.round(h * 0.86)
    const rows = []
    for (const l of lineas) {
      let cur = ''
      for (const wd of String(l).split(/\s+/)) {
        const t = (cur + ' ' + wd).trim()
        if (anchoDe(t, size) <= caja.w || !cur) cur = t
        else {
          rows.push(cur)
          cur = wd
        }
      }
      if (cur) rows.push(cur)
    }
    const total = rows.length * h + (rows.length - 1) * 4
    if (total <= H || h === 16) {
      const y0 = Math.round(y + Math.max(0, (H - total) / 2))
      return rows.map((r, i) => ({ t: 'text', x: caja.x, y: y0 + i * (h + 4), w: caja.w, h, s: r, k, auto: true }))
    }
  }
  return []
}
const TEL = /\(?\d{3}\)?[\s.-]?\d{3}[\s.-]\d{4}/
/**
 * Las etiquetas hechas antes de que la dirección tuviera su lugar: la escribían en
 * los renglones del nombre (y el nombre en "Marca"). Se acomodan solas: el nombre
 * a su lugar y la dirección y el teléfono junto al logo.
 */
export function arreglado(p) {
  if (!p || p.lineas || (p.dir ?? []).some(Boolean)) return p
  const n = [p.name1, p.name2].filter(Boolean)
  if (p.brand && TEL.test(n.join(' '))) return { ...p, name1: p.brand, name2: '', brand: '', dir: n, dir_lado: p.dir_lado || 'derecha' }
  if (p.name1 && p.name2 && TEL.test(p.name2) && !TEL.test(p.name1)) return { ...p, name2: '', dir: [p.name2], dir_lado: p.dir_lado || 'derecha' }
  return p
}
const direccionDe = (p) => (Array.isArray(p.dir) ? p.dir : []).map((x) => String(x ?? '').trim()).filter(Boolean)

function layoutGs1(c, p0, f, o) {
  const p = arreglado(p0)
  const upc = p.upc
  const gtin = '00' + upc
  const name = [p.name1, p.name2].filter(Boolean).join(' ')
  const dir = direccionDe(p)
  const bottom = o.logo !== 'none' || dir.length > 0
  const upcText = `UPC ${upc[0]} ${upc.slice(1, 6)} ${upc.slice(6, 11)} ${upc[11]}`
  const hri = `(01) ${gtin}  (16) ${f.sell6}  (10) ${f.lot}`
  // En medio: marca (si hay), el nombre con todo el espacio que quede, y el inglés (si lo pusieron).
  const medio = (x, w, y0, y1, hMarca, hIngles) => {
    const items = []
    let a = y0
    let b = y1
    if (p.brand) {
      items.push({ t: 'text', x, y: a, w, h: hMarca, s: p.brand, k: 'marca' })
      a += hMarca + 6
    }
    if (String(p.english || '').trim()) {
      b -= hIngles + 2
      items.push({ t: 'text', x, y: b, w, h: hIngles, s: p.english, k: 'ingles' })
      b -= 4
    }
    items.push(...nombreGrande(name, x, a, w, b - a))
    return items
  }
  if (!bottom)
    return {
      bc: gs1(gtin, f.sell6, f.lot),
      items: [
        { t: 'text', x: 16, y: 200, w: 780, h: 36, s: hri, k: 'codigo_texto' },
        { t: 'fill', x: 20, y: 244, w: 772, h: 5 },
        ...medio(16, 780, 256, 444, 50, 38),
        { t: 'fill', x: 20, y: 450, w: 772, h: 62 },
        { t: 'text', x: 20, y: 459, w: 772, h: 44, s: p.pack, rev: true, k: 'presentacion' },
        { t: 'box', x: 20, y: 522, w: 380, h: 124, th: 4 },
        { t: 'box', x: 412, y: 522, w: 380, h: 124, th: 4 },
        { t: 'text', x: 20, y: 530, w: 380, h: 32, s: 'LOT #', k: 'lote_titulo' },
        { t: 'text', x: 24, y: 568, w: 372, h: 70, s: f.lot, k: 'lote' },
        { t: 'text', x: 412, y: 530, w: 380, h: 32, s: 'SELL BY', k: 'sell_titulo' },
        { t: 'text', x: 416, y: 568, w: 372, h: 70, s: f.sellMDY, k: 'sell' },
        { t: 'text', x: 20, y: 656, w: 330, h: 38, s: `ITEM ${p.code}`, align: 'L', k: 'item' },
        { t: 'text', x: 360, y: 656, w: 432, h: 38, s: upcText, align: 'R', k: 'upc' },
        { t: 'fill', x: 20, y: 704, w: 772, h: 58, k: 'keep' },
        { t: 'text', x: 20, y: 712, w: 772, h: 42, s: 'KEEP REFRIGERATED', rev: true, k: 'keep' },
      ],
    }
  // Abajo: sin dirección, el logo (o el texto) como siempre. Con dirección, ella en
  // el lado que escogieron y el logo en el otro.
  const abajo = []
  let logos
  const choice = (c.logos || {})[o.logo]
  const texto = o.logo === 'texto' ? o.b.filter(Boolean) : []
  if (!dir.length) {
    if (o.logo === 'texto')
      abajo.push(
        ...[
          { t: 'text', x: 20, y: 666, w: 772, h: 38, s: o.b[0] },
          { t: 'text', x: 20, y: 716, w: 772, h: 30, s: o.b[1] },
          { t: 'text', x: 20, y: 758, w: 772, h: 30, s: o.b[2] },
        ].filter((x) => x.s),
      )
  } else {
    const lado = p.dir_lado === 'izquierda' ? 'izquierda' : 'derecha'
    const otro = lado === 'izquierda' ? 'derecha' : 'izquierda'
    if (choice?.at?.length) {
      abajo.push(...bloque(dir, CAJAS[lado], 'direccion'))
      const caja = CAJAS[otro]
      if (choice.at.length === 1) {
        const a = choice.at[0]
        const k = Math.min(1, caja.w / a.w, LOGO_ALTO / a.h)
        const w = Math.max(1, Math.round(a.w * k))
        const hh = Math.max(1, Math.round(a.h * k))
        logos = [{ i: 0, at: { x: caja.x + Math.round((caja.w - w) / 2), y: LOGO_ARRIBA + Math.round((LOGO_ALTO - hh) / 2), w, h: hh } }]
      } else {
        // Logo de dos piezas: se queda la del lado contrario a la dirección.
        const i = choice.at.findIndex((a) => (a.x + a.w / 2 < 406) === (otro === 'izquierda'))
        logos = i < 0 ? [] : [{ i, at: choice.at[i] }]
      }
    } else if (texto.length) {
      abajo.push(...bloque(dir, CAJAS[lado], 'direccion'), ...bloque(texto, CAJAS[otro]))
    } else abajo.push(...bloque(dir, CAJAS.centro, 'direccion'))
  }
  return {
    bc: gs1(gtin, f.sell6, f.lot),
    logos,
    items: [
      { t: 'text', x: 16, y: 200, w: 780, h: 32, s: hri, k: 'codigo_texto' },
      { t: 'fill', x: 20, y: 240, w: 772, h: 4 },
      ...medio(20, 772, 250, 406, 40, 28),
      { t: 'fill', x: 20, y: 410, w: 772, h: 52 },
      { t: 'text', x: 20, y: 417, w: 772, h: 38, s: p.pack, rev: true, k: 'presentacion' },
      { t: 'box', x: 20, y: 470, w: 380, h: 94, th: 3 },
      { t: 'box', x: 412, y: 470, w: 380, h: 94, th: 3 },
      { t: 'text', x: 20, y: 476, w: 380, h: 26, s: 'LOT #', k: 'lote_titulo' },
      { t: 'text', x: 24, y: 506, w: 372, h: 52, s: f.lot, k: 'lote' },
      { t: 'text', x: 412, y: 476, w: 380, h: 26, s: 'SELL BY', k: 'sell_titulo' },
      { t: 'text', x: 416, y: 506, w: 372, h: 52, s: f.sellMDY, k: 'sell' },
      { t: 'text', x: 20, y: 572, w: 330, h: 30, s: `ITEM ${p.code}`, align: 'L', k: 'item' },
      { t: 'text', x: 360, y: 572, w: 432, h: 30, s: upcText, align: 'R', k: 'upc' },
      { t: 'fill', x: 20, y: 610, w: 772, h: 44, k: 'keep' },
      { t: 'text', x: 20, y: 616, w: 772, h: 32, s: 'KEEP REFRIGERATED', rev: true, k: 'keep' },
      ...abajo,
    ],
  }
}
function layoutTraza(p, f) {
  const mid = []
  let y = 0
  const title = p.name1 || ''
  const th = title.length <= 14 ? 124 : title.length <= 20 ? 100 : 84
  const tl = rowsOf({ x: 16, y: 0, w: 780, h: th, s: title, lines: 2 }).length
  mid.push({ t: 'text', x: 16, y, w: 780, h: th, s: title, lines: 2, k: 'titulo' })
  y += tl * (th + 4) + 10
  if (p.pack) {
    mid.push({ t: 'fill', x: 20, y, w: 772, h: 78 })
    mid.push({ t: 'text', x: 24, y: y + 10, w: 764, h: 58, s: p.pack, rev: true, k: 'presentacion' })
    y += 92
  }
  for (const l of (p.lineas || []).filter(Boolean)) {
    mid.push({ t: 'text', x: 16, y, w: 780, h: 48, s: l, k: 'lineas' })
    y += 56
  }
  if (p.nota) {
    mid.push({ t: 'text', x: 16, y, w: 780, h: 34, s: p.nota, k: 'nota' })
    y += 42
  }
  const room = 560
  const top = 22
  const k = y > room ? room / y : 1
  const items = mid.map((it) => ({ ...it, y: Math.round(top + it.y * k), h: Math.round(it.h * k) }))
  const used = Math.round(y * k)
  const shift = Math.max(0, Math.round((room - used) / 2))
  items.forEach((it) => (it.y += shift))
  if (p.empaque) items.push({ t: 'text', x: 20, y: 594, w: 772, h: 44, s: `EMPAQUE: ${p.empaque}`, k: 'empaque' })
  items.push(
    { t: 'box', x: 20, y: 648, w: 380, h: 148, th: 4 },
    { t: 'box', x: 412, y: 648, w: 380, h: 148, th: 4 },
    { t: 'text', x: 20, y: 658, w: 380, h: 34, s: 'LOT', k: 'lote_titulo' },
    { t: 'text', x: 40, y: 706, w: 340, h: 80, s: f.lot, k: 'lote' },
    { t: 'text', x: 412, y: 658, w: 380, h: 34, s: 'SELL BY', k: 'sell_titulo' },
    { t: 'text', x: 432, y: 706, w: 340, h: 80, s: f.sellMDY, k: 'sell' },
  )
  return { bc: null, items }
}

function rowsOf(it) {
  medidor ??= document.createElement('canvas').getContext('2d')
  const size = Math.round(it.h * 0.86)
  const font = (s) => `bold ${s}px Arial, Helvetica, sans-serif`
  const c = medidor
  c.font = font(size)
  const words = String(it.s || '').split(/\s+/)
  const rows = []
  let cur = ''
  for (const w of words) {
    const t = (cur + ' ' + w).trim()
    if (c.measureText(t).width <= it.w || !cur) cur = t
    else {
      rows.push(cur)
      cur = w
    }
  }
  rows.push(cur)
  if (rows.length > (it.lines || 1)) rows.splice((it.lines || 1) - 1, rows.length, rows.slice((it.lines || 1) - 1).join(' '))
  return rows.map((r, i) => {
    let s = size
    c.font = font(s)
    while (c.measureText(r).width > it.w && s > 8) {
      s--
      c.font = font(s)
    }
    const tw = c.measureText(r).width
    const tx = it.align === 'L' ? it.x : it.align === 'R' ? it.x + it.w - tw : it.x + (it.w - tw) / 2
    return { s: r, size: s, x: tx, y: it.y + i * (it.h + 4) + it.h * 0.06, w: tw }
  })
}

/** ¿Se puede dibujar? (un gs1 necesita su UPC de 12 dígitos). */
export const sePuedeDibujar = (c, p) => Boolean(p) && (c.tipo === 'traza' || /^\d{12}$/.test(p.upc || ''))

/** La etiqueta en SVG (812×812 puntos = 4×4 pulgadas a 203 dpi), con lote y sell by de esa fecha. */
export function svgEtiqueta(c, p, { fecha, opciones, campos } = {}) {
  if (!sePuedeDibujar(c, p)) return null
  // campos = { lot, sell } puestos a mano (si no, salen de la fecha de producción).
  const f = campos?.lot && /^\d{4}-\d{2}-\d{2}$/.test(campos.sell || '') ? { lot: campos.lot, sell6: yymmdd(campos.sell), sellMDY: mdy(campos.sell), sell: campos.sell } : camposPara(p, fecha)
  const o = opciones ?? opcionesDe(c)
  const L = layout(c, p, f, o)
  const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch])
  const out = []
  if (L.bc) {
    const total = L.bc.widths.reduce((a, b) => a + b, 0) * 3
    let x = Math.round((812 - total) / 2)
    let bar = true
    for (const w of L.bc.widths) {
      if (bar) out.push(`<rect x="${x}" y="24" width="${w * 3}" height="170"/>`)
      x += w * 3
      bar = !bar
    }
  }
  for (const it of L.items) {
    if (it.t === 'fill') out.push(`<rect x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h}"/>`)
    else if (it.t === 'box') out.push(`<rect x="${it.x + it.th / 2}" y="${it.y + it.th / 2}" width="${it.w - it.th}" height="${it.h - it.th}" fill="none" stroke="#000" stroke-width="${it.th}"/>`)
    else for (const r of rowsOf(it)) out.push(`<text x="${r.x.toFixed(1)}" y="${r.y.toFixed(1)}" font-size="${r.size}" textLength="${r.w.toFixed(1)}" lengthAdjust="spacingAndGlyphs"${it.rev ? ' fill="#fff"' : ''}>${esc(r.s)}</text>`)
  }
  const choice = c.tipo === 'traza' ? null : (c.logos || {})[o.logo]
  if (choice?.png) for (const { i, at: a } of L.logos ?? choice.at.map((at, i) => ({ i, at }))) if (choice.png[i]) out.push(`<image x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}" href="${choice.png[i]}"/>`)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 812 812" shape-rendering="crispEdges" font-family="Arial, Helvetica, sans-serif" font-weight="bold" dominant-baseline="text-before-edge"><rect width="812" height="812" fill="#fff"/><g fill="#000">${out.join('')}</g></svg>`
}

const camposDe = (p, fecha, campos) => (campos?.lot && /^\d{4}-\d{2}-\d{2}$/.test(campos.sell || '') ? { lot: campos.lot, sell6: yymmdd(campos.sell), sellMDY: mdy(campos.sell), sell: campos.sell } : camposPara(p, fecha))
const limpioZpl = (s) => String(s ?? '').replace(/[\^~]/g, ' ')
const gfaHechos = new Map()
/** El gráfico del logo para la Zebra: el guardado, o hecho aquí del PNG (la copia guardada no lo trae). */
async function gfaDe(choice, i, dpi, at = choice.at[i]) {
  const listo = choice.gfa?.[dpi]?.[i] ?? choice.gfa?.[String(dpi)]?.[i]
  if (listo?.hex && at.w === choice.at[i].w && at.h === choice.at[i].h) return listo
  const src = choice.png?.[i]
  if (!src) return null
  const k = `${dpi}:${at.w}x${at.h}:${src}`
  if (!gfaHechos.has(k)) {
    const im = new Image()
    im.src = src
    await im.decode()
    gfaHechos.set(k, gfa(im, Math.round((at.w * dpi) / 203), Math.round((at.h * dpi) / 203)))
  }
  return gfaHechos.get(k)
}

/**
 * La etiqueta en el idioma de la Zebra (ZPL), siempre de 4×4 pulgadas: 812
 * puntos por lado en una Zebra de 203 dpi, 1218 en una de 300. Es lo mismo que
 * manda el programa de la Zebra de la oficina.
 */
export async function zplEtiqueta(c, p, { fecha, opciones, campos, copias = 1, dpi = 203 } = {}) {
  if (!sePuedeDibujar(c, p)) return null
  const d = dpi === 300 ? 300 : 203
  const r = (v) => Math.round((v * d) / 203)
  const f = camposDe(p, fecha, campos)
  const o = opciones ?? opcionesDe(c)
  const L = layout(c, p, f, o)
  const out = ['^XA', '^CI28', `^PW${r(812)}`, `^LL${r(812)}`, '^LH0,0', '^LT0', '^LS0']
  if (L.bc) {
    // Las barras van en puntos enteros: 3 por módulo a 203 dpi, 4 a 300.
    const mod = d === 300 ? 4 : 3
    const bw = L.bc.widths.reduce((a, b) => a + b, 0) * mod
    out.push(`^FO${Math.round((r(812) - bw) / 2)},${r(24)}^BY${mod},3,${r(170)}^BCN,${r(170)},N,N,N,N^FD${L.bc.zpl}^FS`)
  }
  for (const it of L.items) {
    if (it.t === 'fill') out.push(`^FO${r(it.x)},${r(it.y)}^GB${r(it.w)},${r(it.h)},${r(it.h)}^FS`)
    else if (it.t === 'box') out.push(`^FO${r(it.x)},${r(it.y)}^GB${r(it.w)},${r(it.h)},${Math.max(1, r(it.th))}^FS`)
    else
      for (const row of rowsOf(it)) {
        // La letra 0 de la Zebra es más angosta que Arial: misma altura, y un ancho que la deja dentro de su caja.
        const hh = Math.round((row.size / 0.86) * 0.92)
        const ww = Math.max(10, Math.min(hh, Math.floor(it.w / (0.62 * Math.max(1, row.s.length)))))
        out.push(`^FO${r(it.x)},${r(row.y)}^A0N,${r(hh)},${r(ww)}^FB${r(it.w)},1,0,${it.align || 'C'},0${it.rev ? '^FR' : ''}^FD${limpioZpl(row.s)}^FS`)
      }
  }
  const choice = c.tipo === 'traza' ? null : (c.logos || {})[o.logo]
  if (choice?.at)
    for (const { i, at } of L.logos ?? choice.at.map((at, i) => ({ i, at }))) {
      const g = await gfaDe(choice, i, d, at).catch(() => null)
      if (g) out.push(`^FO${r(at.x)},${r(at.y)}^GFA,${g.total},${g.total},${g.bpr},${g.hex}^FS`)
    }
  out.push(`^PQ${Math.max(1, Math.round(copias))}`, '^XZ')
  return out.join('\n')
}

// ── revisar antes de guardar (las mismas reglas que Ana Sofi: cleanProduct / cleanTraza) ──
export function upcCheck(d11) {
  let odd = 0
  let even = 0
  for (let i = 0; i < 11; i++) {
    if (i % 2 === 0) odd += +d11[i]
    else even += +d11[i]
  }
  return String((10 - ((odd * 3 + even) % 10)) % 10)
}
const EMPAQUES = ['', 'VACIO', 'REGULAR']
/** El producto listo para guardar, o el error en palabras. */
export function limpiarProducto(p, tipo) {
  const t = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n)
  const code = t(p.code, 20).toUpperCase()
  if (!/^[\w.-]{1,20}$/.test(code)) return { error: 'El código lleva de 1 a 20 letras, números, puntos o guiones (sin espacios).' }
  const days = Number(p.days)
  if (!Number.isInteger(days) || days < 1 || days > 365) return { error: 'Los días de vida (para el sell by) van de 1 a 365.' }
  if (tipo === 'traza') {
    const name1 = t(p.name1, 40).toUpperCase()
    if (!name1) return { error: 'Falta el nombre del producto (la línea grande de arriba).' }
    const lineas = (Array.isArray(p.lineas) ? p.lineas : []).map((l) => t(l, 50).toUpperCase()).filter(Boolean)
    if (lineas.length > 3) return { error: 'Máximo 3 líneas de empresa y dirección.' }
    const empaque = t(p.empaque, 10).toUpperCase().replace('VACÍO', 'VACIO')
    if (!EMPAQUES.includes(empaque)) return { error: 'El empaque es VACIO, REGULAR o nada.' }
    const nota = t(p.nota, 50).toUpperCase()
    return { producto: { code, name1, pack: t(p.pack, 40).toUpperCase(), lineas, empaque, days, ...(nota ? { nota } : {}) } }
  }
  const upc = String(p.upc ?? '').replace(/\D/g, '')
  let upcOk
  if (upc.length === 11) upcOk = upc + upcCheck(upc)
  else if (upc.length === 12) {
    if (upc[11] !== upcCheck(upc.slice(0, 11))) return { error: `El UPC ${upc} no cuadra: el último dígito debería ser ${upcCheck(upc.slice(0, 11))}. Revisa el número.` }
    upcOk = upc
  } else return { error: 'El UPC lleva 12 dígitos (o 11 y el último se calcula solo).' }
  const name1 = t(p.name1, 60).toUpperCase()
  if (!name1) return { error: 'Falta el nombre del producto.' }
  const out = { code, brand: t(p.brand, 60).toUpperCase(), name1, name2: t(p.name2, 60).toUpperCase(), english: t(p.english, 60), pack: t(p.pack, 60).toUpperCase(), upc: upcOk, days }
  // Dirección y teléfono (opcionales): van abajo, junto al logo, del lado que escojan.
  const dir = (Array.isArray(p.dir) ? p.dir : []).map((l) => t(l, 50).toUpperCase()).filter(Boolean).slice(0, 3)
  if (dir.length) {
    out.dir = dir
    out.dir_lado = p.dir_lado === 'izquierda' ? 'izquierda' : 'derecha'
  }
  return { producto: out }
}

/** Avisos de la empresa completa: códigos o UPC repetidos. */
export function repetidos(c, producto, codeAnterior = null) {
  const otros = (c.productos ?? []).filter((x) => x.code !== codeAnterior)
  if (otros.some((x) => x.code === producto.code)) return `Ya hay otro producto con el código ${producto.code} en ${c.nombre}.`
  if (producto.upc && otros.some((x) => x.upc === producto.upc)) return `Ya hay otro producto con el UPC ${producto.upc} en ${c.nombre}.`
  return null
}

/** El siguiente código libre siguiendo el patrón de la empresa (AB40 → AB41). */
export function siguienteCodigo(c) {
  const codes = (c.productos ?? []).map((p) => String(p.code))
  let mejor = null
  for (const code of codes) {
    const m = code.match(/^(.*?)(\d+)$/)
    if (!m) continue
    const n = Number(m[2])
    if (!mejor || (m[1] === mejor.pre && n > mejor.n) || (m[1] !== mejor.pre && codes.filter((x) => x.startsWith(m[1])).length > codes.filter((x) => x.startsWith(mejor.pre)).length)) mejor = { pre: m[1], n, ancho: m[2].length }
  }
  if (!mejor) return ''
  let n = mejor.n + 1
  let code = `${mejor.pre}${String(n).padStart(mejor.ancho, '0')}`
  while (codes.includes(code)) code = `${mejor.pre}${String(++n).padStart(mejor.ancho, '0')}`
  return code
}

/** Un id para una empresa nueva a partir de su nombre ("Río Lindo" → "rio-lindo"). */
export const idDeNombre = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)

/** El orden de siempre: Mi Semago y Diamond Rock primero, Otros y Laboratorio al final, lo demás alfabético. */
const PRIMERO = ['mi-semago', 'diamond-rock']
const ULTIMO = ['otros', 'laboratorio']
const rango = (id) => (PRIMERO.includes(id) ? PRIMERO.indexOf(id) - 100 : ULTIMO.includes(id) ? 100 + ULTIMO.indexOf(id) : 0)
export const ordenar = (sets) => [...sets].sort((a, b) => rango(a.id) - rango(b.id) || String(a.nombre).localeCompare(String(b.nombre), 'es'))

// ── logos (lo mismo que hace Ana Sofi con una imagen del grupo: makeLogo en el núcleo) ──
/** Dónde cabe un logo abajo de la etiqueta: todo el ancho o una mitad. */
const CAJAS = { centro: { x: 24, w: 764 }, izquierda: { x: 24, w: 372 }, derecha: { x: 416, w: 372 } }
const LOGO_ARRIBA = 662
const LOGO_ALTO = 142

async function imagenDe(archivo) {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(archivo?.type || '')) throw new Error('Sube una imagen PNG o JPG.')
  if (archivo.size > 15e6) throw new Error('La imagen pesa demasiado (máximo 15 MB).')
  const url = URL.createObjectURL(archivo)
  try {
    const im = new Image()
    im.src = url
    await im.decode()
    return im
  } catch {
    throw new Error('No pude abrir esa imagen.')
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}

/** Gris a ese tamaño, con lo transparente en blanco (como sale en papel). */
function grises(im, W, H) {
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const g = cv.getContext('2d', { willReadFrequently: true })
  g.fillStyle = '#fff'
  g.fillRect(0, 0, W, H)
  g.imageSmoothingQuality = 'high'
  g.drawImage(im, 0, 0, W, H)
  const d = g.getImageData(0, 0, W, H).data
  const px = new Uint8Array(W * H)
  for (let i = 0; i < px.length; i++) px[i] = Math.round(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2])
  return px
}
const NEGRO = 160

/** El gráfico para la Zebra (^GFA): un bit por punto, negro = 1. */
function gfa(im, W, H) {
  const px = grises(im, W, H)
  const bpr = Math.ceil(W / 8)
  const bytes = new Uint8Array(bpr * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[y * W + x] < NEGRO) bytes[y * bpr + (x >> 3)] |= 0x80 >> (x & 7)
  return { total: bytes.length, bpr, hex: [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase() }
}

/**
 * Una imagen → la pieza de logo como la guarda el programa: { png, at, gfa203, gfa300 }.
 * Blanco y negro puro (la impresora térmica no tiene grises), a 3× para que se vea fino.
 */
export async function hacerLogo(archivo, lugar = 'centro') {
  const im = await imagenDe(archivo)
  const iw = im.naturalWidth
  const ih = im.naturalHeight
  if (!iw || !ih) throw new Error('No pude leer esa imagen.')
  const caja = CAJAS[lugar] ?? CAJAS.centro
  let w = caja.w
  let h = Math.round((ih * w) / iw)
  if (h > LOGO_ALTO) {
    h = LOGO_ALTO
    w = Math.max(1, Math.round((iw * h) / ih))
  }
  const at = { x: caja.x + Math.round((caja.w - w) / 2), y: LOGO_ARRIBA + Math.round((LOGO_ALTO - h) / 2), w, h }
  const W3 = w * 3
  const H3 = h * 3
  const px = grises(im, W3, H3)
  const cv = document.createElement('canvas')
  cv.width = W3
  cv.height = H3
  const g = cv.getContext('2d')
  const out = g.createImageData(W3, H3)
  for (let i = 0; i < px.length; i++) {
    const v = px[i] < NEGRO ? 0 : 255
    out.data.set([v, v, v, 255], i * 4)
  }
  g.putImageData(out, 0, 0)
  return { png: cv.toDataURL('image/png'), at, gfa203: gfa(im, w, h), gfa300: gfa(im, Math.round((w * 300) / 203), Math.round((h * 300) / 203)) }
}

/** Junta una o dos piezas (centro, o izquierda + derecha) en la opción de logo del set. */
export function opcionLogo(nombre, piezas) {
  return { nombre: String(nombre).trim().slice(0, 40), png: piezas.map((p) => p.png), at: piezas.map((p) => p.at), gfa: { 203: piezas.map((p) => p.gfa203), 300: piezas.map((p) => p.gfa300) } }
}
