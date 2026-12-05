// Lo "pro" del Centro de trabajo: que se sienta como una app de primera.
//
// · ⌘K / Ctrl+K (o 🔍): buscador universal. Secciones, tareas por folio o nombre,
//   invitados de la fiesta y acciones rápidas, con flechas y Enter.
// · Atajos: N = nueva tarea, / = buscar, 1-9 = secciones, ? = ver atajos.
// · Celular: jalar hacia abajo para actualizar; deslizar las ventanas hacia abajo
//   para cerrarlas; transiciones suaves entre secciones.

let c
const $ = (s, r = document) => r.querySelector(s)
const sinAcentos = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const reducido = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function montar(herramientas) {
  c = herramientas
  document.addEventListener('keydown', teclas)
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-accion="buscador"]')) abrir()
  })
  jalarParaActualizar()
  deslizarParaCerrar()
}

/** Cambia de sección con una transición suave (si el navegador sabe). */
export function transicion(cambio) {
  if (!document.startViewTransition || reducido()) return cambio()
  document.startViewTransition(() => cambio())
}

// -- buscador universal ---------------------------------------------------------

let elegido = 0
let resultados = []

function opciones(q) {
  const S = c.S
  const t = sinAcentos(q).trim()
  const out = []
  const vistas = c.vistas()
  for (const v of vistas) out.push({ tipo: 'Sección', ico: '🧭', texto: c.nombreVista(v), hacer: () => c.irA(v) })
  if (c.puedoPedir()) out.push({ tipo: 'Acción', ico: '➕', texto: c.esEquipo() ? 'Registrar tarea de un cliente' : 'Pedir una tarea nueva', atajo: 'N', hacer: () => c.nuevaTarea() })
  if (vistas.includes('fiesta')) out.push({ tipo: 'Acción', ico: '🪑', texto: 'Acomodar las mesas de la fiesta', hacer: () => c.irA('fiesta', () => (S.fiestaMesas = true)) })
  out.push({ tipo: 'Acción', ico: '↻', texto: 'Actualizar todo', hacer: () => c.recargar() })
  out.push({ tipo: 'Acción', ico: '⌨️', texto: 'Ver los atajos de teclado', atajo: '?', hacer: () => ayuda() })
  for (const x of S.tareas ?? []) {
    out.push({ tipo: 'Tarea', ico: x.estatus === 'aprobada' ? '✅' : x.urgente ? '🔥' : '📄', texto: `#${x.folio} · ${x.titulo}`, sub: `${c.empresa(x.empresa_id).nombre} · ${c.textoHoja(x)}`, clave: `${x.folio} ${x.titulo} ${c.empresa(x.empresa_id).nombre}`, hacer: () => c.abrirTarea(x.id) })
  }
  for (const x of S.fiesta ?? []) out.push({ tipo: 'Invitado', ico: '🎉', texto: x.nombre, sub: x.empresa, clave: `${x.nombre} ${x.empresa}`, hacer: () => c.irA('fiesta', () => ((S.fiestaMesas = false), (S.fiestaBusca = x.nombre))) })
  if (!t) return out.filter((x) => x.tipo !== 'Invitado').slice(0, 12)
  const palabras = t.split(/\s+/)
  return out
    .map((x) => {
      const hay = sinAcentos(`${x.clave ?? ''} ${x.texto} ${x.sub ?? ''} ${x.tipo}`)
      if (!palabras.every((p) => hay.includes(p))) return null
      const empieza = sinAcentos(x.texto).startsWith(t) || (x.tipo === 'Tarea' && `#${t}` === sinAcentos(x.texto.split(' ')[0]))
      return { ...x, peso: (empieza ? 0 : 1) + { Sección: 0, Acción: 0.2, Tarea: 0.4, Invitado: 0.6 }[x.tipo] }
    })
    .filter(Boolean)
    .sort((a, b) => a.peso - b.peso)
    .slice(0, 30)
}

function pintarResultados() {
  const caja = $('#buscador-lista')
  if (!caja) return
  caja.innerHTML = resultados.length
    ? resultados
        .map((x, i) => `<button class="bus-fila ${i === elegido ? 'on' : ''}" data-bus="${i}"><span class="bus-ico">${x.ico}</span><span class="bus-txt"><b>${c.h(x.texto)}</b>${x.sub ? `<small>${c.h(x.sub)}</small>` : ''}</span><span class="bus-tipo">${x.atajo ? `<kbd>${x.atajo}</kbd>` : x.tipo}</span></button>`)
        .join('')
    : '<p class="bus-nada">No encontré nada con eso.</p>'
  caja.querySelector('.on')?.scrollIntoView({ block: 'nearest' })
}

export function abrir() {
  if (!c?.S?.yo || $('#buscador')) return
  const capa = document.createElement('div')
  capa.id = 'buscador'
  capa.innerHTML = `<div class="bus-caja" role="dialog" aria-label="Buscar">
    <div class="bus-entrada"><span>🔍</span><input id="buscador-q" type="search" placeholder="Buscar tareas, secciones, invitados…" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div>
    <div id="buscador-lista" class="bus-lista"></div>
    <div class="bus-pie"><span><kbd>↑</kbd><kbd>↓</kbd> moverte</span><span><kbd>Enter</kbd> abrir</span><span><kbd>⌘K</kbd> buscar desde donde sea</span></div>
  </div>`
  document.body.append(capa)
  const q = $('#buscador-q')
  elegido = 0
  resultados = opciones('')
  pintarResultados()
  q.focus()
  q.addEventListener('input', () => {
    elegido = 0
    resultados = opciones(q.value)
    pintarResultados()
  })
  q.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      elegido = (elegido + (e.key === 'ArrowDown' ? 1 : -1) + resultados.length) % Math.max(1, resultados.length)
      pintarResultados()
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      ejecutar(elegido)
    }
  })
  capa.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bus]')
    if (b) return ejecutar(Number(b.dataset.bus))
    if (e.target === capa) cerrar()
  })
}

function ejecutar(i) {
  const x = resultados[i]
  cerrar()
  x?.hacer()
}
function cerrar() {
  $('#buscador')?.remove()
}

function ayuda() {
  c.abrirVentana(
    'Atajos de teclado',
    `<div class="atajos">
      <div><kbd>⌘</kbd><kbd>K</kbd> o <kbd>/</kbd><span>Buscar cualquier cosa</span></div>
      <div><kbd>N</kbd><span>Nueva tarea</span></div>
      <div><kbd>1</kbd> … <kbd>9</kbd><span>Ir a cada sección del menú</span></div>
      <div><kbd>Esc</kbd><span>Cerrar la ventana</span></div>
      <div><kbd>?</kbd><span>Ver estos atajos</span></div>
    </div>`,
    { chica: true },
  )
}

function teclas(e) {
  if (!c?.S?.yo) return
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    return $('#buscador') ? cerrar() : abrir()
  }
  if (e.key === 'Escape' && $('#buscador')) return cerrar()
  const escribiendo = e.target.closest?.('input, textarea, select, [contenteditable="true"]')
  if (escribiendo || e.metaKey || e.ctrlKey || e.altKey || $('#buscador') || !$('#modal').hidden || document.querySelector('.capa-dialogo')) return
  if (e.key === '/') {
    e.preventDefault()
    return abrir()
  }
  if (e.key === '?') return ayuda()
  if (e.key.toLowerCase() === 'n' && c.puedoPedir()) {
    e.preventDefault()
    return c.nuevaTarea()
  }
  if (/^[1-9]$/.test(e.key)) {
    const v = c.vistas()[Number(e.key) - 1]
    if (v) c.irA(v)
  }
}

// -- celular: jalar para actualizar --------------------------------------------------

function jalarParaActualizar() {
  let y0 = null
  let jalon = 0
  let ind = null
  const listo = 78
  document.addEventListener(
    'touchstart',
    (e) => {
      if (scrollY > 0 || !$('#modal').hidden || $('#buscador') || e.touches.length > 1 || !c?.S?.yo) return (y0 = null)
      if (e.target.closest('.mapa-svg, input, textarea, select')) return (y0 = null)
      y0 = e.touches[0].clientY
      jalon = 0
    },
    { passive: true },
  )
  document.addEventListener(
    'touchmove',
    (e) => {
      if (y0 === null) return
      jalon = Math.max(0, e.touches[0].clientY - y0)
      if (jalon < 6) return
      if (!ind) {
        ind = document.createElement('div')
        ind.className = 'jalar'
        ind.innerHTML = '<span></span>'
        document.body.append(ind)
      }
      const p = Math.min(1, jalon / listo)
      ind.style.transform = `translate(-50%, ${Math.min(jalon * 0.55, 70)}px) rotate(${p * 270}deg)`
      ind.style.opacity = String(p)
      ind.classList.toggle('listo', p >= 1)
    },
    { passive: true },
  )
  document.addEventListener('touchend', async () => {
    if (y0 === null) return
    y0 = null
    const el = ind
    ind = null
    if (!el) return
    if (jalon >= listo) {
      el.classList.add('girando')
      navigator.vibrate?.(10)
      try {
        await c.recargar()
      } finally {
        el.remove()
      }
    } else el.remove()
  })
}

// -- celular: deslizar la ventana hacia abajo para cerrarla ------------------------------

function deslizarParaCerrar() {
  let y0 = null
  let v = null
  let dy = 0
  document.addEventListener(
    'touchstart',
    (e) => {
      if (!matchMedia('(max-width: 760px)').matches) return
      const cab = e.target.closest('#modal .ventana-cabeza')
      if (!cab) return
      v = cab.closest('.ventana')
      y0 = e.touches[0].clientY
      dy = 0
      v.style.transition = 'none'
    },
    { passive: true },
  )
  document.addEventListener(
    'touchmove',
    (e) => {
      if (y0 === null || !v) return
      dy = Math.max(0, e.touches[0].clientY - y0)
      v.style.transform = `translateY(${dy}px)`
    },
    { passive: true },
  )
  document.addEventListener('touchend', () => {
    if (y0 === null || !v) return
    y0 = null
    v.style.transition = 'transform .25s ease'
    if (dy > 110) {
      v.style.transform = 'translateY(100%)'
      setTimeout(() => c.cerrarVentana(), 200)
    } else v.style.transform = ''
    v = null
  })
}
