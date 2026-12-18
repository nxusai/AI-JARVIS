// Usuarios → "Inventario Mi Semago": quién entra al Inventario, con qué código,
// con qué rol y si tiene las Etiquetas Zebra. Solo el administrador. Todo se
// hace desde aquí (función inventario-personas); no hay que entrar al Inventario.
let c = null
const P = { lista: null, error: '', cargando: false }
const ROL = { admin: 'Administrador', dueno: 'Dueño', compras: 'Compras', almacen: 'Almacén' }
const ETQ = { no: 'No entra', ver: 'Ver e imprimir', editar: 'Crear, cambiar e imprimir' }

const h = (s) => c.h(s)
const opciones = (o, elegido) => Object.entries(o).map(([k, n]) => `<option value="${k}" ${k === elegido ? 'selected' : ''}>${h(n)}</option>`).join('')

export function montar(herramientas) {
  c = herramientas
  document.addEventListener('click', alClic)
  document.addEventListener('submit', alGuardar)
}

async function cargar() {
  if (P.cargando) return
  P.cargando = true
  try {
    P.lista = (await c.D().inventarioPersonas({ accion: 'lista' })).personas ?? []
    P.error = ''
  } catch (err) {
    P.lista ??= []
    P.error = err.message || 'No se pudo leer el Inventario'
  }
  P.cargando = false
  const caja = document.getElementById('invp')
  if (caja) caja.outerHTML = seccion()
}

/** La sección dentro de Usuarios. */
export function seccion() {
  if (!P.lista) {
    cargar()
    return '<div class="seccion" id="invp" style="margin-top:16px"><h3>📦 Inventario Mi Semago</h3><p class="ayuda">Leyendo quién entra al Inventario…</p></div>'
  }
  const filas = [...P.lista].sort((a, b) => (a.rol === 'admin') - (b.rol === 'admin') || a.nombre.localeCompare(b.nombre, 'es'))
  return `<div class="seccion" id="invp" style="margin-top:16px">
    <h3>📦 Inventario Mi Semago</h3>
    <p class="ayuda" style="margin-top:0">Quién entra al Inventario. Cada quien entra solo con su <b>código de 6 números</b>. Quien tenga <b>Etiquetas Zebra</b> ve ahí el botón para abrir las etiquetas e imprimir.</p>
    ${P.error ? `<p class="error">${h(P.error)}</p>` : ''}
    <div class="barra"><button class="btn principal" data-invp="nueva">+ Nueva persona del Inventario</button> <button class="btn chico" data-invp="recargar">↻ Actualizar</button></div>
    ${
      filas.length
        ? `<div class="tabla-envoltura"><table class="tabla"><thead><tr><th>Nombre</th><th>Entra con</th><th>Rol</th><th>Etiquetas Zebra</th><th></th></tr></thead><tbody>${filas
            .map(
              (p) => `<tr class="${p.activo ? '' : 'apagado'}"><td><b>${h(p.nombre || '(sin nombre)')}</b>${p.cargo ? `<br><span class="ayuda">${h(p.cargo)}</span>` : ''}${p.activo ? '' : '<br><span class="chip urgente">Apagado</span>'}</td>
              <td>${p.rol === 'admin' ? 'Correo y contraseña' : p.con_codigo ? 'Código' : '<span class="chip urgente">Sin código</span>'}</td>
              <td>${h(ROL[p.rol] ?? p.rol)}</td><td>${p.rol === 'admin' ? '—' : h(ETQ[p.etiquetas] ?? ETQ.no)}</td>
              <td class="u-botones">${p.rol === 'admin' ? '<span class="ayuda">Solo él lo cambia</span>' : `<button class="btn chico" data-invp-editar="${h(p.id)}">Editar</button> <button class="btn chico" data-invp-codigo="${h(p.id)}">🔢 ${p.con_codigo ? 'Cambiar código' : 'Ponerle código'}</button>`}</td></tr>`,
            )
            .join('')}</tbody></table></div>`
        : P.error
          ? ''
          : '<p class="ayuda">Todavía no hay nadie.</p>'
    }
  </div>`
}

const campoCodigo = (valor = '') =>
  `<div class="campo"><label for="invp-codigo">Código para entrar (6 números)</label><div style="display:flex;gap:6px"><input id="invp-codigo" inputmode="numeric" pattern="\\d{6}" maxlength="6" autocomplete="off" value="${h(valor)}" required placeholder="6 números"><button type="button" class="btn" data-invp="sugerir">Sugerir uno</button></div><span class="ayuda">Apúntalo y dáselo a la persona: después ya no se puede ver, solo cambiar.</span></div>`

function formPersona(p = null) {
  c.abrirVentana(
    p ? `Inventario: ${h(p.nombre)}` : 'Nueva persona del Inventario',
    `<form id="invp-form" data-id="${h(p?.id ?? '')}">
      <div class="campo"><label for="invp-nombre">Nombre</label><input id="invp-nombre" value="${h(p?.nombre ?? '')}" maxlength="80" required></div>
      <div class="campo"><label for="invp-cargo">Cargo</label><input id="invp-cargo" value="${h(p?.cargo ?? '')}" maxlength="80" placeholder="Por ejemplo: Encargado de etiquetas"></div>
      <div class="campo"><label for="invp-rol">Qué hace en el Inventario</label><select id="invp-rol">${opciones({ almacen: 'Almacén: recibe, pide y registra', compras: 'Compras: además marca órdenes y edita el catálogo', dueno: 'Dueño: todo, menos borrar' }, p?.rol ?? 'almacen')}</select></div>
      <div class="campo"><label for="invp-etq">Etiquetas Zebra</label><select id="invp-etq">${opciones(ETQ, p?.etiquetas ?? 'no')}</select></div>
      ${p ? `<label class="casilla"><input type="checkbox" id="invp-activo" ${p.activo ? 'checked' : ''}> Puede entrar</label>` : campoCodigo()}
      <div class="v-botones"><button class="btn principal" data-ocupado="Guardando…">${p ? 'Guardar' : 'Dar de alta'}</button></div>
    </form>`,
    { chica: true },
  )
}

function formCodigo(p) {
  c.abrirVentana(
    `Código de ${h(p.nombre)}`,
    `<form id="invp-form-codigo" data-id="${h(p.id)}">
      ${campoCodigo()}
      <div class="v-botones"><button class="btn principal" data-ocupado="Guardando…">${p.con_codigo ? 'Cambiar código' : 'Ponerle código'}</button>${p.con_codigo ? ' <button type="button" class="btn peligro" data-invp="quitar-codigo">Quitarle el código</button>' : ''}</div>
      ${p.con_codigo ? '<p class="ayuda">Al cambiarlo, el código de antes deja de servir.</p>' : ''}
    </form>`,
    { chica: true },
  )
}

async function alClic(e) {
  const b = e.target.closest('[data-invp], [data-invp-editar], [data-invp-codigo]')
  if (!b) return
  const d = b.dataset
  const persona = (id) => P.lista?.find((x) => x.id === id)
  try {
    if (d.invpEditar) return formPersona(persona(d.invpEditar))
    if (d.invpCodigo) return formCodigo(persona(d.invpCodigo))
    if (d.invp === 'nueva') return formPersona()
    if (d.invp === 'recargar') return c.ocupado(b, cargar)
    if (d.invp === 'sugerir')
      return c.ocupado(b, async () => {
        document.getElementById('invp-codigo').value = (await c.D().inventarioPersonas({ accion: 'sugerir' })).codigo
      })
    if (d.invp === 'quitar-codigo') {
      const id = b.closest('form').dataset.id
      if (!(await c.preguntar('Quitarle el código', 'Sin código ya no podrá entrar al Inventario hasta que le pongas otro. ¿Seguro?', { boton: 'Quitar', peligro: true }))) return
      await c.D().inventarioPersonas({ accion: 'quitar-codigo', id })
      c.cerrarVentana()
      c.avisar('Código quitado')
      return cargar()
    }
  } catch (err) {
    c.falla(err)
  }
}

async function alGuardar(e) {
  const f = e.target.closest('#invp-form, #invp-form-codigo')
  if (!f) return
  e.preventDefault()
  const v = (id) => document.getElementById(id)?.value ?? ''
  await c.ocupado(f.querySelector('button.principal'), async () => {
    try {
      const id = f.dataset.id
      const codigo = v('invp-codigo').replace(/\D/g, '')
      if (f.id === 'invp-form-codigo') {
        await c.D().inventarioPersonas({ accion: 'codigo', id, codigo })
        c.cerrarVentana()
        c.avisar(`Listo. Su código es ${codigo}: dáselo`)
      } else if (id) {
        await c.D().inventarioPersonas({ accion: 'guardar', id, nombre: v('invp-nombre'), cargo: v('invp-cargo'), rol: v('invp-rol'), etiquetas: v('invp-etq'), activo: document.getElementById('invp-activo').checked })
        c.cerrarVentana()
        c.avisar('Guardado')
      } else {
        await c.D().inventarioPersonas({ accion: 'crear', nombre: v('invp-nombre'), cargo: v('invp-cargo'), rol: v('invp-rol'), etiquetas: v('invp-etq'), codigo })
        c.cerrarVentana()
        c.avisar(`Listo: ${v('invp-nombre')} ya entra al Inventario con el código ${codigo}`)
      }
      await cargar()
    } catch (err) {
      c.falla(err)
    }
  })
}
