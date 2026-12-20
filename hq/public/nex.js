// NEX dentro de HQ (solo Eduardo): un botón flotante en todas las pantallas.
//   ✍  Escribirle.
//   🎙 Dictar: hablas y lo escribe en la caja (lo revisas y lo mandas).
//   🎧 Conversación: hablas normal mientras trabajas; te contesta con su voz y lo puedes interrumpir.
//   🔊 Que también lea en voz alta lo que te escribe.
// Te lleva a la pantalla que pides, ilumina el botón que no encuentras, busca en todo HQ y
// te propone acciones que solo se hacen si tocas "Sí, hazlo". ⌘J (o Ctrl+J) lo abre.
import { abrirOido } from './nex/oido.js'

export function iniciarNex(ctx) {
  const { D, h, mostrar, aviso, yo, marcarEntrada, marcarSalida, paydays, finanzas } = ctx
  if (document.getElementById('nex-orbe')) return
  const $ = (s, el = document) => el.querySelector(s)

  // ---------------------------------------------------------- estado
  let historial = []
  try {
    historial = JSON.parse(sessionStorage.getItem('hq-nex') || '[]').slice(-30)
  } catch {}
  let leerVoz = localStorage.getItem('hq-nex-voz') === '1'
  // En conversación, solo contesta si dices "NEX" (o si acaba de hablar contigo: 20 s para seguir sin repetirlo).
  let soloNombre = localStorage.getItem('hq-nex-nombre') !== '0'
  let ventana = 0
  const LLAMADO = /\b(oye\s+)?(nex|nexx|next|neks|necks|nexi|nexy|nexie|nets|nek|necs|nux)\b/i
  let oido = null // conversación en vivo
  let audio = null // lo que NEX está diciendo
  let pensando = false
  let grabadora = null // dictado
  const guardar = () => {
    try {
      sessionStorage.setItem('hq-nex', JSON.stringify(historial.slice(-30)))
    } catch {}
  }

  // ---------------------------------------------------------- la interfaz
  const orbe = Object.assign(document.createElement('button'), { id: 'nex-orbe', className: 'nex-orbe', title: 'NEX (⌘J)' })
  orbe.setAttribute('aria-label', 'Abrir NEX')
  orbe.innerHTML = '<span class="nex-anillo"></span><b>NEX</b>'
  const panel = Object.assign(document.createElement('section'), { id: 'nex-panel', className: 'nex-panel' })
  panel.hidden = true
  panel.setAttribute('aria-label', 'NEX')
  panel.innerHTML = `
    <header class="nex-cab">
      <div class="nex-yo"><span class="nex-punto"></span><div><b>NEX</b><small id="nex-estado">Tu asistente en HQ</small></div></div>
      <div class="nex-botones">
        <button type="button" id="nex-voz" title="Que lea en voz alta lo que te contesta">🔊</button>
        <button type="button" id="nex-conv" title="Conversación: hablas y te contesta con su voz">🎧</button>
        <button type="button" id="nex-memoria" title="Lo que NEX ha aprendido">🧠</button>
        <button type="button" id="nex-limpiar" title="Empezar de nuevo">↺</button>
        <button type="button" id="nex-cerrar" title="Cerrar (Esc)">✕</button>
      </div>
    </header>
    <div class="nex-modo" id="nex-modo" hidden><label><input type="checkbox" id="nex-nombre"> Solo me contesta si digo <b>“NEX”</b></label><small>Así no lo confunden la música ni otras pláticas.</small></div>
    <div class="nex-msgs" id="nex-msgs" aria-live="polite"></div>
    <form class="nex-form" id="nex-form">
      <textarea id="nex-texto" rows="1" placeholder="Escríbele a NEX…"></textarea>
      <button type="button" id="nex-mic" title="Dictar: toca, habla y toca otra vez">🎙</button>
      <button type="submit" id="nex-enviar" title="Mandar">➤</button>
    </form>`
  // El botón va en la barra de arriba (junto a "Marcar entrada"): abajo a la derecha lo tapa el sello de Netlify.
  const barra = document.getElementById('reloj-top')
  if (barra?.parentElement) {
    barra.parentElement.insertBefore(orbe, barra)
    orbe.classList.add('en-barra')
  }
  document.body.append(...(barra ? [panel] : [orbe, panel]))
  const msgs = $('#nex-msgs', panel)
  const caja = $('#nex-texto', panel)
  const estado = (t) => ($('#nex-estado', panel).textContent = t)
  const pintarBotones = () => {
    $('#nex-voz', panel).classList.toggle('on', leerVoz)
    $('#nex-conv', panel).classList.toggle('on', !!oido)
    orbe.classList.toggle('escucha', !!oido)
    $('#nex-modo', panel).hidden = !oido
    $('#nex-nombre', panel).checked = soloNombre
  }

  function burbuja(rol, html, clase = '') {
    const d = document.createElement('div')
    d.className = `nex-msg ${rol} ${clase}`
    d.innerHTML = html
    msgs.append(d)
    msgs.scrollTop = msgs.scrollHeight
    return d
  }
  const formato = (t) => h(t).replace(/\n/g, '<br>')
  function pintarHistorial() {
    msgs.innerHTML = ''
    if (!historial.length)
      burbuja(
        'nex',
        `Hola${yo?.nombre ? `, ${h(yo.nombre.split(' ')[0])}` : ''}. Pídeme lo que quieras mientras trabajas: <i>“llévame a las entradas”</i>, <i>“¿dónde pongo cómo me paga un cliente?”</i>, <i>“¿cuánto me sobra esta quincena?”</i>, <i>“ya llegó el pago de Abuelito”</i>. Toca 🎧 para hablar conmigo.`,
      )
    // Los avisos de la página a NEX ("(Sistema) …") no se le enseñan a Eduardo.
    for (const m of historial) if (!String(m.content).startsWith('(Sistema)')) burbuja(m.role === 'user' ? 'yo' : 'nex', formato(m.content))
  }

  function abrir() {
    panel.hidden = false
    orbe.classList.add('abierto')
    if (!msgs.children.length) pintarHistorial()
    setTimeout(() => caja.focus(), 50)
  }
  function cerrar() {
    panel.hidden = true
    orbe.classList.remove('abierto')
  }
  orbe.onclick = () => (panel.hidden ? abrir() : cerrar())
  $('#nex-cerrar', panel).onclick = cerrar
  $('#nex-limpiar', panel).onclick = () => {
    historial = []
    guardar()
    pintarHistorial()
  }
  $('#nex-memoria', panel).onclick = async () => {
    let xs = []
    try {
      xs = await D.nexMemoria()
    } catch (err) {
      aviso(err.message, 'mal')
      return
    }
    const card = burbuja('nex', `<div class="nex-mem"><b>🧠 Lo que he aprendido de ti</b>${xs.length ? `<ul>${xs.map((x) => `<li><span>${h(x.texto)}</span><button type="button" class="enlace" data-olvidar="${x.id}" title="Olvidar esto">olvidar</button></li>`).join('')}</ul>` : '<small>Todavía nada. Cuando me corrijas, lo anoto aquí para no repetirlo.</small>'}</div>`)
    card.querySelectorAll('[data-olvidar]').forEach(
      (b) =>
        (b.onclick = async () => {
          if (!confirm('¿Que NEX olvide esto?')) return
          await D.borrarMemoria(b.dataset.olvidar).catch((e) => aviso(e.message, 'mal'))
          b.closest('li')?.remove()
        }),
    )
  }
  $('#nex-voz', panel).onclick = () => {
    leerVoz = !leerVoz
    try {
      localStorage.setItem('hq-nex-voz', leerVoz ? '1' : '0')
    } catch {}
    if (!leerVoz) callar()
    pintarBotones()
  }
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
      e.preventDefault()
      panel.hidden ? abrir() : cerrar()
    } else if (e.key === 'Escape' && !panel.hidden && document.getElementById('modal')?.hidden !== false) cerrar()
  })
  caja.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      $('#nex-form', panel).requestSubmit()
    }
  })
  caja.addEventListener('input', () => {
    caja.style.height = 'auto'
    caja.style.height = `${Math.min(140, caja.scrollHeight)}px`
  })
  $('#nex-form', panel).onsubmit = (e) => {
    e.preventDefault()
    const t = caja.value.trim()
    if (!t) return
    caja.value = ''
    caja.style.height = 'auto'
    preguntar(t, { voz: leerVoz })
  }

  // ---------------------------------------------------------- la pantalla que está viendo
  // Las finanzas del mes (las mismas cuentas de la pantalla de Finanzas), para que NEX nunca se pierda.
  let finCache = null
  async function finanzasCache() {
    if (finCache && Date.now() - finCache.t < 20000) return finCache.v
    try {
      finCache = { t: Date.now(), v: finanzas ? await finanzas() : null }
    } catch {
      finCache = { t: Date.now(), v: null }
    }
    return finCache.v
  }
  async function pantalla() {
    const vista = document.getElementById('vista')
    const botones = [...new Set([...(vista?.querySelectorAll('button, a.btn, a.enlace, .segmento button') ?? [])].map((b) => b.textContent.replace(/\s+/g, ' ').trim()).filter((t) => t && t.length <= 40))]
    let pd = []
    try {
      pd = ((await paydays()) ?? []).map((p) => ({ cliente_id: p.cliente.id, cliente: p.cliente.nombre, fecha: p.fecha, monto: p.monto, moneda: p.moneda }))
    } catch {}
    return {
      ruta: location.hash.slice(1) || 'inicio',
      titulo: document.getElementById('titulo')?.textContent || '',
      // STOIC es aparte: NEX solo sabe que está ahí, no lee lo que escribió.
      texto: location.hash.startsWith('#stoic') ? '(Está en STOIC, su cuaderno privado; no lo lees.)' : (vista?.innerText || '').replace(/\n{3,}/g, '\n\n').slice(0, 7000),
      botones,
      paydays: pd,
      finanzas: await finanzasCache(),
      mesFinanzas: sessionStorage.getItem('hq-fin-mes') || '0',
      zona: Intl.DateTimeFormat().resolvedOptions().timeZone,
    }
  }

  // ---------------------------------------------------------- hablar con NEX
  async function preguntar(texto, { voz = false, deVoz = false } = {}) {
    if (pensando) return
    if (panel.hidden) abrir()
    callar()
    historial.push({ role: 'user', content: texto })
    guardar()
    const mia = burbuja('yo', formato(texto))
    let espera = burbuja('nex', '<span class="nex-puntos"><i></i><i></i><i></i></span>', 'pensando')
    pensando = true
    estado('Pensando…')
    try {
      // Si NEX llena o toca algo en la pantalla, la página lo hace y le vuelve a preguntar con la
      // pantalla nueva (hasta 3 vueltas), para que conteste con lo que salió.
      for (let vuelta = 0; vuelta < 4; vuelta++) {
        const r = await D.nex(historial, await pantalla(), { voz: deVoz && vuelta === 0 })
        espera.remove()
        // Lo que oyó no era para NEX (música, otra plática): no contesta ni lo guarda.
        if (vuelta === 0 && deVoz && /^\s*IGNORAR\s*$/i.test(r.texto || '')) {
          mia.remove()
          historial.pop()
          guardar()
          return
        }
        const sigue = r.seguir && vuelta < 3
        const t = String(r.texto || '').trim()
        if (t) {
          historial.push({ role: 'assistant', content: t })
          burbuja('nex', formato(t))
          if (!sigue && (voz || leerVoz)) decir(t)
        } else if (sigue) historial.push({ role: 'assistant', content: '(Sistema) Lo hago en la pantalla.' })
        else {
          historial.push({ role: 'assistant', content: 'Listo.' })
          burbuja('nex', 'Listo.')
        }
        guardar()
        ventana = Date.now() + 25000
        finCache = null // pudo haber cambiado algo
        const hechos = []
        for (const a of r.acciones ?? []) {
          // Varios "llenar" seguidos: se escriben todos y luego se avisa a la pantalla (las fechas Desde y Hasta van juntas).
          if (a.tipo === 'llenar') continue
          await hacer(a, hechos)
        }
        const llenos = (r.acciones ?? []).filter((a) => a.tipo === 'llenar')
        if (llenos.length) await llenarTodos(llenos, hechos)
        if (!sigue) break
        historial.push({ role: 'user', content: `(Sistema) Esto hice en la pantalla: ${hechos.join(' · ') || 'nada'}. Abajo va la pantalla como quedó: termina de contestar lo que Eduardo pidió.` })
        guardar()
        espera = burbuja('nex', '<span class="nex-puntos"><i></i><i></i><i></i></span>', 'pensando')
      }
    } catch (err) {
      espera.remove()
      burbuja('nex', `⚠ ${h(err.message || 'No pude contestar')}`, 'error')
    } finally {
      pensando = false
      estado(oido ? 'Te escucho…' : 'Tu asistente en HQ')
    }
  }

  // ---------------------------------------------------------- lo que NEX hace en la pantalla
  const PANTALLAS = {
    finanzas: { hash: 'finanzas', ss: { 'hq-fin2': 'gastos', 'hq-fin-tipo': 'negocio' } },
    'finanzas/personal': { hash: 'finanzas', ss: { 'hq-fin2': 'gastos', 'hq-fin-tipo': 'personal' } },
    'finanzas/entradas': { hash: 'finanzas', ss: { 'hq-fin2': 'entradas' } },
    metas: { hash: 'metas', ss: { 'hq-metas': 'metas' } },
    'metas/habitos': { hash: 'metas', ss: { 'hq-metas': 'habitos' } },
    'metas/ahorro': { hash: 'metas', ss: { 'hq-metas': 'ahorro' } },
    nomina: { hash: 'nomina', ss: { 'hq-nomina': 'pagos' } },
    'nomina/asistencia': { hash: 'nomina', ss: { 'hq-nomina': 'asistencia' } },
    usuarios: { hash: 'personas' },
  }
  const listo = async () => {
    // Espera a que la pantalla nueva termine de cargar (y el momento Nueva York).
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 120))
      const v = document.getElementById('vista')
      if (!document.body.classList.contains('vista-ny') && v && !v.querySelector('.cargando') && !v.classList.contains('actualizando')) return
    }
  }
  async function irA(ruta) {
    const r = String(ruta || 'inicio').replace(/^#/, '')
    const p = PANTALLAS[r] ?? { hash: r }
    for (const [k, v] of Object.entries(p.ss ?? {})) sessionStorage.setItem(k, v)
    if (r.startsWith('finanzas')) sessionStorage.setItem('hq-fin-mes', '0')
    if (location.hash === `#${p.hash}`) mostrar()
    else location.hash = `#${p.hash}`
    await listo()
  }
  const normal = (t) =>
    String(t ?? '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^\p{L}\p{N} ]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase()
  function senalar(objetivo) {
    const meta = normal(objetivo)
    if (!meta) return false
    const candidatos = [...document.querySelectorAll('#vista button, #vista a, #vista label, #vista h2, #vista h3, #vista th, #vista summary, .nav a, .reloj-top button')].filter((el) => el.offsetParent !== null)
    let mejor = null
    let puntos = 0
    for (const el of candidatos) {
      const t = normal(el.textContent)
      if (!t) continue
      const p = t === meta ? 100 : t.startsWith(meta) ? 80 - (t.length - meta.length) / 10 : t.includes(meta) ? 60 - (t.length - meta.length) / 20 : meta.includes(t) && t.length > 3 ? 40 : meta.split(' ').filter((w) => w.length > 2 && t.includes(w)).length * 10
      if (p > puntos) {
        puntos = p
        mejor = el
      }
    }
    if (!mejor || puntos < 10) return false
    document.querySelectorAll('.nex-foco').forEach((x) => x.classList.remove('nex-foco'))
    mejor.scrollIntoView({ block: 'center', behavior: 'smooth' })
    // Si el panel de NEX tapa lo que señala, el panel se hace a un lado.
    setTimeout(() => {
      const a = mejor.getBoundingClientRect()
      const b = panel.getBoundingClientRect()
      const tapa = !panel.hidden && a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom
      if (tapa) panel.classList.add('izq')
    }, 450)
    mejor.classList.add('nex-foco')
    const r = mejor.getBoundingClientRect()
    const etiqueta = Object.assign(document.createElement('div'), { className: 'nex-aqui', textContent: 'Aquí está ✦' })
    document.body.append(etiqueta)
    const pon = () => {
      const q = mejor.getBoundingClientRect()
      etiqueta.style.left = `${Math.max(8, q.left + q.width / 2 - 55)}px`
      etiqueta.style.top = `${Math.max(8, q.top - 38)}px`
    }
    pon()
    const t = setInterval(pon, 100)
    void r
    setTimeout(() => {
      clearInterval(t)
      etiqueta.remove()
      mejor.classList.remove('nex-foco')
    }, 6000)
    return true
  }

  // ---------------------------------------------------------- llenar campos y tocar pestañas
  /** El campo de la pantalla que más se parece a lo que dijo NEX (por su etiqueta, placeholder o nombre). */
  function campoDe(nombre) {
    const meta = normal(nombre)
    if (!meta) return null
    const campos = [...document.querySelectorAll('#vista input, #vista select, #vista textarea, .modal input, .modal select, .modal textarea')].filter(
      (el) => el.offsetParent !== null && !el.disabled && !['hidden', 'password', 'file', 'checkbox', 'radio', 'submit', 'button'].includes(el.type),
    )
    let mejor = null
    let puntos = 0
    for (const el of campos) {
      const etiquetas = [el.closest('label')?.textContent, el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent, el.placeholder, el.getAttribute('aria-label'), el.name, el.title, el.id].map(normal).filter(Boolean)
      for (const t of etiquetas) {
        const p = t === meta ? 100 : t.startsWith(meta) ? 80 : t.includes(meta) ? 60 : meta.includes(t) && t.length > 2 ? 40 : 0
        if (p > puntos) {
          puntos = p
          mejor = el
        }
      }
    }
    return puntos >= 40 ? mejor : null
  }
  /** Pone el valor como si Eduardo lo hubiera escrito (también en fechas y selectores). */
  function ponerValor(el, valor) {
    let v = String(valor ?? '')
    if (el.tagName === 'SELECT') {
      const op = [...el.options].find((o) => o.value === v) ?? [...el.options].find((o) => normal(o.textContent) === normal(v)) ?? [...el.options].find((o) => normal(o.textContent).includes(normal(v)))
      if (!op) return false
      v = op.value
    }
    if (el.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
    if (el.type === 'month' && !/^\d{4}-\d{2}$/.test(v)) v = v.slice(0, 7)
    const proto = el.tagName === 'SELECT' ? HTMLSelectElement : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement : HTMLInputElement
    Object.getOwnPropertyDescriptor(proto.prototype, 'value')?.set?.call(el, v)
    return el.value === v
  }
  async function llenarTodos(lista, hechos) {
    const puestos = []
    for (const a of lista) {
      const el = campoDe(a.campo)
      if (!el) {
        hechos.push(`no encontré el campo "${a.campo}"`)
        continue
      }
      if (!ponerValor(el, a.valor)) {
        hechos.push(`"${a.campo}" no aceptó "${a.valor}"${el.type === 'date' ? ' (las fechas van AAAA-MM-DD)' : ''}`)
        continue
      }
      el.classList.add('nex-foco')
      setTimeout(() => el.classList.remove('nex-foco'), 2500)
      puestos.push(el)
      hechos.push(`puse "${a.campo}" = ${a.valor}`)
    }
    // Ya con todos los valores escritos, se avisa a la pantalla (así Desde y Hasta se leen juntos).
    for (const el of puestos) {
      if (!el.isConnected) continue
      el.dispatchEvent(new Event('input', { bubbles: true }))
      el.dispatchEvent(new Event('change', { bubbles: true }))
    }
    if (puestos.length) await listo()
  }
  // Botones que NEX nunca toca solo: los que guardan, borran, pagan, mandan o marcan (eso va con "Sí, hazlo").
  const PELIGRO = /guardar|grabar|borrar|eliminar|quitar|pagar|pagad|pago|cobr|enviar|mandar|confirm|ya lo hice|hazlo|marcar|entrada|salida|cancel|aprobar|publicar|llamar|desactivar|activar|reenviar|subir|crear|nuev|agregar|\+|aparte|registrar|corregir|cerrar sesion|salir|descargar|aceptar|si /
  async function tocar(objetivo, hechos) {
    const meta = normal(objetivo)
    const candidatos = [...document.querySelectorAll('#vista button, #vista a, #vista summary, #vista [role="tab"], .nav a')].filter((el) => el.offsetParent !== null && !el.disabled)
    let mejor = null
    let puntos = 0
    for (const el of candidatos) {
      const t = normal(el.textContent || el.getAttribute('aria-label') || el.title)
      if (!t) continue
      const p = t === meta ? 100 : t.startsWith(meta) ? 80 - (t.length - meta.length) / 10 : t.includes(meta) ? 60 - (t.length - meta.length) / 20 : 0
      if (p > puntos) {
        puntos = p
        mejor = el
      }
    }
    if (!mejor || puntos < 40) return hechos.push(`no encontré "${objetivo}"`)
    const texto = normal(mejor.textContent || mejor.getAttribute('aria-label') || mejor.title)
    // Las pestañas y el menú solo cambian de vista: esas sí se tocan aunque digan "Pagos" o "Entradas".
    const pestana = mejor.closest('.segmento, [role="tablist"], .nav') || mejor.matches('[data-nt], [role="tab"]')
    if (!pestana && (PELIGRO.test(`${texto} `) || PELIGRO.test(`${normal(objetivo)} `))) return hechos.push(`no toqué "${objetivo}": ese botón cambia algo, eso solo con proponer`)
    mejor.click()
    hechos.push(`toqué "${objetivo}"`)
    await listo()
  }

  const hoyISO = () => new Date().toLocaleDateString('en-CA')
  const EJECUTAR = {
    pago_llego: (d) => D.guardarCobro({ cliente_id: d.cliente_id, concepto: '', monto: Number(d.monto), moneda: d.moneda || 'USD', fecha: hoyISO() < d.fecha ? d.fecha : hoyISO(), para_fecha: d.fecha, metodo: '', nota: 'Confirmado con NEX' }),
    pago_no_llego: (d) => D.omitirCobro({ cliente_id: d.cliente_id, fecha: d.fecha, motivo: 'No llegó (con NEX)' }),
    gasto_estado: (d) => {
      const n = new Date()
      return D.marcarGasto(d.gasto_id, `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${Number(d.mitad) === 2 ? 2 : 1}`, d.estado)
    },
    apuntar_pendiente: (d) => D.entenderPendientes(String(d.texto || '')),
    registrar_entrada: (d) => D.guardarCobro({ cliente_id: d.cliente_id || null, concepto: d.cliente_id ? '' : String(d.concepto || 'Entrada'), monto: Number(d.monto), moneda: d.moneda || 'USD', fecha: hoyISO(), para_fecha: null, metodo: '', nota: 'Con NEX' }),
    nueva_tarea: (d) => D.guardarTarea({ titulo: String(d.titulo || '').slice(0, 200), detalle: String(d.detalle || ''), vence: /^\d{4}-\d{2}-\d{2}$/.test(d.vence || '') ? d.vence : null, asignado: yo.id, estado: 'pendiente', cliente_id: null }),
    marcar_entrada: () => marcarEntrada(),
    marcar_salida: () => marcarSalida(),
  }
  function proponer(a) {
    if (!EJECUTAR[a.accion]) return
    const card = burbuja('nex', `<div class="nex-propuesta"><b>¿Lo hago?</b><span>${h(a.resumen)}</span><div class="nex-si-no"><button type="button" class="btn chico primario" data-si>Sí, hazlo</button><button type="button" class="btn chico" data-no>No</button></div></div>`, 'propuesta')
    $('[data-si]', card).onclick = async () => {
      card.querySelectorAll('button').forEach((b) => (b.disabled = true))
      try {
        await EJECUTAR[a.accion](a.datos ?? {})
        card.querySelector('.nex-si-no').innerHTML = '<span class="verde">✓ Hecho</span>'
        historial.push({ role: 'assistant', content: `(Hecho: ${a.resumen})` })
        guardar()
        aviso(`✓ ${a.resumen}`)
        mostrar()
        if (leerVoz || oido) decir('Listo.')
      } catch (err) {
        card.querySelector('.nex-si-no').innerHTML = `<span class="rojo">No se pudo: ${h(err.message || '')}</span>`
      }
    }
    $('[data-no]', card).onclick = () => {
      card.querySelector('.nex-si-no').innerHTML = '<small>Ok, no lo hice.</small>'
      historial.push({ role: 'assistant', content: `(No se hizo: ${a.resumen})` })
      guardar()
    }
  }
  async function hacer(a, hechos = []) {
    if (a.tipo === 'ir') {
      await irA(a.ruta)
      hechos.push(`abrí ${a.ruta}`)
    } else if (a.tipo === 'tocar') await tocar(a.objetivo, hechos)
    else if (a.tipo === 'senalar') {
      if (!senalar(a.objetivo)) {
        await new Promise((r) => setTimeout(r, 600))
        senalar(a.objetivo)
      }
    } else if (a.tipo === 'proponer') proponer(a)
    else if (a.tipo === 'aprendi') burbuja('nex', `🧠 <small>Lo aprendí: ${h(a.texto)}</small>`, 'aprendi')
  }

  // ---------------------------------------------------------- su voz
  function callar() {
    if (audio) {
      try {
        audio.pause()
      } catch {}
      audio = null
    }
    window.speechSynthesis?.cancel()
    oido?.guardia(false)
    orbe.classList.remove('habla')
  }
  async function decir(texto) {
    callar()
    const t = String(texto || '').trim()
    if (!t) return
    orbe.classList.add('habla')
    estado('Hablando…')
    oido?.guardia(true)
    const fin = () => {
      ventana = Date.now() + 20000 // después de contestarte, 20 s para seguir sin decir "NEX"
      orbe.classList.remove('habla')
      oido?.guardia(false)
      estado(oido ? 'Te escucho…' : 'Tu asistente en HQ')
    }
    try {
      const blob = await D.nexVoz(t)
      if (!blob) throw new Error('sin voz')
      const a = new Audio(URL.createObjectURL(blob))
      audio = a
      a.onended = () => audio === a && ((audio = null), fin())
      await a.play()
    } catch {
      // Sin la voz de NEX (muestra o sin conexión): la voz del navegador.
      const u = new SpeechSynthesisUtterance(t)
      u.lang = 'es-MX'
      u.onend = fin
      window.speechSynthesis?.speak(u)
    }
  }

  // ---------------------------------------------------------- dictar (🎙)
  const mic = $('#nex-mic', panel)
  mic.onclick = async () => {
    if (grabadora) {
      grabadora.stop()
      return
    }
    let stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
    } catch {
      aviso('Dale permiso al micrófono para dictar', 'mal')
      return
    }
    const partes = []
    grabadora = new MediaRecorder(stream)
    grabadora.ondataavailable = (e) => e.data?.size && partes.push(e.data)
    grabadora.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop())
      const tipo = grabadora.mimeType || 'audio/webm'
      grabadora = null
      mic.classList.remove('grabando')
      estado('Escribiendo lo que dijiste…')
      try {
        const texto = await D.nexOido(new Blob(partes, { type: tipo }))
        if (texto) {
          caja.value = (caja.value ? `${caja.value} ` : '') + texto
          caja.dispatchEvent(new Event('input'))
          caja.focus()
        }
      } catch (err) {
        aviso(err.message || 'No te entendí', 'mal')
      }
      estado('Tu asistente en HQ')
    }
    grabadora.start()
    mic.classList.add('grabando')
    estado('Te escucho… toca 🎙 para terminar')
  }

  // ---------------------------------------------------------- conversación (🎧)
  $('#nex-conv', panel).onclick = async () => {
    if (oido) {
      oido.parar()
      oido = null
      callar()
      estado('Tu asistente en HQ')
      pintarBotones()
      return
    }
    oido = await abrirOido({
      empieza() {
        // Si NEX está hablando y tú empiezas, se calla (lo puedes interrumpir).
        if (audio || window.speechSynthesis?.speaking) callar()
        estado('Te escucho…')
        orbe.classList.add('oyendo')
      },
      async termina(blob, ms) {
        orbe.classList.remove('oyendo')
        if (pensando) return
        if (ms && ms < 450) return // un golpe, una tos, media palabra
        try {
          const texto = await D.nexOido(blob)
          if (!texto || texto.replace(/[^\p{L}]/gu, '').length < 3) return
          const paraMi = !soloNombre || LLAMADO.test(texto) || Date.now() < ventana
          if (!paraMi) {
            estado('Escuché algo, pero no dijiste “NEX”')
            setTimeout(() => oido && !pensando && estado('Te escucho… di “NEX” y lo que necesites'), 2500)
            return
          }
          preguntar(texto, { voz: true, deVoz: true })
        } catch (err) {
          estado(err.message || 'No te entendí')
        }
      },
      nivel(n) {
        orbe.style.setProperty('--nivel', String(n))
      },
      error(m) {
        aviso(m, 'mal')
        oido = null
        pintarBotones()
      },
    })
    if (oido && !oido.vivo()) oido = null
    if (oido?.dormido()) await oido.despertar()
    estado(oido ? (soloNombre ? 'Te escucho… di “NEX” y lo que necesites' : 'Te escucho… habla cuando quieras') : 'Tu asistente en HQ')
    pintarBotones()
    if (oido) abrir()
  }

  $('#nex-nombre', panel).onchange = (e) => {
    soloNombre = e.target.checked
    try {
      localStorage.setItem('hq-nex-nombre', soloNombre ? '1' : '0')
    } catch {}
    estado(soloNombre ? 'Te escucho… di “NEX” y lo que necesites' : 'Te escucho… habla cuando quieras')
  }

  pintarBotones()
}
