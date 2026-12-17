// 🔢 UPCs Generator: el registro de todos los UPC, por empresa y con su nombre,
// y el botón "Generar UPC" del formulario de etiquetas.
//
// Reglas (GS1): un UPC-A son 12 dígitos = el prefijo de la empresa (lo da GS1) +
// el número del producto + un dígito verificador que sale de los otros 11.
// Cada empresa sigue su propia numeración, y un UPC nunca se vuelve a usar:
// si ya no sirve se anula, no se borra.
//
// · Generar: quien puede agregar etiquetas. Cambiar el nombre, anular o poner
//   la numeración: solo el administrador y quien tenga el acceso "upc_admin".

import { upcCheck } from './etiqueta-dibujo.js'

let c
let pintar = () => {}
const U = { upcs: [], empresas: [], cargado: false, error: '', busca: '' }
const h = (s) => c.h(s)
const administro = () => Boolean(c.administraUpc?.())
const genero = () => Boolean(c.puedoEditar?.())
const sinAcentos = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
/** 815944009916 → 8 15944 00991 6 (como viene impreso bajo las barras). */
export const bonito = (u) => (/^\d{12}$/.test(u) ? `${u[0]} ${u.slice(1, 6)} ${u.slice(6, 11)} ${u[11]}` : u)
const numeracion = (id) => U.empresas.find((e) => e.set_id === id)
export const tieneNumeracion = (id) => Boolean(numeracion(id))
const upcDe = (e, n = e.siguiente) => {
  const cuerpo = e.prefijo + String(n).padStart(11 - e.prefijo.length, '0')
  return cuerpo.length === 11 ? cuerpo + upcCheck(cuerpo) : ''
}
/** El que saldría ahora (brincando los que ya existen). */
function proximo(e) {
  const hay = new Set(U.upcs.map((u) => u.upc))
  for (let n = e.siguiente, i = 0; i < 500; n += e.paso, i++) {
    const u = upcDe(e, n)
    if (!u) return ''
    if (!hay.has(u)) return u
  }
  return ''
}

export function montar(herramientas, repintar) {
  c = herramientas
  pintar = repintar
  document.addEventListener('click', alClic)
  document.addEventListener('input', (e) => {
    if (!e.target.matches?.('[data-upc-busca]')) return
    U.busca = e.target.value
    const caja = document.getElementById('upc-lista')
    if (caja) caja.innerHTML = lista()
  })
}

export async function cargar() {
  try {
    const r = await c.D().upcs()
    U.upcs = r.upcs ?? []
    U.empresas = r.empresas ?? []
    U.error = ''
  } catch (err) {
    U.error = err.message || String(err)
  }
  U.cargado = true
}

/** Para el formulario de etiquetas: pide el siguiente UPC de la empresa. */
export async function generar(set_id, nombre, code) {
  const fila = await c.D().generarUpc(set_id, nombre, code)
  await cargar()
  return fila.upc
}

let sets = []
const enUso = () => {
  const m = new Map()
  for (const s of sets) for (const p of s.datos.productos ?? []) if (p.upc) m.set(p.upc, { s, p })
  return m
}

export function vista(todos) {
  sets = todos
  if (!U.cargado) {
    cargar().then(pintar)
    return '<div class="cargando">Cargando los UPC…</div>'
  }
  if (U.error) return `<div class="vacio-msg">${/upcs|upc_empresas|relation|does not exist|Could not find/i.test(U.error) ? 'Falta correr el bloque nuevo de la base de datos (UPCs Generator) en Supabase.' : h(U.error)}</div>`
  return `<div class="upc-cabeza">
      <p class="ayuda">Todos los UPC, por empresa. Cada empresa sigue su propia numeración y un UPC <b>nunca se repite ni se vuelve a usar</b>: si ya no sirve, se anula. ${administro() ? 'Tú puedes corregir el nombre, anular y poner la numeración.' : 'Corregir o anular: solo la dirección.'}</p>
      <div class="fiesta-filtros"><input type="search" class="crece" data-upc-busca value="${h(U.busca)}" placeholder="Buscar: UPC, producto o empresa" aria-label="Buscar UPC">
      <button class="btn chico" data-upc="excel">⬇️ Bajar la lista (Excel)</button></div>
    </div>
    <div id="upc-lista">${lista()}</div>`
}

function lista() {
  const uso = enUso()
  const palabras = sinAcentos(U.busca).split(/\s+/).filter(Boolean)
  const partes = sets
    .map((s) => {
      const e = numeracion(s.id)
      const mios = U.upcs.filter((u) => u.set_id === s.id)
      // Sin UPC y sin numeración, y no es de código de barras: no estorba (el admin sí la ve para ponérsela).
      if (!mios.length && !e && s.tipo !== 'gs1' && !administro()) return ''
      const filas = mios.filter((u) => !palabras.length || palabras.every((w) => sinAcentos(`${s.nombre} ${u.upc} ${bonito(u.upc)} ${u.nombre} ${u.code}`).includes(w)))
      if (palabras.length && !filas.length && !palabras.every((w) => sinAcentos(s.nombre).includes(w))) return ''
      if (!mios.length && !e && s.tipo !== 'gs1' && !palabras.length && administro()) return { sin: s }
      const sig = e ? proximo(e) : ''
      return `<section class="upc-empresa">
        <header><div><h3>${h(s.nombre)}</h3>
          ${e ? `<span class="chip etq-gs1">Prefijo ${h(e.prefijo)}${e.interno ? ' · uso interno' : ''}</span> <span class="ayuda">${mios.length} UPC · el siguiente: <b>${h(bonito(sig) || 'se acabaron')}</b>${e.paso > 1 ? ` · va de ${e.paso} en ${e.paso}` : ''}</span>` : '<span class="chip etq-traza">Sin numeración</span> <span class="ayuda">Para generar UPC aquí hace falta su prefijo.</span>'}</div>
          <div class="etq-acciones">${e && genero() ? `<button class="btn chico" data-upc-generar="${s.id}">+ Generar UPC</button>` : ''}${administro() ? `<button class="btn chico" data-upc-numeracion="${s.id}">⚙️ ${e ? 'Numeración' : 'Ponerle numeración'}</button>` : ''}</div></header>
        ${
          filas.length
            ? `<div class="upc-tabla"><table class="tabla"><thead><tr><th>UPC</th><th>Producto</th><th>ITEM</th><th>Estado</th><th>Quién y cuándo</th>${administro() ? '<th></th>' : ''}</tr></thead><tbody>${filas
                .map((u) => {
                  const donde = uso.get(u.upc)
                  const estado = u.anulado ? '<span class="chip upc-anulado">Anulado</span>' : donde ? `<span class="chip upc-uso">En etiqueta${donde.s.id !== s.id ? ` de ${h(donde.s.nombre)}` : ''}</span>` : '<span class="chip upc-libre">Sin etiqueta todavía</span>'
                  return `<tr class="${u.anulado ? 'upc-fila-anulada' : ''}"><td class="upc-numero"><b>${h(bonito(u.upc))}</b><button class="btn-liga" data-upc-copiar="${h(u.upc)}" title="Copiar">Copiar</button></td>
                    <td>${h(u.nombre || '—')}</td><td>${h(donde?.p.code || u.code || '—')}</td><td>${estado}</td>
                    <td class="ayuda">${u.origen === 'generado' ? 'Generado' : 'Venía en la etiqueta'} · ${h(u.quien)} · ${new Date(u.creado).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })}${u.cambiado ? `<br>Cambió ${h(u.cambio_quien)}` : ''}</td>
                    ${administro() ? `<td class="u-botones"><button class="btn chico" data-upc-nombre="${h(u.upc)}">✏️ Nombre</button> <button class="btn chico ${u.anulado ? '' : 'peligro'}" data-upc-anular="${h(u.upc)}">${u.anulado ? 'Regresar' : 'Anular'}</button></td>` : ''}</tr>`
                })
                .join('')}</tbody></table></div>`
            : `<p class="ayuda">${mios.length ? 'Nada con esa búsqueda.' : 'Todavía no tiene UPC.'}</p>`
        }
      </section>`
    })
    .filter(Boolean)
  const sin = partes.filter((x) => typeof x === 'object').map((x) => x.sin)
  const html = partes.filter((x) => typeof x === 'string').join('')
  return `${html || '<div class="vacio-msg">Nada con esa búsqueda.</div>'}${
    sin.length ? `<section class="upc-empresa"><header><div><h3>Empresas sin UPC</h3><span class="ayuda">Sus etiquetas son de trazabilidad (sin código de barras). Si van a llevar UPC, ponles su numeración.</span></div></header><div class="upc-sin">${sin.map((s) => `<button class="btn chico" data-upc-numeracion="${s.id}">⚙️ ${h(s.nombre)}</button>`).join('')}</div></section>` : ''
  }`
}

async function alClic(e) {
  const b = e.target.closest('[data-upc], [data-upc-generar], [data-upc-numeracion], [data-upc-nombre], [data-upc-anular], [data-upc-copiar]')
  if (!b || !c) return
  const d = b.dataset
  try {
    if (d.upcCopiar) {
      await navigator.clipboard?.writeText(d.upcCopiar)
      return c.avisar(`Copiado: ${d.upcCopiar}`)
    }
    if (d.upc === 'excel') return bajar()
    if (d.upcGenerar) return formGenerar(d.upcGenerar)
    if (d.upcNumeracion) return formNumeracion(d.upcNumeracion)
    if (d.upcNombre) return formNombre(d.upcNombre)
    if (d.upcAnular) return anular(d.upcAnular, b)
  } catch (err) {
    c.falla(err)
  }
}

const empresa = (id) => sets.find((s) => s.id === id)

function formGenerar(id) {
  const s = empresa(id)
  const e = numeracion(id)
  if (!s || !e) return
  c.abrirVentana(
    `Generar UPC · ${h(s.nombre)}`,
    `<form id="upc-form">
      <p class="ayuda" style="margin-top:0">Va a salir el <b>${h(bonito(proximo(e)))}</b> y queda guardado a nombre de este producto.</p>
      <div class="campo"><label for="upc-n">Nombre del producto (con su presentación)</label><input id="upc-n" required minlength="2" maxlength="160" placeholder="QUESO OAXACA 12 / 12 OZ" autocomplete="off"></div>
      <div class="campo"><label for="upc-c">Código (ITEM), si ya lo tiene</label><input id="upc-c" maxlength="20" autocapitalize="characters" autocomplete="off"></div>
      <button class="btn principal" data-ocupado="Generando…">Generar y guardar</button>
    </form>`,
    { chica: true },
  )
  document.getElementById('upc-form').addEventListener('submit', async (ev) => {
    ev.preventDefault()
    await c.ocupado(ev.submitter, async () => {
      try {
        const upc = await generar(id, document.getElementById('upc-n').value, document.getElementById('upc-c').value)
        c.cerrarVentana()
        c.avisar(`Listo: ${bonito(upc)} quedó guardado en ${s.nombre}`)
        pintar()
      } catch (err) {
        c.falla(err)
      }
    })
  })
}

function formNumeracion(id) {
  const s = empresa(id)
  if (!s || !administro()) return
  const e = numeracion(id)
  const otras = U.empresas.filter((x) => x.set_id !== id).map((x) => ({ ...x, nombre: empresa(x.set_id)?.nombre ?? x.set_id }))
  c.abrirVentana(
    `Numeración de UPC · ${h(s.nombre)}`,
    `<form id="upc-num">
      <p class="ayuda" style="margin-top:0">El <b>prefijo</b> es el número que GS1 le dio a la empresa dueña de la marca (viene en su certificado de GS1, de 6 a 10 dígitos). Con él empiezan todos sus UPC. Sin un prefijo de GS1 los UPC no son válidos para tiendas.</p>
      ${otras.length ? `<div class="campo"><label for="upc-como">Usar el prefijo de…</label><select id="upc-como"><option value="">Uno propio (escríbelo abajo)</option>${otras.map((x) => `<option value="${h(x.set_id)}">${h(x.nombre)} · ${h(x.prefijo)} (comparten la numeración)</option>`).join('')}</select></div>` : ''}
      <div class="campo"><label for="upc-pre">Prefijo (6 a 10 dígitos)</label><input id="upc-pre" required inputmode="numeric" pattern="[0-9]{6,10}" maxlength="10" value="${h(e?.prefijo ?? '')}" placeholder="815944" autocomplete="off"></div>
      <div class="dos">
        <div class="campo"><label for="upc-sig">Siguiente número de producto</label><input id="upc-sig" required type="number" min="0" inputmode="numeric" value="${h(e?.siguiente ?? 1)}"></div>
        <div class="campo"><label for="upc-paso">Va de cuánto en cuánto</label><input id="upc-paso" required type="number" min="1" max="10" inputmode="numeric" value="${h(e?.paso ?? 1)}"></div>
      </div>
      <label class="casilla"><input type="checkbox" id="upc-int" ${e?.interno ? 'checked' : ''}> Es solo para uso interno (no es un prefijo de GS1)</label>
      <p class="ayuda" id="upc-sale"></p>
      <p class="error" id="upc-err" hidden></p>
      <button class="btn principal" data-ocupado="Guardando…">Guardar</button>
    </form>`,
    { chica: true },
  )
  const $ = (x) => document.getElementById(x)
  const leer = () => ({ prefijo: $('upc-pre').value.trim(), siguiente: Number($('upc-sig').value), paso: Number($('upc-paso').value), interno: $('upc-int').checked })
  const revisar = () => {
    const v = leer()
    let error = ''
    if (!/^\d{6,10}$/.test(v.prefijo)) error = 'El prefijo lleva de 6 a 10 dígitos.'
    else if (!Number.isInteger(v.siguiente) || v.siguiente < 0 || String(v.siguiente).length > 11 - v.prefijo.length) error = `Con ese prefijo el número de producto lleva hasta ${11 - v.prefijo.length} dígitos.`
    else if (!Number.isInteger(v.paso) || v.paso < 1 || v.paso > 10) error = 'El paso va de 1 a 10.'
    $('upc-err').hidden = !error
    $('upc-err').textContent = error
    $('upc-sale').innerHTML = error ? '' : `El siguiente UPC será <b>${h(bonito(proximo(v)))}</b>.`
    return error ? null : v
  }
  $('upc-como')?.addEventListener('change', (ev) => {
    const x = U.empresas.find((y) => y.set_id === ev.target.value)
    if (!x) return
    $('upc-pre').value = x.prefijo
    $('upc-sig').value = x.siguiente
    $('upc-paso').value = x.paso
    $('upc-int').checked = x.interno
    revisar()
  })
  $('upc-num').addEventListener('input', revisar)
  revisar()
  $('upc-num').addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const v = revisar()
    if (!v) return
    await c.ocupado(ev.submitter, async () => {
      try {
        await c.D().guardarUpcEmpresa(id, v)
        await cargar()
        c.cerrarVentana()
        c.avisar(`Listo: ${s.nombre} ya tiene su numeración`)
        pintar()
      } catch (err) {
        c.falla(err)
      }
    })
  })
}

function formNombre(upc) {
  const u = U.upcs.find((x) => x.upc === upc)
  if (!u || !administro()) return
  c.abrirVentana(
    `Corregir el nombre · ${h(bonito(upc))}`,
    `<form id="upc-nom">
      <p class="ayuda" style="margin-top:0">El número no se cambia: si está mal, se anula y se genera otro.</p>
      <div class="campo"><label for="upc-nn">Producto</label><input id="upc-nn" required maxlength="160" value="${h(u.nombre)}" autocomplete="off"></div>
      <button class="btn principal" data-ocupado="Guardando…">Guardar</button>
    </form>`,
    { chica: true },
  )
  document.getElementById('upc-nom').addEventListener('submit', async (ev) => {
    ev.preventDefault()
    await c.ocupado(ev.submitter, async () => {
      try {
        await c.D().cambiarUpc(upc, { nombre: document.getElementById('upc-nn').value.replace(/\s+/g, ' ').trim().toUpperCase() })
        await cargar()
        c.cerrarVentana()
        c.avisar('Guardado')
        pintar()
      } catch (err) {
        c.falla(err)
      }
    })
  })
}

async function anular(upc, boton) {
  const u = U.upcs.find((x) => x.upc === upc)
  if (!u || !administro()) return
  if (!u.anulado && enUso().has(upc) && !confirm(`El ${bonito(upc)} está en una etiqueta que se imprime. ¿Anularlo de todos modos? (La etiqueta no se cambia sola.)`)) return
  await c.ocupado(boton, async () => {
    await c.D().cambiarUpc(upc, { anulado: !u.anulado })
    await cargar()
    c.avisar(u.anulado ? 'Regresó a la lista' : 'Anulado: ese número ya no se vuelve a dar')
    pintar()
  })
}

/** La lista completa en un archivo que abre Excel (CSV). */
function bajar() {
  const uso = enUso()
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const filas = [['Empresa', 'UPC', 'Producto', 'ITEM', 'Estado', 'Origen', 'Quién', 'Fecha']]
  for (const s of sets) for (const u of U.upcs.filter((x) => x.set_id === s.id)) filas.push([s.nombre, `="${u.upc}"`, u.nombre, uso.get(u.upc)?.p.code || u.code, u.anulado ? 'Anulado' : uso.has(u.upc) ? 'En etiqueta' : 'Sin etiqueta', u.origen === 'generado' ? 'Generado' : 'Venía en la etiqueta', u.quien, new Date(u.creado).toISOString().slice(0, 10)])
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff' + filas.map((f) => f.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  a.download = 'UPCs.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
