import { createHash } from 'node:crypto'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanProduct, LABELS_DIR, listClients, onLabelSave, publish, queuePrint, readClient, REMOVED_FILE, RETIRED, saveClient } from './etiquetas.mjs'

/**
 * The labels in the work center: every label set, as it is here, in the
 * etiquetas_sets table, so its "Etiquetas Zebra" page shows them all, and
 * what people add or change on that page comes back here.
 *
 *   here → there   each saved set goes up a few seconds after it is saved
 *                  (and every set at start, if it differs from what is there)
 *   there → here   a set changed on the page (origen 'crm') is applied here with
 *                  saveClient, so it keeps its history, and the program is published
 *   removed        a set removed here is marked borrado there; one the
 *                  administrator removed there is removed here (kept in its history)
 *
 * The table keeps every earlier version too (etiquetas_historial). Logos go up
 * without their printer code (gfa); a set coming back keeps the design, options
 * and logos it has here (with that code). The page only changes names, products,
 * the address lines and which logo comes by default, adds logos (with their
 * printer code, checked here before they print) or removes them, and creates
 * new companies.
 * Printing: the page's 🖨️ button (and Ultron there) leave an order in
 * etiquetas_impresiones; every few seconds this sends each new one to the
 * printer's computer the same way as when Ana Sofi is asked (queuePrint), marks
 * it sent (or why not) and tells the group. Each round also leaves the time
 * in etiquetas_estado, so the page can say whether printing works now.
 * Without internet nothing breaks: it tries again on the next round.
 *
 *   <data>/etiquetas/_centro.json   { [id]: { version, hash } } what is known to be there
 */

const STATE_FILE = join(LABELS_DIR, '_centro.json')
const ID = /^[a-z0-9][a-z0-9-]{1,39}$/
const ROUND_MS = 60_000
const SOON_MS = 3_000
const PRINT_MS = 5_000
// An order older than this is not printed: the brain was away, and nobody expects it now.
const PRINT_STALE_MS = 15 * 60_000

const cabeceras = (llave) => ({ apikey: llave, ...(/^eyJ/.test(llave) ? { authorization: `Bearer ${llave}` } : {}) })
const readJson = (f, fallback) => {
  try {
    return JSON.parse(readFileSync(f, 'utf8')) ?? fallback
  } catch {
    return fallback
  }
}
const t = (v, n) =>
  String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, n)

/** The set as it goes up: without the printer code of its logos (heavy, and the page does not need it). */
export function forCenter(c) {
  const { archivo: _a, ...rest } = c
  const logos = {}
  for (const [k, l] of Object.entries(c.logos ?? {})) {
    const { gfa: _g, ...keep } = l ?? {}
    logos[k] = keep
  }
  return { ...rest, logos }
}
export const hashOf = (c) => createHash('sha256').update(JSON.stringify(forCenter(c))).digest('hex').slice(0, 32)

/** A logo option from the page, as it may be saved here (with its printer code), or null. */
export function cleanLogo(l) {
  if (!l || typeof l !== 'object') return null
  const n = Array.isArray(l.png) ? l.png.length : 0
  if (n < 1 || n > 2 || !Array.isArray(l.at) || l.at.length !== n) return null
  const int = (v) => Number.isInteger(v) && v >= 0
  for (const png of l.png) if (typeof png !== 'string' || !png.startsWith('data:image/png;base64,') || png.length > 800_000) return null
  for (const a of l.at) if (!a || ![a.x, a.y, a.w, a.h].every(int) || a.w < 1 || a.h < 1 || a.x + a.w > 812 || a.y < 600 || a.y + a.h > 812) return null
  const gfa = {}
  for (const dpi of ['203', '300']) {
    const list = l.gfa?.[dpi]
    if (!Array.isArray(list) || list.length !== n) return null
    for (const g of list) if (!g || !int(g.total) || !int(g.bpr) || g.bpr < 1 || g.total > 300_000 || g.total % g.bpr || typeof g.hex !== 'string' || g.hex.length !== g.total * 2 || !/^[0-9A-F]+$/.test(g.hex)) return null
    gfa[dpi] = list.map((g) => ({ total: g.total, bpr: g.bpr, hex: g.hex }))
  }
  return { nombre: t(l.nombre, 40) || 'Logo', png: [...l.png], at: l.at.map((a) => ({ x: a.x, y: a.y, w: a.w, h: a.h })), gfa }
}

/**
 * The logos a set ends with: the ones it has here stay as they are (with their
 * printer code); new ones from the page come in if they are well made; the ones
 * the page removed go (kept in the history).
 */
function mergeLogos(incoming, local, tipo, dejados) {
  if (tipo === 'traza' || !incoming || typeof incoming !== 'object') return local ?? {}
  const out = {}
  for (const [k, l] of Object.entries(incoming)) {
    if (!/^[a-z0-9][a-z0-9-]{0,19}$/.test(k) || k === 'none' || k === 'texto') continue
    const here = local?.[k]
    if (here && JSON.stringify(here.png) === JSON.stringify(l?.png)) {
      out[k] = { ...here, nombre: t(l?.nombre, 40) || here.nombre }
      continue
    }
    const clean = cleanLogo(l)
    if (clean) out[k] = clean
    else if (here) out[k] = here
    else dejados.push(`logo ${k}: it is not well made`)
  }
  return out
}

/**
 * A set from the page, as it may be saved here: products cleaned like Ana Sofi's
 * (bad ones left out and reported), the rest kept as it is here. A new company
 * takes the design of the first one of its kind.
 */
export function fromCenter(row, local) {
  const d = row.datos ?? {}
  const tipo = local?.tipo ?? (d.tipo === 'traza' ? 'traza' : 'gs1')
  const productos = []
  const dejados = []
  const codes = new Set()
  for (const p of Array.isArray(d.productos) ? d.productos : []) {
    const r = cleanProduct(p ?? {}, tipo)
    if (r.error) dejados.push(`${t(p?.code, 20) || '?'}: ${r.error}`)
    else if (codes.has(r.product.code)) dejados.push(`${r.product.code}: repeated code`)
    else {
      codes.add(r.product.code)
      productos.push(r.product)
    }
  }
  const lineas_base = Array.isArray(d.lineas_base) ? d.lineas_base.map((l) => t(l, 50)).filter(Boolean).slice(0, 3) : null
  const nombre = t(d.nombre ?? row.nombre, 40)
  // Distributed by, address and phone (required for new labels in the work center).
  const dv = d.distribuidor && typeof d.distribuidor === 'object' ? d.distribuidor : null
  const distribuidor = dv ? { nombre: t(dv.nombre, 40), direccion: t(dv.direccion, 50), ciudad: t(dv.ciudad, 40), telefono: t(dv.telefono, 20) } : null
  const extra = { ...(lineas_base ? { lineas_base } : {}), ...(distribuidor ? { distribuidor } : {}) }
  const pick = (logos, now) => (d.logo_inicial === 'none' || d.logo_inicial === 'texto' || logos[d.logo_inicial] ? d.logo_inicial : logos[now] || now === 'texto' ? now : (Object.keys(logos)[0] ?? 'none'))
  if (local) {
    const logos = local.sin_logo ? (local.logos ?? {}) : mergeLogos(d.logos, local.logos, tipo, dejados)
    const logo_inicial = local.sin_logo || tipo === 'traza' ? local.logo_inicial : pick(logos, local.logo_inicial)
    return { set: { ...local, nombre: nombre || local.nombre, productos, logos, logo_inicial, ...extra }, dejados }
  }
  const base = listClients().find((c) => c.tipo === tipo)
  const textos = ['b1', 'b2', 'b3'].map((k) => t(d.texto_inicial?.[k], 50))
  const conTexto = tipo === 'gs1' && textos.some(Boolean)
  const set = {
    id: row.id,
    nombre: nombre || row.id,
    tipo,
    store: `et-${row.id}`,
    diseno: structuredClone(base?.diseno ?? {}),
    logos: {},
    logo_inicial: conTexto ? 'texto' : 'none',
    texto_inicial: conTexto ? { b1: textos[0], b2: textos[1], b3: textos[2] } : {},
    sin_logo: tipo === 'traza',
    ...extra,
    productos,
  }
  if (tipo === 'gs1') {
    set.logos = mergeLogos(d.logos, {}, tipo, dejados)
    set.logo_inicial = pick(set.logos, set.logo_inicial)
  }
  return { set, dejados }
}

/**
 * Keep the work center's labels in step with these. centro() gives
 * { url, key } (the work center and its service key) or null while there is none.
 * aviso(text) hears what came from the page; it must not throw.
 * Returns { round, stop } (round runs one round now: the tests use it).
 */
export function startLabelSync({ centro, aviso = () => {}, fetchImpl = fetch, roundMs = ROUND_MS, soonMs = SOON_MS, publicar = publish, printMs = PRINT_MS, imprimir = queuePrint } = {}) {
  let state = readJson(STATE_FILE, {})
  const saveState = () => writeFileSync(STATE_FILE, `${JSON.stringify(state)}\n`)
  const why = new Map() // id → { quien, que } of the last save here
  let applying = false
  let running = null
  let again = false
  let timer = null
  let soon = null
  let stopped = false

  async function rest(c, ruta, { method = 'GET', body, prefer } = {}) {
    const res = await fetchImpl(`${c.url.replace(/\/$/, '')}/rest/v1/${ruta}`, {
      method,
      headers: { ...cabeceras(c.key), 'content-type': 'application/json', ...(prefer ? { prefer } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await res.text()
    if (!res.ok) throw new Error(`Supabase ${res.status}: ${text.slice(0, 200)}`)
    return text ? JSON.parse(text) : null
  }

  async function once() {
    const c = centro()
    if (!c?.url || !c?.key) return { skipped: 'sin centro' }
    const out = { subidos: [], aplicados: [], quitados: [], marcados: [], errores: [] }
    const rows = await rest(c, 'etiquetas_sets?select=id,nombre,version,origen,borrado,quien,que&limit=1000')
    // Seen: the page can print now (an older table without it must not stop the rest).
    await rest(c, 'etiquetas_estado?id=eq.1', { method: 'PATCH', body: { cerebro: new Date().toISOString() }, prefer: 'return=minimal' }).catch(() => {})
    const there = new Map(rows.map((r) => [r.id, r]))
    const removed = new Set(readJson(REMOVED_FILE, []))
    const locals = new Map(listClients().map((s) => [s.id, s]))
    const changedHere = []

    // Up: what is here and is not there, or changed here since.
    for (const [id, s] of locals) {
      if (!ID.test(id) || RETIRED.has(id)) continue
      const r = there.get(id)
      const known = state[id]
      const hash = hashOf(s)
      const { quien = 'Ana Sofi', que = 'así está en el programa' } = why.get(id) ?? {}
      const body = { id, nombre: s.nombre.slice(0, 80), tipo: s.tipo, datos: forCenter(s), quien, que: que.slice(0, 200), origen: 'cerebro' }
      try {
        if (!r) {
          const [row] = await rest(c, 'etiquetas_sets', { method: 'POST', body, prefer: 'return=representation' })
          state[id] = { version: row.version, hash }
          out.subidos.push(id)
          continue
        }
        // Changed on the page since we last knew it: that comes down, below.
        const pageIsNewer = r.origen === 'crm' && (!known || r.version > known.version)
        if (pageIsNewer || r.borrado) continue
        if (known && known.hash === hash && known.version === r.version) continue
        if (!known || known.hash !== hash) {
          const filtro = known ? `&version=eq.${r.version}` : ''
          const done = await rest(c, `etiquetas_sets?id=eq.${id}${filtro}`, { method: 'PATCH', body, prefer: 'return=representation' })
          // Someone changed it a moment ago: the next round sees it.
          if (done.length) {
            state[id] = { version: done[0].version, hash }
            out.subidos.push(id)
          }
        } else state[id] = { version: r.version, hash }
      } catch (err) {
        out.errores.push(`${id}: ${err.message}`)
      }
      why.delete(id)
    }

    // Down: what the page changed, created or removed.
    for (const r of rows) {
      if (!ID.test(r.id) || RETIRED.has(r.id)) continue
      const local = locals.get(r.id)
      const known = state[r.id]
      try {
        if (r.borrado) {
          if (local && (!known || r.version > known.version)) {
            applying = true
            try {
              saveClient(local, { quien: r.quien || 'Centro de trabajo', que: 'se quitó desde el Centro de trabajo' })
            } finally {
              applying = false
            }
            rmSync(join(LABELS_DIR, `${r.id}.json`), { force: true })
            removed.add(r.id)
            writeFileSync(REMOVED_FILE, JSON.stringify([...removed]))
            out.quitados.push(local.nombre)
            changedHere.push(r.id)
          }
          state[r.id] = { version: r.version, hash: '' }
          continue
        }
        if (!local) {
          // Gone from here on purpose (or a set from here that is no more): marked removed there too.
          if (removed.has(r.id) || r.origen !== 'crm') {
            await rest(c, `etiquetas_sets?id=eq.${r.id}`, { method: 'PATCH', body: { borrado: true, quien: 'Ana Sofi', que: 'ya no está en el programa', origen: 'cerebro' }, prefer: 'return=minimal' })
            out.marcados.push(r.id)
            delete state[r.id]
            continue
          }
        }
        const pageIsNewer = r.origen === 'crm' && (!known || r.version > known.version)
        if (!pageIsNewer) continue
        const [full] = await rest(c, `etiquetas_sets?id=eq.${r.id}&select=id,nombre,tipo,datos,version,quien,que`)
        if (!full) continue
        const { set, dejados } = fromCenter(full, local)
        applying = true
        try {
          saveClient(set, { quien: `${full.quien || 'alguien'} (Centro de trabajo)`, que: full.que || 'cambio desde el Centro de trabajo' })
        } finally {
          applying = false
        }
        state[r.id] = { version: full.version, hash: hashOf(set) }
        // What the page shows must be what prints: products left out, a new company's design.
        if (JSON.stringify(forCenter(set)) !== JSON.stringify(full.datos)) {
          const nota = dejados.length ? ` (no entraron: ${dejados.map((d) => d.split(':')[0]).join(', ')})` : ''
          const body = { nombre: set.nombre, datos: forCenter(set), quien: full.quien || '', que: `${full.que || ''}${nota}`.slice(0, 200), origen: 'cerebro' }
          const done = await rest(c, `etiquetas_sets?id=eq.${r.id}&version=eq.${full.version}`, { method: 'PATCH', body, prefer: 'return=representation' })
          if (done.length) state[r.id] = { version: done[0].version, hash: hashOf(set) }
        }
        out.aplicados.push({ id: r.id, nombre: set.nombre, quien: full.quien, que: full.que, dejados })
        changedHere.push(r.id)
      } catch (err) {
        out.errores.push(`${r.id}: ${err.message}`)
      }
    }
    saveState()

    if (changedHere.length) {
      try {
        publicar(null, 'cambios del Centro de trabajo')
      } catch (err) {
        out.errores.push(`publicar: ${err.message}`)
      }
      for (const a of out.aplicados) {
        const extra = a.dejados.length ? ` No entraron (revísalos): ${a.dejados.join('; ')}.` : ''
        aviso(`🏷️ ${a.quien || 'Alguien'} cambió ${a.nombre} desde el Centro de trabajo: ${a.que || 'cambio'}. Ya está en el programa.${extra}`)
      }
      for (const n of out.quitados) aviso(`🏷️ Se quitó ${n} desde el Centro de trabajo (queda en su historial).`)
    }
    return out
  }

  /** The print orders from the page: each one once, to the printer's computer. */
  async function printOnce() {
    const c = centro()
    if (!c?.url || !c?.key) return { skipped: 'sin centro' }
    const done = []
    const orders = await rest(c, 'etiquetas_impresiones?estado=eq.pendiente&order=id&limit=20&select=id,set_id,code,cantidad,fecha,logo,quien,por,creada')
    for (const o of orders) {
      const mark = async (estado, nota = '') => (await rest(c, `etiquetas_impresiones?id=eq.${o.id}&estado=eq.pendiente`, { method: 'PATCH', body: { estado, nota: nota.slice(0, 300), atendida: new Date().toISOString() }, prefer: 'return=representation' })).length > 0
      const set = readClient(o.set_id)
      const p = set?.productos.find((x) => x.code === o.code)
      const logo = o.logo && set?.tipo !== 'traza' ? o.logo : ''
      let why = ''
      if (Date.now() - new Date(o.creada).getTime() > PRINT_STALE_MS) why = 'El Mac mini no estaba conectado cuando se pidió. Mándala otra vez si todavía hace falta.'
      else if (!set || !p) why = 'Ese producto ya no está en las etiquetas.'
      else if (logo && logo !== 'texto' && logo !== 'none' && !set.logos?.[logo]) why = `${set.nombre} ya no tiene ese logo.`
      try {
        if (why) {
          await mark('error', why)
          done.push({ id: o.id, error: why })
          continue
        }
        // Taken first, so it never prints twice.
        if (!(await mark('enviada'))) continue
        const r = imprimir({ c: set, p, qty: o.cantidad, fecha: String(o.fecha).slice(0, 10), logo: logo || undefined, quien: `${o.quien} (Centro de trabajo)` })
        if (r?.error) {
          await rest(c, `etiquetas_impresiones?id=eq.${o.id}`, { method: 'PATCH', body: { estado: 'error', nota: 'No se pudo mandar a la computadora de la Zebra: al cerebro le falta la conexión con Drive. Avísale a Eduardo.' }, prefer: 'return=minimal' })
          done.push({ id: o.id, error: r.error })
          continue
        }
        done.push({ id: o.id, enviada: true })
        const quien = o.por === 'ultron' ? `${o.quien} (con Ultron)` : o.quien
        aviso(`🖨️ ${quien} mandó a imprimir desde el Centro de trabajo: ${o.cantidad} × ${p.code} ${[p.brand, p.name1].filter(Boolean).join(' ')} (${set.nombre}), producción ${String(o.fecha).slice(0, 10)}.`)
      } catch (err) {
        done.push({ id: o.id, error: err.message })
      }
    }
    return done
  }
  let printing = null
  const printRound = () => (printing ??= printOnce().catch((err) => ({ error: err.message })).finally(() => (printing = null)))

  // One round at a time; a save in the middle of one asks for another.
  function round() {
    if (running) {
      again = true
      return running
    }
    running = once()
      .catch((err) => ({ error: err.message }))
      .finally(() => {
        running = null
        if (again && !stopped) {
          again = false
          round()
        }
      })
    return running
  }

  onLabelSave((c, { quien, que }) => {
    if (applying || stopped) return
    why.set(c.id, { quien, que })
    clearTimeout(soon)
    soon = setTimeout(round, soonMs)
    soon.unref?.()
  })

  const tick = () => {
    if (stopped) return
    round().finally(() => {
      if (stopped) return
      timer = setTimeout(tick, roundMs)
      timer.unref?.()
    })
  }
  if (roundMs > 0) tick()
  let printTimer = null
  const printTick = () => {
    if (stopped) return
    printRound().finally(() => {
      if (stopped) return
      printTimer = setTimeout(printTick, printMs)
      printTimer.unref?.()
    })
  }
  if (printMs > 0) printTick()

  return {
    round,
    printRound,
    stop() {
      stopped = true
      clearTimeout(timer)
      clearTimeout(soon)
      clearTimeout(printTimer)
    },
    forget() {
      state = {}
      if (existsSync(STATE_FILE)) rmSync(STATE_FILE, { force: true })
    },
  }
}

/** The view-only link for the group (the page's address and its key), or null while there is none. */
export async function groupLink(centro, fetchImpl = fetch) {
  const c = centro()
  if (!c?.url || !c?.key) return null
  const res = await fetchImpl(`${c.url.replace(/\/$/, '')}/rest/v1/etiquetas_grupo?id=eq.1&select=clave,web`, { headers: cabeceras(c.key) })
  if (!res.ok) throw new Error(`Supabase ${res.status}`)
  const [row] = await res.json()
  if (!row?.clave || !/^https:\/\/[\w.-]+$/.test(row.web ?? '')) return null
  return `${row.web}/etiquetas/#k=${row.clave}`
}
