// "Candidatos": las solicitudes de empleo que llegan del formulario público /vacantes
// (anuncio de Meta → ManyChat → formulario). Las ven el creador del sistema y quien
// tenga el permiso "Ve Candidatos" (el entrevistador): leen la solicitud, abren el
// currículum (résumé), cambian el estatus y escriben notas. Solo el creador borra.

export const VACANTES = { 'mecanico-industrial': 'Mecánico o mecánica industrial' }
export const ESTATUS = {
  nuevo: ['Nuevo', 'Llegó y nadie lo ha revisado'],
  revisado: ['Revisado', 'Ya se leyó su solicitud'],
  contactado: ['Contactado', 'Ya se habló con la persona'],
  entrevista: ['Entrevista', 'Tiene entrevista'],
  contratado: ['Contratado', ''],
  descartado: ['Descartado', 'No sigue en el proceso'],
}
const EXPERIENCIA = { 'menos-1': 'Menos de 1 año', '1-2': '1 a 2 años', '3-5': '3 a 5 años', '6-10': '6 a 10 años', 'mas-10': 'Más de 10 años' }
const AREAS = { mecanica: 'Mecánica', electrica: 'Eléctrica', neumatica: 'Neumática', hidraulica: 'Hidráulica', soldadura: 'Soldadura', refrigeracion: 'Refrigeración', plc: 'PLC / controles', alimentos: 'Equipo de alimentos o lácteos' }
const CONTACTO = { llamada: 'Llamada', whatsapp: 'WhatsApp', correo: 'Correo' }
const IDIOMA = { es: 'Español', en: 'Inglés', ambos: 'Español o inglés' }
const fecha = (iso) => new Date(iso).toLocaleString('es-MX', { timeZone: 'America/New_York', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
const tel = (t) => (/^\d{10}$/.test(t || '') ? `(${t.slice(0, 3)}) ${t.slice(3, 6)}-${t.slice(6)}` : t || '')

/** La lista. estado = { estatus: '' | clave, busca: '' } */
export function vistaCandidatos({ lista, estado, h, error = '', enlace }) {
  if (error) return `<div class="vacio-msg"><b>No se pudo abrir Candidatos</b>${h(error)}</div>`
  if (!lista) return '<div class="vacio-msg">Cargando candidatos…</div>'
  const cuenta = (e) => lista.filter((c) => c.estatus === e).length
  const q = (estado.busca || '').toLowerCase()
  const visibles = lista.filter((c) => (!estado.estatus || c.estatus === estado.estatus) && (!q || `${c.nombre} ${c.ciudad} ${c.telefono} ${c.correo}`.toLowerCase().includes(q)))
  const fila = (c) => `<button class="cand" data-candidato="${c.id}">
      <span class="cand-ini">${h((c.nombre || '?').trim().slice(0, 1).toUpperCase())}</span>
      <span class="cand-tx"><b>${h(c.nombre)}</b><span>${h([EXPERIENCIA[c.experiencia], c.ciudad].filter(Boolean).join(' · '))}</span><small>${h(VACANTES[c.vacante] || c.vacante)} · ${h(fecha(c.creado))}${c.idioma === 'en' ? ' · solicitud en inglés' : ''}</small></span>
      <span class="chip cand-${c.estatus}">${ESTATUS[c.estatus]?.[0] || h(c.estatus)}</span>
    </button>`
  return `<div class="cands">
    <p class="ayuda" style="margin-top:0">Las personas que llenaron la solicitud de empleo de Mi Semago. Abre cada una para ver sus datos y su currículum (résumé), y marca en qué va.</p>
    <div class="cand-enlace"><span>Formulario público:</span> <a href="${h(enlace)}" target="_blank" rel="noopener">${h(enlace)}</a></div>
    <div class="cand-filtros">
      <button class="${!estado.estatus ? 'on' : ''}" data-cand-estatus="todos">Todos <b>${lista.length}</b></button>
      ${Object.keys(ESTATUS).map((e) => `<button class="${estado.estatus === e ? 'on' : ''}" data-cand-estatus="${e}">${ESTATUS[e][0]} <b>${cuenta(e)}</b></button>`).join('')}
    </div>
    <input class="cand-busca" id="cand-busca" type="search" placeholder="Buscar por nombre, ciudad o teléfono" value="${h(estado.busca || '')}">
    <div class="cand-lista">${visibles.length ? visibles.map(fila).join('') : `<div class="vacio-msg">${lista.length ? 'Nadie con ese filtro.' : '<b>Todavía no hay candidatos</b>Cuando alguien llene la solicitud, aparece aquí.'}</div>`}</div>
  </div>`
}

/** La ficha de una persona (va dentro de la ventana). */
export function fichaCandidato(c, { h, dueno }) {
  const dato = (t, v) => (v ? `<div class="dato"><span>${t}</span><b>${v}</b></div>` : '')
  const digitos = String(c.telefono || '').replace(/\D/g, '')
  return `
    <div class="barra" style="margin-top:0"><span class="chip cand-${c.estatus}">${ESTATUS[c.estatus]?.[0] || h(c.estatus)}</span><span class="chip">${h(VACANTES[c.vacante] || c.vacante)}</span></div>
    <div class="cand-cv">${c.cv_ruta ? `<button class="btn principal" data-cand-cv="${c.id}">📄 Ver currículum (résumé)</button><button class="btn" data-cand-cv="${c.id}" data-bajar="1">⬇️ Descargar</button><small>${h(c.cv_nombre || '')}</small>` : '<span class="ayuda">No subió currículum.</span>'}</div>
    <h3 class="sub">Contacto</h3>
    <div class="datos">
      <div class="dato"><span>Teléfono</span><b><a href="tel:+1${h(digitos)}">${h(tel(c.telefono))}</a></b></div>
      ${c.correo ? `<div class="dato"><span>Correo</span><b><a href="mailto:${h(c.correo)}">${h(c.correo)}</a></b></div>` : ''}
      ${dato('Vive en', h(c.ciudad))}
      ${dato('Prefiere', h(`${CONTACTO[c.contacto_pref] || ''} · ${IDIOMA[c.contacto_idioma] || ''}`))}
    </div>
    <div class="barra"><a class="btn chico" href="tel:+1${h(digitos)}">📞 Llamar</a><a class="btn chico" href="https://wa.me/1${h(digitos)}" target="_blank" rel="noopener">💬 WhatsApp</a>${c.correo ? `<a class="btn chico" href="mailto:${h(c.correo)}">✉️ Correo</a>` : ''}</div>
    <h3 class="sub">Su solicitud</h3>
    <div class="datos">
      ${dato('Experiencia', h(EXPERIENCIA[c.experiencia] || c.experiencia))}
      ${dato('Sabe de', h((c.areas || []).map((a) => AREAS[a] || a).join(', ')))}
      ${dato('Lunes a sábado', c.lunes_a_sabado ? 'Sí puede' : 'No puede')}
      ${dato('Puede empezar', h(c.inicio))}
      ${dato('Llegó', h(fecha(c.creado)))}
      ${dato('De qué anuncio', h(c.fuente))}
    </div>
    ${c.detalle ? `<p class="cand-detalle">${h(c.detalle)}</p>` : ''}
    <h3 class="sub">En qué va</h3>
    <select id="cand-estatus" class="cand-select">${Object.keys(ESTATUS).map((e) => `<option value="${e}" ${c.estatus === e ? 'selected' : ''}>${ESTATUS[e][0]}${ESTATUS[e][1] ? ` — ${ESTATUS[e][1]}` : ''}</option>`).join('')}</select>
    <h3 class="sub">Notas del entrevistador</h3>
    <textarea id="cand-notas" class="cand-notas" maxlength="4000" placeholder="Lo que quieras anotar de esta persona. Solo lo ve quien ve Candidatos.">${h(c.notas || '')}</textarea>
    <div class="barra"><button class="btn principal" id="cand-guardar">Guardar notas</button>${dueno ? `<button class="btn peligro chico" id="cand-borrar" style="margin-left:auto">Borrar candidato</button>` : ''}</div>`
}
