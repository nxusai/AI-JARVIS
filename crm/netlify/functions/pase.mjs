// Entrar a Abuelito GO o al Inventario de Mi Semago desde el Centro de trabajo,
// sin escribir usuario ni contraseña. Solo con el acceso prendido (Usuarios →
// Accesos) y con la cuenta de esa persona allá ligada por el administrador
// principal (su usuario de Abuelito GO o su correo del Inventario). Allá entra
// con SUS permisos de allá: nada más.
import { json, quien } from '../lib/sb.mjs'
import { SISTEMAS, con, enlaceConSesion, sesionDe } from '../lib/otros.mjs'

const mal = (mensaje, status = 400) => Object.assign(new Error(mensaje), { status })
const tiene = (p, a) => p.rol === 'admin' || (p.rol !== 'vendedora' && (p.accesos ?? []).includes(a))
// Pantallas de Abuelito GO a las que se puede llegar directo.
const RUTAS_AG = new Set(['/', '/inventario', '/clientes', '/en-vivo', '/pedidos', '/reportes', '/vendedoras'])

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'POST' }, 405)
  const yo = await quien(req)
  if (!yo) return json({ ok: false, error: 'Tu sesión se cerró. Vuelve a entrar.' }, 401)
  const d = await req.json().catch(() => ({}))
  const p = yo.perfil
  try {
    if (d.sistema === 'abuelito-go') {
      const ruta = RUTAS_AG.has(d.ruta) ? d.ruta : '/'
      if (!tiene(p, ruta === '/inventario' ? 'inv_abuelito' : 'abuelito_go') && !tiene(p, 'abuelito_go')) throw mal('No tienes ese acceso. Pídeselo a Eduardo.', 403)
      if (!p.ag_usuario) throw mal('Tu cuenta de Abuelito GO todavía no está ligada. Pídeselo a Eduardo (Usuarios → Accesos).', 409)
      const [ag] = await con('abuelito-go', `/rest/v1/perfiles?usuario=eq.${encodeURIComponent(p.ag_usuario)}&select=id,activo`)
      if (!ag) throw mal(`En Abuelito GO no hay nadie con el usuario "${p.ag_usuario}"`, 404)
      if (ag.activo === false) throw mal('Tu usuario de Abuelito GO está apagado', 403)
      const user = await con('abuelito-go', `/auth/v1/admin/users/${ag.id}`)
      if (!user?.email) throw mal('Esa cuenta de Abuelito GO no tiene correo de entrada', 409)
      const s = await sesionDe('abuelito-go', user.email)
      return json({ ok: true, url: enlaceConSesion(`${SISTEMAS['abuelito-go'].sitio()}${ruta}`, s) })
    }
    if (d.sistema === 'inventario') {
      if (!tiene(p, 'inv_semago')) throw mal('No tienes ese acceso. Pídeselo a Eduardo.', 403)
      if (!p.inv_correo) throw mal('Tu cuenta del Inventario todavía no está ligada. Pídeselo a Eduardo (Usuarios → Accesos).', 409)
      const [inv] = await con('inventario', `/rest/v1/perfiles?correo=eq.${encodeURIComponent(p.inv_correo)}&select=id,activo`)
      if (!inv) throw mal(`En el Inventario no hay nadie con el correo ${p.inv_correo}`, 404)
      if (inv.activo === false) throw mal('Tu acceso al Inventario está apagado', 403)
      const s = await sesionDe('inventario', p.inv_correo)
      return json({ ok: true, url: enlaceConSesion(`${SISTEMAS.inventario.sitio()}/`, s) })
    }
    throw mal('¿A qué sistema?')
  } catch (err) {
    return json({ ok: false, error: err.message }, err.status || 500)
  }
}
