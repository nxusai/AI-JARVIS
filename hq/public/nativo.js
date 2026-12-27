// Cuando HQ está dentro de la app de iPhone (hq-ios/): notificaciones, Face ID y
// atajos del ícono. Fuera de la app no hace nada.
// La app avisa con el evento "hq-nativo" y se le habla con webkit.messageHandlers.hq.

let quitar = null // el oyente de la sesión anterior

export const enApp = () => !!(window.HQNativo && window.webkit?.messageHandlers?.hq)

export function iniciarNativo({ D, h, esAdmin, marcarEntrada, aviso, muestra }) {
  if (!enApp()) return null
  quitar?.()
  const post = (o) => window.webkit.messageHandlers.hq.postMessage(o)
  let token = null
  let estado = {}
  let pregunte = false

  const pintar = () => {
    const el = document.getElementById('nativo-cuenta')
    if (el) {
      el.innerHTML = html()
      montar(el)
    }
  }

  const oir = async (e) => {
    const d = e.detail || {}
    if (d.tipo === 'token') {
      token = d.token
      if (!muestra) D.registrarDispositivo?.(token).catch((err) => console.log('registrar iPhone:', err.message))
    } else if (d.tipo === 'estado') {
      estado = d
      // La primera vez que entra: que el iPhone pregunte si quiere notificaciones.
      if (d.avisos === 'preguntar' && !pregunte) {
        pregunte = true
        post({ tipo: 'avisos' })
      }
      pintar()
    } else if (d.tipo === 'ir' && d.ruta) {
      location.hash = d.ruta
    } else if (d.tipo === 'atajo') {
      if (d.atajo === 'entrada') {
        location.hash = '#reloj'
        marcarEntrada()
      } else if (d.atajo === 'pendientes') location.hash = esAdmin() ? '#pendientes' : '#tareas'
      else if (d.atajo === 'nex') setTimeout(() => document.getElementById('nex-orbe')?.click(), 400)
    } else if (d.tipo === 'errorAvisos') {
      console.log('avisos:', d.error)
    }
  }
  addEventListener('hq-nativo', oir)
  quitar = () => removeEventListener('hq-nativo', oir)

  post({
    tipo: 'atajos',
    lista: [
      { tipo: 'entrada', titulo: 'Marcar entrada', icono: 'clock.badge.checkmark' },
      { tipo: 'pendientes', titulo: esAdmin() ? 'Mis pendientes' : 'Mis tareas', icono: 'checklist' },
      ...(esAdmin() ? [{ tipo: 'nex', titulo: 'Hablar con NEX', icono: 'waveform' }] : []),
    ],
  })
  post({ tipo: 'listo' })

  function html() {
    const avisos = estado.avisos
    const fila = (titulo, detalle, boton) => `<div class="nat-fila"><div><b>${titulo}</b><small>${detalle}</small></div>${boton}</div>`
    return `<h3>📱 En este iPhone</h3>
      ${fila(
        '🔔 Notificaciones',
        avisos === 'si' ? 'Activadas: tareas nuevas, prospectos, citas y recordatorios.' : avisos === 'no' ? 'Apagadas en los Ajustes del iPhone.' : 'Todavía no las permites.',
        avisos === 'si' ? '<button type="button" class="btn chico" id="nat-probar">Probar</button>' : avisos === 'no' ? '<button type="button" class="btn chico" id="nat-ajustes">Abrir Ajustes</button>' : '<button type="button" class="btn chico primario" id="nat-activar">Activar</button>',
      )}
      ${
        estado.puedeFaceID
          ? fila(`🔒 ${h(estado.biometria || 'Face ID')}`, 'Pedirlo al abrir la app (y al volver después de 1 minuto).', `<label class="nat-switch"><input type="checkbox" id="nat-faceid" ${estado.faceid ? 'checked' : ''}><span></span></label>`)
          : ''
      }`
  }

  function montar(el) {
    el.querySelector('#nat-activar')?.addEventListener('click', () => post({ tipo: 'avisos' }))
    el.querySelector('#nat-ajustes')?.addEventListener('click', () => post({ tipo: 'ajustes' }))
    el.querySelector('#nat-faceid')?.addEventListener('change', (e) => {
      post({ tipo: 'faceid', activo: e.target.checked })
      aviso(e.target.checked ? `Listo: te va a pedir ${estado.biometria || 'Face ID'} al abrir` : 'Listo: ya no te lo pide')
    })
    el.querySelector('#nat-probar')?.addEventListener('click', async (e) => {
      const b = e.target
      b.disabled = true
      try {
        if (muestra) post({ tipo: 'avisoLocal', titulo: 'NXUS HQ', texto: 'Así te llegan los avisos ✅' })
        else await D.probarAviso()
        aviso('Te llega en unos segundos')
      } catch (err) {
        aviso(err.message, 'mal')
      } finally {
        setTimeout(() => (b.disabled = false), 3000)
      }
    })
  }

  return {
    /** El bloque para "Mi cuenta". */
    cuenta: () => `<div class="nat-cuenta" id="nativo-cuenta">${html()}</div>`,
    montarCuenta: () => {
      const el = document.getElementById('nativo-cuenta')
      if (el) montar(el)
    },
    async salir() {
      if (token && !muestra) await D.quitarDispositivo?.(token).catch(() => {})
      post({ tipo: 'salir' })
      quitar?.()
    },
  }
}
