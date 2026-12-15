// Carga al Centro de trabajo la copia guardada de las etiquetas (30 empresas),
// para poder verlas e imprimirlas aunque el Mac mini de la oficina esté apagado.
// Solo el administrador. Solo agrega las empresas que falten: nunca pisa una
// que ya esté (ni las que alguien cambió aquí, ni las que subió el cerebro).
// Entran como "del cerebro": cuando el Mac mini vuelva, sus etiquetas de verdad
// reemplazan a estas, y las que se hayan cambiado aquí bajan para allá.
import { json, quien, sb } from '../lib/sb.mjs'
import copia from '../lib/etiquetas-copia.mjs'
import nuevas from '../lib/etiquetas-nuevas.mjs'

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'POST' }, 405)
  const yo = await quien(req)
  if (!yo) return json({ ok: false, error: 'Tu sesión se cerró. Vuelve a entrar.' }, 401)
  // La copia completa la trae solo el administrador. Las empresas nuevas que pidió la oficina
  // (datos fijos, de este archivo) entran con cualquiera que vea las etiquetas.
  const admin = yo.perfil.rol === 'admin'
  const accesos = yo.perfil.accesos ?? []
  if (!admin && !(yo.perfil.rol !== 'vendedora' && (accesos.includes('etiquetas') || accesos.includes('etiquetas_editar')))) return json({ ok: false, error: 'No tienes las etiquetas' }, 403)
  try {
    const ya = new Set((await sb('/rest/v1/etiquetas_sets?select=id&limit=1000', { servicio: true })).map((r) => r.id))
    const faltan = [...(admin ? copia : []).map((s) => ({ s, origen: 'cerebro' })), ...nuevas.map((s) => ({ s, origen: 'crm' }))].filter((x) => !ya.has(x.s.id))
    if (faltan.length)
      await sb('/rest/v1/etiquetas_sets', {
        servicio: true,
        method: 'POST',
        prefer: 'return=minimal',
        body: faltan.map(({ s, origen }) => ({ id: s.id, nombre: s.nombre, tipo: s.tipo, datos: s, quien: origen === 'crm' ? 'La oficina' : 'Copia guardada', que: origen === 'crm' ? `creó la empresa ${s.nombre}` : 'cargada mientras el Mac mini está apagado', origen })),
      })
    return json({ ok: true, cargadas: faltan.length, productos: faltan.reduce((a, x) => a + x.s.productos.length, 0), ya: ya.size })
  } catch (err) {
    return json({ ok: false, error: err.message }, err.status || 500)
  }
}
