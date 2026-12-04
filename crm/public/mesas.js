// Fiesta → 🪑 Mesas: acomoda a los invitados en las mesas, por empresa.
//
// Cómo acomoda: cada empresa llena sus mesas completas; lo que sobra de cada
// una se junta en mesas compartidas (sin partir a una empresa si cabe junta).
// Las personas que se registraron juntas quedan juntas (van en el orden en que
// se agregaron). Los cambios a mano ("mover a otra mesa") se guardan en este
// navegador; el plano se imprime o se baja en Excel para compartirlo.

import { descargar, excel } from './excel.js'

const CLAVE = 'crm-mesas-fiesta'
const COLORES = ['#2563eb', '#f59e0b', '#dc2626', '#16a34a', '#0d9488', '#9333ea', '#db2777', '#ea580c', '#4f46e5', '#65a30d']

let c
export function montar(herramientas) {
  c = herramientas
  document.addEventListener('click', alClic)
  document.addEventListener('change', alCambiar)
}

const S = () => c.S
const h = (s) => c.h(s)

function ajustes() {
  let a = {}
  try {
    a = JSON.parse(localStorage.getItem(CLAVE) || '{}')
  } catch {}
  return { mesas: Number(a.mesas) || 17, sillas: Number(a.sillas) || 8, cambios: a.cambios && typeof a.cambios === 'object' ? a.cambios : {} }
}
function guardar(a) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(a))
  } catch {}
}

/** El color de cada empresa (siempre el mismo para la misma empresa). */
function colores(empresas) {
  return Object.fromEntries(empresas.map((e, i) => [e, COLORES[i % COLORES.length]]))
}

/** [{ numero, invitados: [...] }] con las mesas acomodadas, y quién no alcanzó silla. */
export function acomodar(invitados, { mesas, sillas, cambios = {} }) {
  const porEmpresa = new Map()
  for (const x of [...invitados].sort((a, b) => String(a.creada || '').localeCompare(String(b.creada || '')) || a.nombre.localeCompare(b.nombre, 'es'))) {
    if (!porEmpresa.has(x.empresa)) porEmpresa.set(x.empresa, [])
    porEmpresa.get(x.empresa).push(x)
  }
  const grupos = [...porEmpresa.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
  const llenas = []
  const restos = []
  for (const [empresa, lista] of grupos) {
    let i = 0
    for (; i + sillas <= lista.length; i += sillas) llenas.push(lista.slice(i, i + sillas))
    if (i < lista.length) restos.push({ empresa, lista: lista.slice(i) })
  }
  // Lo que sobra de cada empresa: mesas compartidas, la más grande primero, sin partir grupos si caben.
  // Si alcanzan las mesas, cada empresa en su propia mesa; si no, se juntan.
  const separadas = llenas.length + restos.length <= mesas
  const compartidas = []
  for (const r of restos.sort((a, b) => b.lista.length - a.lista.length)) {
    if (separadas) {
      compartidas.push([...r.lista])
      continue
    }
    const mesa = compartidas.find((m) => m.length + r.lista.length <= sillas)
    if (mesa) mesa.push(...r.lista)
    else compartidas.push([...r.lista])
  }
  let todas = [...llenas, ...compartidas]
  if (separadas) {
    // Sobran mesas: cada empresa se reparte parejo en sus mesas (nadie queda solo en una mesa).
    todas = []
    for (const [, lista] of grupos) {
      const k = Math.ceil(lista.length / sillas)
      let i = 0
      for (let t = 0; t < k; t++) {
        const n = Math.floor(lista.length / k) + (t < lista.length % k ? 1 : 0)
        todas.push(lista.slice(i, i + n))
        i += n
      }
    }
  }
  // Si no alcanzan las mesas: la mesa más chica se reparte en los lugares libres
  // (primero en mesas de su misma empresa). Si ya no hay lugar, se queda sin mesa.
  while (todas.length > mesas) {
    todas.sort((a, b) => b.length - a.length)
    const chica = todas.pop()
    const resto = []
    for (const x of chica) {
      const destino = todas.filter((m) => m.length < sillas).sort((a, b) => (b[0]?.empresa === x.empresa) - (a[0]?.empresa === x.empresa) || b.length - a.length)[0]
      if (destino) destino.push(x)
      else resto.push(x)
    }
    if (resto.length) {
      todas.push(resto)
      break
    }
  }
  // Orden: por empresa (como van en la lista) y las compartidas al final.
  const orden = new Map(grupos.map(([e], i) => [e, i]))
  todas.sort((a, b) => {
    const mezclaA = new Set(a.map((x) => x.empresa)).size > 1
    const mezclaB = new Set(b.map((x) => x.empresa)).size > 1
    return mezclaA - mezclaB || orden.get(a[0]?.empresa) - orden.get(b[0]?.empresa)
  })
  const resultado = Array.from({ length: mesas }, (_, i) => ({ numero: i + 1, invitados: [] }))
  const sinMesa = []
  todas.forEach((m, i) => (i < mesas ? resultado[i].invitados.push(...m) : sinMesa.push(...m)))
  // Los cambios a mano.
  for (const [id, numero] of Object.entries(cambios)) {
    const destino = resultado[Number(numero) - 1]
    if (!destino) continue
    const desde = resultado.find((m) => m.invitados.some((x) => x.id === id))
    const x = desde?.invitados.find((y) => y.id === id) ?? sinMesa.find((y) => y.id === id)
    if (!x || desde === destino || destino.invitados.length >= sillas) continue
    if (desde) desde.invitados = desde.invitados.filter((y) => y.id !== id)
    else sinMesa.splice(sinMesa.indexOf(x), 1)
    destino.invitados.push(x)
  }
  return { mesas: resultado, sinMesa }
}

function plan() {
  const a = ajustes()
  const invitados = S().fiesta || []
  const r = acomodar(invitados, a)
  const empresas = [...new Set(invitados.map((x) => x.empresa))].sort()
  return { ...r, a, invitados, empresas, color: colores(empresas) }
}

function dibujoMesa(m, sillas, color) {
  const R = 46
  const sillasSvg = Array.from({ length: sillas }, (_, i) => {
    const ang = (i / sillas) * Math.PI * 2 - Math.PI / 2
    const x = 80 + Math.cos(ang) * (R + 18)
    const y = 80 + Math.sin(ang) * (R + 18)
    const p = m.invitados[i]
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11" fill="${p ? color[p.empresa] : '#e7e5e4'}" stroke="#fff" stroke-width="2"><title>${p ? h(p.nombre) : 'Libre'}</title></circle><text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" class="silla-n">${i + 1}</text>`
  }).join('')
  return `<svg viewBox="0 0 160 160" class="mesa-svg" aria-hidden="true"><circle cx="80" cy="80" r="${R}" class="mesa-cubierta"/><text x="80" y="76" class="mesa-num">${m.numero}</text><text x="80" y="96" class="mesa-cupo">${m.invitados.length}/${sillas}</text>${sillasSvg}</svg>`
}

export function vista() {
  const p = plan()
  const total = p.invitados.length
  const cupo = p.a.mesas * p.a.sillas
  const ocupadas = p.mesas.filter((m) => m.invitados.length).length
  const hayCambios = Object.keys(p.a.cambios).length
  return `
    <div class="fiesta-cabeza">
      <div><h2>🪑 Mesas de la fiesta</h2><p class="ayuda">Acomodo automático por empresa: cada empresa llena sus mesas y lo que sobra comparte mesa. Toca un nombre para moverlo a otra mesa. Los cambios se guardan en esta computadora; para compartirlo, imprímelo o bájalo en Excel.</p></div>
      <div class="fiesta-botones">
        <button class="btn chico" data-mesas="volver">← Lista de invitados</button>
        <button class="btn chico principal" data-mesas="imprimir">🖨️ Imprimir plano</button>
        <button class="btn chico" data-mesas="excel">⬇️ Excel con mesas</button>
        ${hayCambios ? '<button class="btn chico" data-mesas="reiniciar">↺ Volver al acomodo automático</button>' : ''}
      </div>
    </div>
    <div class="mesas-datos">
      <label>Mesas <input type="number" min="1" max="80" value="${p.a.mesas}" data-mesas-ajuste="mesas"></label>
      <label>Sillas por mesa <input type="number" min="2" max="20" value="${p.a.sillas}" data-mesas-ajuste="sillas"></label>
      <span class="chip">${total} invitados</span><span class="chip">${cupo} sillas</span><span class="chip">${ocupadas} mesas con gente</span>
      ${total > cupo ? `<span class="chip urgente">Faltan ${total - cupo} sillas</span>` : `<span class="chip">${cupo - total} sillas libres</span>`}
    </div>
    <div class="mesas-leyenda">${p.empresas.map((e) => `<span><i style="background:${p.color[e]}"></i>${h(e)} · ${p.invitados.filter((x) => x.empresa === e).length}</span>`).join('')}</div>
    ${p.sinMesa.length ? `<div class="vacio-msg"><b>Sin silla: ${p.sinMesa.length}</b>${p.sinMesa.map((x) => h(x.nombre)).join(', ')}. Agrega mesas o sillas arriba.</div>` : ''}
    ${
      !total
        ? '<div class="vacio-msg">Todavía no hay invitados en la lista.</div>'
        : `<div class="mesas-rejilla">${p.mesas
            .map(
              (m) => `<div class="mesa-tarjeta ${m.invitados.length ? '' : 'libre'}">
        ${dibujoMesa(m, p.a.sillas, p.color)}
        <ol class="mesa-nombres">${m.invitados.map((x) => `<li><button data-mesas-mover="${x.id}"><i style="background:${p.color[x.empresa]}"></i>${h(x.nombre)}${p.a.cambios[x.id] ? ' <em>✋</em>' : ''}</button></li>`).join('') || '<li class="ayuda">Mesa libre</li>'}</ol>
      </div>`,
            )
            .join('')}</div>`
    }`
}

function filas(p) {
  const out = []
  for (const m of p.mesas) m.invitados.forEach((x, i) => out.push({ mesa: m.numero, silla: i + 1, nombre: x.nombre, empresa: x.empresa, telefono: x.telefono || '' }))
  for (const x of p.sinMesa) out.push({ mesa: '', silla: '', nombre: x.nombre, empresa: x.empresa, telefono: x.telefono || '' })
  return out
}

function bajarExcel() {
  const p = plan()
  const f = filas(p)
  const hojas = [
    { nombre: 'Por mesa', filas: [['Mesa', 'Silla', 'Nombre', 'Empresa', 'Teléfono'], ...f.map((x) => [x.mesa, x.silla, x.nombre, x.empresa, x.telefono])] },
    { nombre: 'Lista A-Z (entrada)', filas: [['Nombre', 'Mesa', 'Empresa'], ...[...f].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((x) => [x.nombre, x.mesa || 'Sin mesa', x.empresa])] },
    ...p.empresas.map((e) => ({ nombre: e, filas: [['Nombre', 'Mesa', 'Silla'], ...f.filter((x) => x.empresa === e).map((x) => [x.nombre, x.mesa || 'Sin mesa', x.silla])] })),
  ]
  descargar(excel(hojas), 'Mesas fiesta.xlsx')
}

function imprimir() {
  const p = plan()
  const w = window.open('', '_blank')
  if (!w) return c.avisar('Tu navegador bloqueó la ventana. Permite ventanas emergentes para este sitio.', true)
  const mesas = p.mesas
    .map(
      (m) => `<div class="m">${dibujoMesa(m, p.a.sillas, p.color)}<ol>${m.invitados.map((x) => `<li><i style="background:${p.color[x.empresa]}"></i>${h(x.nombre)}</li>`).join('') || '<li style="color:#999">Libre</li>'}</ol></div>`,
    )
    .join('')
  const az = filas(p)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map((x) => `<tr><td>${h(x.nombre)}</td><td><b>${x.mesa || '—'}</b></td><td>${h(x.empresa)}</td></tr>`)
    .join('')
  w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Mesas de la fiesta</title><style>
    body{font:13px/1.35 -apple-system,Segoe UI,Roboto,sans-serif;color:#1c1917;margin:18px}
    h1{font-size:22px;margin:0 0 4px} p{margin:0 0 10px;color:#57534e}
    .ley{display:flex;gap:14px;flex-wrap:wrap;margin:6px 0 12px} .ley span{display:inline-flex;gap:6px;align-items:center} i{display:inline-block;width:10px;height:10px;border-radius:50%}
    .g{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
    .m{border:1px solid #d6d3d1;border-radius:12px;padding:6px;break-inside:avoid}
    .m svg{width:120px;display:block;margin:0 auto}
    .m ol{margin:4px 0 0;padding-left:18px} .m li{margin:1px 0}
    .mesa-cubierta{fill:#fafaf9;stroke:#a8a29e;stroke-width:2}.mesa-num{font:800 26px sans-serif;text-anchor:middle;fill:#1c1917}.mesa-cupo{font:600 11px sans-serif;text-anchor:middle;fill:#78716c}.silla-n{font:700 9px sans-serif;text-anchor:middle;fill:#fff}
    table{border-collapse:collapse;width:100%;margin-top:8px} td,th{border-bottom:1px solid #e7e5e4;padding:3px 6px;text-align:left}
    .salto{break-before:page}
    @media print{body{margin:8mm}}
  </style></head><body>
    <h1>🎉 Mesas de la fiesta</h1><p>${p.invitados.length} invitados · ${p.a.mesas} mesas de ${p.a.sillas} sillas${p.sinMesa.length ? ` · <b style="color:#b91c1c">${p.sinMesa.length} sin silla</b>` : ''}</p>
    <div class="ley">${p.empresas.map((e) => `<span><i style="background:${p.color[e]}"></i>${h(e)}</span>`).join('')}</div>
    <div class="g">${mesas}</div>
    <div class="salto"><h1>Lista para la entrada (A-Z)</h1><table><tr><th>Nombre</th><th>Mesa</th><th>Empresa</th></tr>${az}</table></div>
    <script>setTimeout(()=>print(),400)<\/script></body></html>`)
  w.document.close()
}

function mover(id) {
  const p = plan()
  const x = p.invitados.find((y) => y.id === id)
  if (!x) return
  const actual = p.mesas.find((m) => m.invitados.some((y) => y.id === id))?.numero
  c.abrirVentana(
    `Mover a ${h(x.nombre)}`,
    `<p class="ayuda" style="margin-top:0">${h(x.empresa)} · ahora en la mesa <b>${actual ?? 'ninguna'}</b>. Elige a qué mesa pasa:</p>
     <div class="mesas-elegir">${p.mesas
       .map((m) => {
         const llena = m.invitados.length >= p.a.sillas && m.numero !== actual
         return `<button class="btn ${m.numero === actual ? 'principal' : ''}" ${llena ? 'disabled' : ''} data-mesas-a="${m.numero}" data-mesas-quien="${id}">Mesa ${m.numero}<small>${m.invitados.length}/${p.a.sillas}</small></button>`
       })
       .join('')}</div>`,
    { chica: true },
  )
}

function alClic(e) {
  const b = e.target.closest('[data-mesas], [data-mesas-mover], [data-mesas-a]')
  if (!b || !c) return
  const d = b.dataset
  if (d.mesas === 'abrir') {
    S().fiestaMesas = true
    return c.pintarVista()
  }
  if (d.mesas === 'volver') {
    S().fiestaMesas = false
    return c.pintarVista()
  }
  if (d.mesas === 'imprimir') return imprimir()
  if (d.mesas === 'excel') return bajarExcel()
  if (d.mesas === 'reiniciar') {
    const a = ajustes()
    a.cambios = {}
    guardar(a)
    return c.pintarVista()
  }
  if (d.mesasMover) return mover(d.mesasMover)
  if (d.mesasA) {
    const a = ajustes()
    a.cambios[d.mesasQuien] = Number(d.mesasA)
    guardar(a)
    c.cerrarVentana()
    c.pintarVista()
  }
}

function alCambiar(e) {
  const t = e.target
  if (!t.matches?.('[data-mesas-ajuste]')) return
  const a = ajustes()
  const n = Math.round(Number(t.value))
  if (t.dataset.mesasAjuste === 'mesas' && n >= 1 && n <= 80) a.mesas = n
  if (t.dataset.mesasAjuste === 'sillas' && n >= 2 && n <= 20) a.sillas = n
  guardar(a)
  c.pintarVista()
}
