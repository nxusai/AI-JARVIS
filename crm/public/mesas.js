// Fiesta → 🪑 Mesas: acomoda a los invitados en las mesas, por empresa.
//
// · Lo guardado (base de datos: fiesta_ajustes, fiesta_mesas, fiesta_asientos)
//   lo ven todos los que ven la fiesta y lo editan el admin y quien tenga el
//   acceso "mesas" (Senen y Marisol). Sin el bloque de la base de datos, los
//   cambios se guardan solo en ese navegador.
// · A quien se le pone mesa a mano se queda ahí ("fijo"); a los demás los
//   acomoda el sistema: cada empresa en sus propias mesas, parejo, y solo
//   comparten mesa si no alcanzan. Las mesas con gente fija (los Dueños) no se
//   llenan con otros salvo que falte lugar.
// · Ultron también mueve gente, cambia lugares y nombra mesas (herramientas()).

import { descargar, excel } from './excel.js'

const CLAVE = 'crm-mesas-fiesta'
const COLORES = ['#2563eb', '#f59e0b', '#dc2626', '#16a34a', '#0d9488', '#9333ea', '#db2777', '#ea580c', '#4f46e5', '#65a30d']
const EVENTO = 'Viernes 4 de diciembre de 2026 · 7:00 PM · Milan Banquets, Garfield, NJ'

let c
let guardado = null // { mesas, sillas, nombres, fijos } de la base de datos (o del navegador)
let enBase = false
let cargando = null

export function montar(herramientas) {
  c = herramientas
  document.addEventListener('click', alClic)
  document.addEventListener('change', alCambiar)
  // Arrastrar (en la computadora): un nombre a otra mesa, o encima de otra persona para cambiarlos.
  document.addEventListener('dragstart', (e) => {
    const n = e.target.closest?.('[data-mesas-mover]')
    if (!n || !puedoEditar()) return
    e.dataTransfer.setData('text/plain', n.dataset.mesasMover)
    e.dataTransfer.effectAllowed = 'move'
    n.classList.add('arrastrando')
  })
  document.addEventListener('dragend', () => document.querySelectorAll('.arrastrando, .mesa-sobre').forEach((x) => x.classList.remove('arrastrando', 'mesa-sobre')))
  document.addEventListener('dragover', (e) => {
    const t = e.target.closest?.('[data-mesa-num]')
    if (!t || !puedoEditar()) return
    e.preventDefault()
    document.querySelectorAll('.mesa-sobre').forEach((x) => x !== t && x.classList.remove('mesa-sobre'))
    t.classList.add('mesa-sobre')
  })
  document.addEventListener('drop', async (e) => {
    const t = e.target.closest?.('[data-mesa-num]')
    if (!t || !puedoEditar()) return
    e.preventDefault()
    t.classList.remove('mesa-sobre')
    const id = e.dataTransfer.getData('text/plain')
    if (!id) return
    const sobre = e.target.closest('[data-mesas-mover]')?.dataset.mesasMover
    try {
      if (sobre && sobre !== id) return confirmarCambio(id, sobre)
      await llevarA(id, Number(t.dataset.mesaNum), { arrastrado: true })
    } catch (err) {
      c.falla(err)
    }
  })
}

// -- deshacer ------------------------------------------------------------------------
// Cada cambio guarda cómo estaban las personas que tocó; "↶ Deshacer" lo regresa.
const pila = []
const nombreDe = (id) => (S().fiesta || []).find((x) => x.id === id)?.nombre ?? 'alguien'

const S = () => c.S
const D = () => c.D()
const h = (s) => c.h(s)
const sinAcentos = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/** Quién puede cambiar el acomodo: el admin y quien tenga el acceso "mesas". */
export const puedoEditar = () => c.esAdmin() || c.tengo('mesas')

function delNavegador() {
  let a = {}
  try {
    a = JSON.parse(localStorage.getItem(CLAVE) || '{}')
  } catch {}
  return { mesas: Number(a.mesas) || 17, sillas: Number(a.sillas) || 8, nombres: a.nombres ?? {}, fijos: a.fijos ?? a.cambios ?? {} }
}
function alNavegador() {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(guardado))
  } catch {}
}

/** Trae el acomodo guardado (una vez; "↻ Actualizar" lo vuelve a traer). */
export async function cargar(forzar = false) {
  if (guardado && !forzar) return guardado
  cargando ??= (async () => {
    const r = D().mesasFiesta ? await D().mesasFiesta().catch(() => null) : null
    enBase = Boolean(r)
    guardado = r ?? delNavegador()
    cargando = null
    return guardado
  })()
  return cargando
}

/** Guarda cambios: [{ asistente_id, mesa|null }]. */
async function fijar(lista, que = '') {
  if (que !== null) pila.push({ que: que || 'último cambio', antes: lista.map((x) => ({ asistente_id: x.asistente_id, mesa: guardado.fijos[x.asistente_id] ?? null })) })
  if (pila.length > 30) pila.shift()
  for (const x of lista) {
    if (x.mesa) guardado.fijos[x.asistente_id] = x.mesa
    else delete guardado.fijos[x.asistente_id]
  }
  if (enBase) await D().fijarMesas(lista)
  else alNavegador()
}

function colores(empresas) {
  return Object.fromEntries(empresas.map((e, i) => [e, e === 'BANDA' ? '#111827' : COLORES[i % COLORES.length]]))
}

/** El acomodo: [{ numero, nombre, invitados }] y quién no alcanzó silla. */
export function acomodar(invitados, { mesas, sillas, fijos = {}, nombres = {} }) {
  const resultado = Array.from({ length: mesas }, (_, i) => ({ numero: i + 1, nombre: nombres[i + 1] || '', invitados: [] }))
  const ordenados = [...invitados].sort((a, b) => String(a.creada || '').localeCompare(String(b.creada || '')) || a.nombre.localeCompare(b.nombre, 'es', { numeric: true }))
  const libres = []
  for (const x of ordenados) {
    const m = resultado[Number(fijos[x.id]) - 1]
    if (m) m.invitados.push({ ...x, fijo: true })
    else libres.push(x)
  }
  // Las mesas sin nadie fijo son para el acomodo automático.
  const vacias = resultado.filter((m) => !m.invitados.length)
  const porEmpresa = new Map()
  for (const x of libres) {
    if (!porEmpresa.has(x.empresa)) porEmpresa.set(x.empresa, [])
    porEmpresa.get(x.empresa).push(x)
  }
  const grupos = [...porEmpresa.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
  const necesarias = grupos.reduce((s, [, l]) => s + Math.ceil(l.length / sillas), 0)
  let bloques = []
  if (necesarias <= vacias.length) {
    // Alcanzan: cada empresa en sus mesas, repartida parejo.
    for (const [, lista] of grupos) {
      const k = Math.ceil(lista.length / sillas)
      let i = 0
      for (let t = 0; t < k; t++) {
        const n = Math.floor(lista.length / k) + (t < lista.length % k ? 1 : 0)
        bloques.push(lista.slice(i, i + n))
        i += n
      }
    }
  } else {
    // No alcanzan: mesas llenas por empresa y lo que sobra se junta.
    const restos = []
    for (const [, lista] of grupos) {
      let i = 0
      for (; i + sillas <= lista.length; i += sillas) bloques.push(lista.slice(i, i + sillas))
      if (i < lista.length) restos.push(lista.slice(i))
    }
    for (const r of restos.sort((a, b) => b.length - a.length)) {
      const m = bloques.find((b) => b.length + r.length <= sillas && b.length < sillas)
      if (m) m.push(...r)
      else bloques.push([...r])
    }
    while (bloques.length > vacias.length) {
      bloques.sort((a, b) => b.length - a.length)
      const chica = bloques.pop()
      const sobra = []
      for (const x of chica) {
        const destino = bloques.filter((b) => b.length < sillas).sort((a, b) => (b[0]?.empresa === x.empresa) - (a[0]?.empresa === x.empresa) || b.length - a.length)[0]
        if (destino) destino.push(x)
        else sobra.push(x)
      }
      if (sobra.length) {
        bloques.push(sobra)
        break
      }
    }
  }
  const orden = new Map(grupos.map(([e], i) => [e, i]))
  bloques.sort((a, b) => (new Set(a.map((x) => x.empresa)).size > 1) - (new Set(b.map((x) => x.empresa)).size > 1) || orden.get(a[0]?.empresa) - orden.get(b[0]?.empresa))
  const sinMesa = []
  bloques.forEach((b, i) => (vacias[i] ? vacias[i].invitados.push(...b) : sinMesa.push(...b)))
  // Si aún falta lugar: los asientos libres de las mesas con gente fija.
  for (const x of [...sinMesa]) {
    const m = resultado.filter((y) => y.invitados.length < sillas).sort((a, b) => (b.invitados.some((y) => y.empresa === x.empresa)) - (a.invitados.some((y) => y.empresa === x.empresa)))[0]
    if (!m) break
    m.invitados.push(x)
    sinMesa.splice(sinMesa.indexOf(x), 1)
  }
  return { mesas: resultado, sinMesa }
}

function plan() {
  const g = guardado ?? delNavegador()
  const invitados = S().fiesta || []
  const r = acomodar(invitados, g)
  const empresas = [...new Set(invitados.map((x) => x.empresa))].sort((a, b) => (a === 'BANDA') - (b === 'BANDA') || a.localeCompare(b))
  return { ...r, g, invitados, empresas, color: colores(empresas) }
}

const tituloMesa = (m) => (m.nombre ? `Mesa ${m.numero} · ${m.nombre}` : `Mesa ${m.numero}`)

function dibujoMesa(m, sillas, color) {
  const R = 46
  const sillasSvg = Array.from({ length: sillas }, (_, i) => {
    const ang = (i / sillas) * Math.PI * 2 - Math.PI / 2
    const x = 80 + Math.cos(ang) * (R + 18)
    const y = 80 + Math.sin(ang) * (R + 18)
    const p = m.invitados[i]
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11" fill="${p ? color[p.empresa] : '#e7e5e4'}" stroke="#fff" stroke-width="2"><title>${p ? h(p.nombre) : 'Libre'}</title></circle><text x="${x.toFixed(1)}" y="${(y + 3.5).toFixed(1)}" class="silla-n">${i + 1}</text>`
  }).join('')
  const extra = m.invitados.length > sillas ? `<text x="80" y="112" class="mesa-cupo" style="fill:#b91c1c">+${m.invitados.length - sillas}</text>` : ''
  return `<svg viewBox="0 0 160 160" class="mesa-svg" aria-hidden="true"><circle cx="80" cy="80" r="${R}" class="mesa-cubierta"/><text x="80" y="${m.nombre ? 72 : 76}" class="mesa-num">${m.numero}</text>${m.nombre ? `<text x="80" y="90" class="mesa-nombre-svg">${h(m.nombre.slice(0, 14))}</text>` : ''}<text x="80" y="${m.nombre ? 104 : 96}" class="mesa-cupo">${m.invitados.length}/${sillas}</text>${extra}${sillasSvg}</svg>`
}

export function vista() {
  if (!guardado) {
    cargar().then(() => S().vista === 'fiesta' && S().fiestaMesas && c.pintarVista())
    return '<div class="cargando">Cargando las mesas…</div>'
  }
  const p = plan()
  const total = p.invitados.length
  const cupo = p.g.mesas * p.g.sillas
  const editar = puedoEditar()
  const fijos = Object.keys(p.g.fijos).length
  return `
    <div class="fiesta-cabeza">
      <div><h2>🪑 Mesas de la fiesta</h2><p class="ayuda">${EVENTO}. Cada empresa se sienta junta; a quien se le pone mesa a mano se queda ahí (📌).${editar ? ' Toca un nombre para moverlo (o arrástralo a otra mesa en la computadora). Si la mesa está llena, te pregunto a quién pasamos a su lugar. Toca el nombre de una mesa para ponerle nombre.' : ' Lo editan Eduardo, Senen y Marisol.'}${enBase ? '' : ' <b>Ojo: estos cambios se guardan solo en este navegador (falta el bloque de la base de datos).</b>'}</p></div>
      <div class="fiesta-botones">
        <button class="btn chico" data-mesas="volver">← Lista de invitados</button>
        <button class="btn chico principal" data-mesas="imprimir">🖨️ Imprimir</button>
        <button class="btn chico" data-mesas="excel">⬇️ Excel</button>
        <button class="btn chico" data-mesas="actualizar">↻ Actualizar</button>
        ${editar && pila.length ? `<button class="btn chico" data-mesas="deshacer" title="Regresa: ${h(pila.at(-1).que)}">↶ Deshacer</button>` : ''}
        ${editar ? `<button class="btn chico" data-mesas="fijar-todo" title="Que ya nadie se mueva aunque se agregue gente">📌 Fijar este acomodo</button>${fijos ? '<button class="btn chico peligro" data-mesas="reiniciar">↺ Acomodo automático</button>' : ''}` : ''}
      </div>
    </div>
    <div class="mesas-datos">
      ${
        editar
          ? `<label>Mesas <input type="number" min="1" max="80" value="${p.g.mesas}" data-mesas-ajuste="mesas"></label>
      <label>Sillas por mesa <input type="number" min="2" max="20" value="${p.g.sillas}" data-mesas-ajuste="sillas"></label>`
          : `<span class="chip">${p.g.mesas} mesas de ${p.g.sillas}</span>`
      }
      <span class="chip">${total} invitados</span><span class="chip">${cupo} sillas</span>
      ${total > cupo ? `<span class="chip urgente">Faltan ${total - cupo} sillas: agrega ${Math.ceil((total - cupo) / p.g.sillas)} mesa(s)</span>` : `<span class="chip">${cupo - total} sillas libres</span>`}
      ${fijos ? `<span class="chip">📌 ${fijos} con mesa fija</span>` : ''}
    </div>
    <div class="mesas-leyenda">${p.empresas.map((e) => `<span><i style="background:${p.color[e]}"></i>${h(e)} · ${p.invitados.filter((x) => x.empresa === e).length}</span>`).join('')}</div>
    ${p.sinMesa.length ? `<div class="vacio-msg"><b>Sin silla: ${p.sinMesa.length}</b>${p.sinMesa.map((x) => h(x.nombre)).join(', ')}.</div>` : ''}
    ${
      !total
        ? '<div class="vacio-msg">Todavía no hay invitados en la lista.</div>'
        : `<div class="mesas-rejilla">${p.mesas
            .map(
              (m) => `<div class="mesa-tarjeta ${m.invitados.length ? '' : 'libre'} ${m.invitados.length > p.g.sillas ? 'pasada' : ''}" data-mesa-num="${m.numero}">
        <div class="mesa-titulo">${editar ? `<button data-mesas-nombre="${m.numero}" title="Ponerle nombre">${h(tituloMesa(m))} ✏️</button>` : h(tituloMesa(m))}</div>
        ${dibujoMesa(m, p.g.sillas, p.color)}
        <ol class="mesa-nombres">${m.invitados.map((x) => `<li>${editar ? `<button data-mesas-mover="${x.id}" draggable="true">` : '<span>'}<i style="background:${p.color[x.empresa]}"></i>${h(x.nombre)}${x.fijo ? ' <em>📌</em>' : ''}${editar ? '</button>' : '</span>'}</li>`).join('') || '<li class="ayuda">Mesa libre</li>'}</ol>
      </div>`,
            )
            .join('')}</div>`
    }`
}

function filas(p) {
  const out = []
  for (const m of p.mesas) m.invitados.forEach((x, i) => out.push({ mesa: m.numero, nombreMesa: m.nombre, silla: i + 1, nombre: x.nombre, empresa: x.empresa, telefono: x.telefono || '' }))
  for (const x of p.sinMesa) out.push({ mesa: '', nombreMesa: '', silla: '', nombre: x.nombre, empresa: x.empresa, telefono: x.telefono || '' })
  return out
}

function bajarExcel() {
  const p = plan()
  const f = filas(p)
  descargar(
    excel([
      { nombre: 'Por mesa', filas: [['Mesa', 'Nombre de la mesa', 'Silla', 'Nombre', 'Empresa', 'Teléfono'], ...f.map((x) => [x.mesa, x.nombreMesa, x.silla, x.nombre, x.empresa, x.telefono])] },
      { nombre: 'Lista A-Z (entrada)', filas: [['Nombre', 'Mesa', 'Empresa'], ...[...f].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true })).map((x) => [x.nombre, x.mesa || 'Sin mesa', x.empresa])] },
      ...p.empresas.map((e) => ({ nombre: e, filas: [['Nombre', 'Mesa', 'Silla'], ...f.filter((x) => x.empresa === e).map((x) => [x.nombre, x.mesa || 'Sin mesa', x.silla])] })),
    ]),
    'Mesas fiesta.xlsx',
  )
}

// -- Imprimir: hoja 1 (horizontal) el plano con todas las mesas; hojas
// siguientes (vertical) la lista A-Z para la entrada, en dos columnas.
function imprimir() {
  const p = plan()
  const w = window.open('', '_blank')
  if (!w) return c.avisar('Tu navegador bloqueó la ventana. Permite ventanas emergentes para este sitio.', true)
  const n = p.mesas.length
  const cols = n <= 12 ? 4 : n <= 18 ? 6 : n <= 24 ? 6 : 8
  const filasPlano = Math.ceil(n / cols)
  const mesas = p.mesas
    .map(
      (m) => `<section class="m ${m.nombre ? 'con-nombre' : ''}"><header><b>${m.numero}</b>${m.nombre ? `<span>${h(m.nombre)}</span>` : ''}<small>${m.invitados.length}/${p.g.sillas}</small></header>${dibujoMesa(m, p.g.sillas, p.color)}<ol>${m.invitados.map((x) => `<li><i style="background:${p.color[x.empresa]}"></i>${h(x.nombre)}</li>`).join('') || '<li class="libre">Libre</li>'}</ol></section>`,
    )
    .join('')
  const az = filas(p).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }))
  const lista = az.map((x) => `<tr><td>${h(x.nombre)}</td><td class="num">${x.mesa || '—'}</td><td class="emp"><i style="background:${p.color[x.empresa]}"></i>${h(x.empresa)}</td></tr>`).join('')
  const hoy = new Date().toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })
  w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Mesas de la fiesta</title><style>
    @page plano { size: letter landscape; margin: 9mm; }
    @page { size: letter portrait; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { font: 10.5px/1.3 -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1c1917; margin: 0; }
    .plano { page: plano; height: 192mm; display: flex; flex-direction: column; }
    .cab { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #1c1917; padding-bottom: 5px; margin-bottom: 7px; }
    .cab h1 { font-size: 20px; margin: 0; letter-spacing: .02em; }
    .cab p { margin: 2px 0 0; color: #57534e; font-size: 11px; }
    .cab .der { text-align: right; font-size: 10px; color: #57534e; }
    .ley { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 10px; margin-bottom: 7px; }
    .ley span { display: inline-flex; align-items: center; gap: 5px; font-weight: 600; }
    i { display: inline-block; width: 8px; height: 8px; border-radius: 50%; flex: none; }
    .g { flex: 1; display: grid; grid-template-columns: repeat(${cols}, 1fr); grid-template-rows: repeat(${filasPlano}, 1fr); gap: 6px; min-height: 0; }
    .m { border: 1px solid #d6d3d1; border-radius: 8px; padding: 4px 6px; overflow: hidden; display: flex; flex-direction: column; }
    .m.con-nombre { border: 1.6px solid #a16207; background: #fffbeb; }
    .m header { display: flex; align-items: baseline; gap: 5px; }
    .m header b { font-size: 15px; } .m header span { font-weight: 700; font-size: 10.5px; color: #92400e; } .m header small { margin-left: auto; color: #78716c; }
    .m svg { width: 58px; height: 58px; display: block; margin: 0 auto 2px; flex: none; }
    .m ol { margin: 0; padding-left: 15px; font-size: 9.6px; line-height: 1.22; } .m li { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .m li i { width: 6px; height: 6px; margin-right: 3px; vertical-align: 1px; }
    .libre { color: #a8a29e; list-style: none; margin-left: -15px; }
    .mesa-cubierta { fill: #fffaf3; stroke: #a16207; stroke-width: 3; } .mesa-num { font: 800 34px sans-serif; text-anchor: middle; fill: #1c1917; } .mesa-cupo, .mesa-nombre-svg { display: none; } .silla-n { font: 700 10px sans-serif; text-anchor: middle; fill: #fff; }
    .pie { margin-top: 6px; display: flex; justify-content: space-between; font-size: 9.5px; color: #78716c; }
    .lista { break-before: page; }
    .lista h1 { font-size: 18px; margin: 0 0 2px; } .lista p { margin: 0 0 8px; color: #57534e; font-size: 11px; }
    .cols { columns: 2; column-gap: 10mm; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    tr { break-inside: avoid; } td { border-bottom: 1px solid #e7e5e4; padding: 3.5px 4px; }
    td.num { font-weight: 800; font-size: 13px; text-align: center; width: 38px; } td.emp { color: #57534e; font-size: 9.5px; white-space: nowrap; } td.emp i { margin-right: 4px; }
    .barra { position: fixed; top: 8px; right: 8px; } @media print { .barra { display: none; } }
    .barra button { font: 600 13px sans-serif; padding: 8px 14px; border-radius: 8px; border: 0; background: #1c1917; color: #fff; cursor: pointer; }
  </style></head><body>
    <div class="barra"><button onclick="print()">🖨️ Imprimir</button></div>
    <div class="plano">
      <div class="cab"><div><h1>Mesas · Fiesta de fin de año</h1><p>${EVENTO}</p></div><div class="der">${p.invitados.length} invitados · ${p.g.mesas} mesas de ${p.g.sillas}${p.sinMesa.length ? ` · <b style="color:#b91c1c">${p.sinMesa.length} sin silla</b>` : ''}</div></div>
      <div class="ley">${p.empresas.map((e) => `<span><i style="background:${p.color[e]}"></i>${h(e)} (${p.invitados.filter((x) => x.empresa === e).length})</span>`).join('')}</div>
      <div class="g">${mesas}</div>
      <div class="pie"><span>Impreso ${h(hoy)}</span><span>Hecho por NXUS AI</span></div>
    </div>
    <div class="lista"><h1>Lista para la entrada (A-Z)</h1><p>Busca el nombre y la mesa. ${az.length} personas.</p><div class="cols"><table><tbody>${lista}</tbody></table></div></div>
    <script>setTimeout(() => print(), 500)<\/script></body></html>`)
  w.document.close()
}

// -- editar ------------------------------------------------------------------------

const mesaDe = (p, id) => p.mesas.find((m) => m.invitados.some((y) => y.id === id))
const punto = (p, x) => `<i style="background:${p.color[x.empresa]}"></i>`

/** Paso 1: ¿a qué mesa lo pasamos? */
function mover(id) {
  const p = plan()
  const x = p.invitados.find((y) => y.id === id)
  if (!x) return
  const actual = mesaDe(p, id)
  c.abrirVentana(
    `Mover a ${h(x.nombre)}`,
    `<div id="mesas-paso">
     <p class="mesas-guia">${punto(p, x)}<b>${h(x.nombre)}</b> · ${h(x.empresa)}<br>Está en la <b>${actual ? h(tituloMesa(actual)) : 'ninguna mesa'}</b>${p.g.fijos[id] ? ' 📌' : ''}. <b>¿A qué mesa lo pasamos?</b></p>
     <div class="mesas-elegir">${p.mesas
       .map((m) => {
         const llena = m.invitados.length >= p.g.sillas && m !== actual
         return `<button class="btn ${m === actual ? 'principal' : ''} ${llena ? 'llena' : 'con-lugar'}" data-mesas-a="${m.numero}" data-mesas-quien="${id}" ${m === actual ? 'disabled' : ''}>${m.numero}${m.nombre ? ` · ${h(m.nombre)}` : ''}<small>${m === actual ? 'aquí está' : llena ? 'llena' : `${p.g.sillas - m.invitados.length} libre${p.g.sillas - m.invitados.length === 1 ? '' : 's'}`}</small></button>`
       })
       .join('')}</div>
     <p class="ayuda">Las mesas en gris están llenas: si eliges una, te pregunto a quién pasamos a su lugar.</p>
     <div class="v-botones"><button class="btn chico" data-mesas-editar="${id}">✏️ Editar nombre o empresa</button>
     ${p.g.fijos[id] ? `<button class="btn chico" data-mesas-soltar="${id}">Que el sistema lo acomode</button>` : ''}</div>
    </div>`,
    { chica: true },
  )
}

/** Paso 2 (mesa llena): ¿a quién quitamos de esa mesa para pasarlo a la mesa de donde viene? */
function mesaLlena(id, numero) {
  const p = plan()
  const x = p.invitados.find((y) => y.id === id)
  const m = p.mesas[numero - 1]
  const actual = mesaDe(p, id)
  const caja = document.getElementById('mesas-paso')
  if (!x || !m) return
  if (!caja) return mover(id), mesaLlena(id, numero)
  const libres = p.mesas.filter((y) => y !== actual && y.invitados.length < p.g.sillas)
  caja.innerHTML = `
    <p class="mesas-guia">La <b>${h(tituloMesa(m))}</b> está llena (${m.invitados.length}/${p.g.sillas}).<br>
    ${actual ? `<b>¿A quién quitamos de la Mesa ${m.numero} para pasarlo a la ${h(tituloMesa(actual))}</b>, donde estaba ${h(x.nombre)}?` : `${h(x.nombre)} no tiene mesa, así que no hay a dónde pasar a otra persona: elige una mesa con lugar.`}</p>
    ${actual ? `<div class="mesas-cambiar">${m.invitados.map((y) => `<button class="btn" data-mesas-confirmar="${y.id}" data-mesas-quien="${id}"><span class="mc-n">${punto(p, y)}${h(y.nombre)}</span><small>${h(y.empresa)}${y.fijo ? ' · 📌' : ''}</small></button>`).join('')}</div>` : ''}
    <div class="mesas-o">o</div>
    <button class="btn" data-mesas-libres="${id}">Mejor mándalo a una mesa con lugar (${libres.length})</button>
    <div class="v-botones"><button class="btn chico fantasma" data-mesas-mover="${id}">← Elegir otra mesa</button></div>`
}

/** Paso 3: confirmar el cambio de lugar. */
function confirmarCambio(a, b) {
  const p = plan()
  const xa = p.invitados.find((y) => y.id === a)
  const xb = p.invitados.find((y) => y.id === b)
  const ma = mesaDe(p, a)
  const mb = mesaDe(p, b)
  if (!xa || !xb || !ma || !mb) return c.avisar('Alguno de los dos no tiene mesa', true)
  if (ma === mb) return c.avisar('Ya están en la misma mesa', true)
  const html = `
    <p class="mesas-guia"><b>¿Confirmas el cambio?</b></p>
    <div class="mesas-resumen">
      <div>${punto(p, xa)}<b>${h(xa.nombre)}</b><span>${h(tituloMesa(ma))} → <b>${h(tituloMesa(mb))}</b></span></div>
      <div>${punto(p, xb)}<b>${h(xb.nombre)}</b><span>${h(tituloMesa(mb))} → <b>${h(tituloMesa(ma))}</b></span></div>
    </div>
    <div class="v-botones"><button class="btn principal" data-mesas-cambiar="${b}" data-mesas-quien="${a}">✅ Sí, cambiarlos</button><button class="btn" data-mesas-a="${mb.numero}" data-mesas-quien="${a}">← Elegir a otra persona</button></div>`
  const caja = document.getElementById('mesas-paso')
  if (caja) caja.innerHTML = html
  else c.abrirVentana('Cambiar de lugar', `<div id="mesas-paso">${html}</div>`, { chica: true })
}

/** La opción de no intercambiar: solo las mesas con sillas libres. */
function mesasConLugar(id) {
  const p = plan()
  const x = p.invitados.find((y) => y.id === id)
  const actual = mesaDe(p, id)
  // Primero las de su misma empresa; las mesas con nombre (Dueños, Banda…) al final.
  const libres = p.mesas
    .filter((m) => m !== actual && m.invitados.length < p.g.sillas)
    .sort((a, b) => Boolean(a.nombre) - Boolean(b.nombre) || b.invitados.some((y) => y.empresa === x?.empresa) - a.invitados.some((y) => y.empresa === x?.empresa) || a.numero - b.numero)
  const caja = document.getElementById('mesas-paso')
  if (!caja || !x) return
  caja.innerHTML = `
    <p class="mesas-guia">Mesas con lugar para <b>${h(x.nombre)}</b>:</p>
    ${
      libres.length
        ? `<div class="mesas-elegir">${libres.map((m) => `<button class="btn con-lugar" data-mesas-a="${m.numero}" data-mesas-quien="${id}">${m.numero}${m.nombre ? ` · ${h(m.nombre)}` : ''}<small>${p.g.sillas - m.invitados.length} libre${p.g.sillas - m.invitados.length === 1 ? '' : 's'}</small></button>`).join('')}</div>`
        : '<div class="vacio-msg">No hay mesas con lugar. Sube el número de <b>Mesas</b> arriba (o de sillas) y vuelve a intentar.</div>'
    }
    <div class="v-botones"><button class="btn chico fantasma" data-mesas-mover="${id}">← Elegir otra mesa</button></div>`
}

/** Lleva a alguien a una mesa: si hay lugar, listo; si está llena, la pregunta de a quién quitar. */
async function llevarA(id, numero, { arrastrado = false } = {}) {
  const r = await moverA(id, numero)
  if (r.llena) {
    if (arrastrado) mover(id)
    return mesaLlena(id, numero)
  }
  c.cerrarVentana()
  c.pintarVista()
  c.avisar(`${nombreDe(id)} pasó a la ${tituloMesa(r.mesa)} · si te equivocaste, toca ↶ Deshacer`)
}

/** Pone a una persona en una mesa (y la deja fija). Si está llena, avisa. */
export async function moverA(id, numero) {
  await cargar()
  const p = plan()
  const m = p.mesas[numero - 1]
  if (!m) throw new Error(`No hay mesa ${numero}. Hay ${p.mesas.length}.`)
  const actual = p.mesas.find((y) => y.invitados.some((z) => z.id === id))
  if (m !== actual && m.invitados.length >= p.g.sillas) return { llena: true, mesa: m }
  // Los que estaban en su mesa actual sin fijar se quedan donde están (para que no se reacomoden).
  const fijarTambien = actual ? actual.invitados.filter((y) => y.id !== id && !p.g.fijos[y.id]).map((y) => ({ asistente_id: y.id, mesa: actual.numero })) : []
  const destinoFijar = m.invitados.filter((y) => !p.g.fijos[y.id]).map((y) => ({ asistente_id: y.id, mesa: m.numero }))
  await fijar([...fijarTambien, ...destinoFijar, { asistente_id: id, mesa: numero }], `${nombreDe(id)} → ${tituloMesa(m)}`)
  return { llena: false, mesa: m }
}

/** Cambia de lugar a dos personas (las dos quedan fijas). */
export async function cambiarLugar(a, b) {
  await cargar()
  const p = plan()
  const ma = p.mesas.find((m) => m.invitados.some((x) => x.id === a))
  const mb = p.mesas.find((m) => m.invitados.some((x) => x.id === b))
  if (!ma || !mb) throw new Error('Alguno de los dos no tiene mesa')
  const resto = [...ma.invitados, ...mb.invitados].filter((x) => x.id !== a && x.id !== b && !p.g.fijos[x.id]).map((x) => ({ asistente_id: x.id, mesa: ma.invitados.includes(x) ? ma.numero : mb.numero }))
  await fijar([...resto, { asistente_id: a, mesa: mb.numero }, { asistente_id: b, mesa: ma.numero }], `${nombreDe(a)} ⇄ ${nombreDe(b)}`)
  return { ma, mb }
}

export async function nombrar(numero, nombre) {
  await cargar()
  guardado.nombres[numero] = String(nombre || '').trim().slice(0, 40)
  if (enBase) await D().nombrarMesa(numero, guardado.nombres[numero])
  else alNavegador()
}

async function alClic(e) {
  const b = e.target.closest('[data-mesas], [data-mesas-editar], [data-mesas-mover], [data-mesas-a], [data-mesas-cambiar], [data-mesas-confirmar], [data-mesas-libres], [data-mesas-soltar], [data-mesas-nombre]')
  if (!b || !c) return
  const d = b.dataset
  try {
    if (d.mesas === 'abrir') {
      S().fiestaMesas = true
      await cargar()
      return c.pintarVista()
    }
    if (d.mesas === 'volver') {
      S().fiestaMesas = false
      return c.pintarVista()
    }
    if (d.mesas === 'imprimir') return imprimir()
    if (d.mesas === 'excel') return bajarExcel()
    if (d.mesas === 'actualizar') {
      await cargar(true)
      return c.pintarVista()
    }
    if (!puedoEditar()) return
    if (d.mesas === 'deshacer') {
      const ultimo = pila.pop()
      if (!ultimo) return
      await c.ocupado(b, () => fijar(ultimo.antes, null))
      c.avisar(`Deshecho: ${ultimo.que}`)
      return c.pintarVista()
    }
    if (d.mesas === 'fijar-todo') {
      const p = plan()
      const lista = p.mesas.flatMap((m) => m.invitados.map((x) => ({ asistente_id: x.id, mesa: m.numero })))
      await c.ocupado(b, () => fijar(lista, 'fijar el acomodo'))
      c.avisar('Listo: el acomodo quedó fijo. Si se agrega alguien, solo a esa persona la acomoda el sistema.')
      return c.pintarVista()
    }
    if (d.mesas === 'reiniciar') {
      if (!(await c.preguntar('Acomodo automático', 'Se quitan TODAS las mesas fijas (también la de los Dueños) y el sistema acomoda a todos otra vez. ¿Seguro?', { boton: 'Sí, reacomodar', peligro: true }))) return
      pila.push({ que: 'acomodo automático', antes: Object.entries(guardado.fijos).map(([asistente_id, mesa]) => ({ asistente_id, mesa })) })
      guardado.fijos = {}
      if (enBase) await D().quitarTodasLasMesas()
      else alNavegador()
      return c.pintarVista()
    }
    if (d.mesasEditar) return c.editarInvitado(d.mesasEditar)
    if (d.mesasMover) return mover(d.mesasMover)
    if (d.mesasA) return llevarA(d.mesasQuien, Number(d.mesasA))
    if (d.mesasConfirmar) return confirmarCambio(d.mesasQuien, d.mesasConfirmar)
    if (d.mesasLibres) return mesasConLugar(d.mesasLibres)
    if (d.mesasCambiar) {
      const r = await cambiarLugar(d.mesasQuien, d.mesasCambiar)
      c.cerrarVentana()
      c.pintarVista()
      c.avisar(`Listo: ${nombreDe(d.mesasQuien)} → ${tituloMesa(r.mb)} y ${nombreDe(d.mesasCambiar)} → ${tituloMesa(r.ma)} · ↶ Deshacer si te equivocaste`)
      return
    }
    if (d.mesasSoltar) {
      await fijar([{ asistente_id: d.mesasSoltar, mesa: null }], `${nombreDe(d.mesasSoltar)}: que lo acomode el sistema`)
      c.cerrarVentana()
      return c.pintarVista()
    }
    if (d.mesasNombre) {
      const n = Number(d.mesasNombre)
      const nombre = await c.pedirTexto(`Nombre de la mesa ${n}`, 'Por ejemplo: Dueños, Banda, Mi Semago (escribe - para quitarlo)', guardado.nombres[n] ?? '')
      if (nombre == null || nombre === false) return
      await nombrar(n, String(nombre).trim() === '-' ? '' : nombre)
      return c.pintarVista()
    }
  } catch (err) {
    c.falla(err)
  }
}

async function alCambiar(e) {
  const t = e.target
  if (!t.matches?.('[data-mesas-ajuste]') || !puedoEditar()) return
  const n = Math.round(Number(t.value))
  const nuevo = { mesas: guardado.mesas, sillas: guardado.sillas }
  if (t.dataset.mesasAjuste === 'mesas' && n >= 1 && n <= 80) nuevo.mesas = n
  if (t.dataset.mesasAjuste === 'sillas' && n >= 2 && n <= 20) nuevo.sillas = n
  try {
    Object.assign(guardado, nuevo)
    if (enBase) await D().ajustesMesas(nuevo)
    else alNavegador()
  } catch (err) {
    c.falla(err)
  }
  c.pintarVista()
}

// -- Ultron ------------------------------------------------------------------------

function buscar(nombre) {
  const q = sinAcentos(nombre)
  const todos = S().fiesta || []
  const exactos = todos.filter((x) => sinAcentos(x.nombre) === q)
  if (exactos.length) return exactos
  return todos.filter((x) => sinAcentos(x.nombre).includes(q) || q.split(/\s+/).every((w) => sinAcentos(x.nombre).includes(w)))
}
function una(nombre) {
  const l = buscar(nombre)
  if (!l.length) throw new Error(`No encontré a "${nombre}" en la lista de la fiesta.`)
  if (l.length > 1) throw new Error(`Hay ${l.length} personas que coinciden con "${nombre}": ${l.slice(0, 8).map((x) => `${x.nombre} (${x.empresa})`).join(', ')}. ¿Cuál?`)
  return l[0]
}
const repintar = () => S().vista === 'fiesta' && S().fiestaMesas && c.pintarVista()

/** Lo que Ultron puede hacer con las mesas (con los permisos de quien le habla). */
export function herramientas() {
  return {
    mesas_fiesta: async ({ mesa = 0, nombre = '' } = {}) => {
      await cargar()
      const p = plan()
      if (String(nombre).trim()) {
        const l = buscar(nombre)
        if (!l.length) return `No encontré a "${nombre}" en la lista.`
        return l.map((x) => {
          const m = p.mesas.find((y) => y.invitados.some((z) => z.id === x.id))
          return `${x.nombre} (${x.empresa}): ${m ? tituloMesa(m) : 'sin mesa'}${p.g.fijos[x.id] ? ' (fija)' : ''}`
        }).join('\n')
      }
      if (Number(mesa)) {
        const m = p.mesas[Number(mesa) - 1]
        if (!m) return `No hay mesa ${mesa}; hay ${p.mesas.length}.`
        return `${tituloMesa(m)} (${m.invitados.length}/${p.g.sillas}): ${m.invitados.map((x) => `${x.nombre} (${x.empresa})`).join(', ') || 'libre'}`
      }
      return [
        `Mesas de la fiesta: ${p.g.mesas} mesas de ${p.g.sillas} sillas, ${p.invitados.length} invitados${p.sinMesa.length ? `, ${p.sinMesa.length} sin silla` : ''}. ${puedoEditar() ? 'Quien te habla SÍ puede cambiar el acomodo.' : 'Quien te habla solo puede verlo (no cambiarlo).'}`,
        ...p.mesas.map((m) => `- ${tituloMesa(m)} (${m.invitados.length}/${p.g.sillas}): ${m.invitados.map((x) => x.nombre).join(', ') || 'libre'}`),
      ].join('\n')
    },
    mover_a_mesa: async ({ nombre = '', mesa = 0 } = {}) => {
      if (!puedoEditar()) return 'Esta persona no tiene permiso para cambiar las mesas (solo Eduardo, Senen y Marisol).'
      try {
        const x = una(nombre)
        const r = await moverA(x.id, Number(mesa))
        if (r.llena) return `La ${tituloMesa(r.mesa)} está llena (${r.mesa.invitados.map((y) => y.nombre).join(', ')}). Pregunta con quién cambia de lugar y usa cambiar_lugar.`
        repintar()
        return `Listo: ${x.nombre} quedó en la ${tituloMesa(r.mesa)}.`
      } catch (err) {
        return err.message
      }
    },
    cambiar_lugar: async ({ nombre1 = '', nombre2 = '' } = {}) => {
      if (!puedoEditar()) return 'Esta persona no tiene permiso para cambiar las mesas (solo Eduardo, Senen y Marisol).'
      try {
        const a = una(nombre1)
        const b = una(nombre2)
        const r = await cambiarLugar(a.id, b.id)
        repintar()
        return `Listo: ${a.nombre} pasó a la ${tituloMesa(r.mb)} y ${b.nombre} a la ${tituloMesa(r.ma)}.`
      } catch (err) {
        return err.message
      }
    },
    nombrar_mesa: async ({ mesa = 0, nombre = '' } = {}) => {
      if (!puedoEditar()) return 'Esta persona no tiene permiso para cambiar las mesas (solo Eduardo, Senen y Marisol).'
      await cargar()
      if (!Number(mesa) || Number(mesa) > guardado.mesas) return `No hay mesa ${mesa}.`
      try {
        await nombrar(Number(mesa), nombre)
        repintar()
        return `Listo: la mesa ${mesa} se llama "${String(nombre).trim()}".`
      } catch (err) {
        return err.message
      }
    },
  }
}
