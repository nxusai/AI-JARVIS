// La puerta del encargado de etiquetas: desde el Inventario Mi Semago toca
// "Etiquetas Zebra" y entra aquí sin usuario ni contraseña, SOLO a las
// etiquetas (el rol "etiquetero" no ve nada más; los candados están en la base
// de datos).
//
// El Inventario manda la sesión de la persona; aquí se revisa con el Inventario
// que esté activa y que el administrador le haya dado las etiquetas (Personas →
// Etiquetas Zebra: "ver" = ver e imprimir, "editar" = además crear y cambiar).
// La primera vez se le crea su cuenta; cada vez se le acomoda el permiso a lo
// que diga el Inventario. Si allá se lo quitan o la apagan, ya no entra.
import { sb } from '../lib/sb.mjs'
import { SISTEMAS, con, enlaceConSesion, sesionDe } from '../lib/otros.mjs'
import { correoDeUsuario, normalizarUsuario } from '../../public/acceso.js'

const cors = (req) => {
  const origen = req.headers.get('origin') || ''
  return origen && origen === new URL(SISTEMAS.inventario.sitio()).origin
    ? { 'access-control-allow-origin': origen, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'POST, OPTIONS', vary: 'origin' }
    : {}
}
const responder = (req, o, status = 200) => Response.json(o, { status, headers: { 'cache-control': 'no-store', ...cors(req) } })
const mal = (mensaje, status = 400) => Object.assign(new Error(mensaje), { status })
const ACCESOS = { ver: ['etiquetas'], editar: ['etiquetas', 'etiquetas_editar'] }

async function cuentaDe(inv) {
  const accesos = ACCESOS[inv.etiquetas]
  const nombre = inv.nombre || 'Etiquetas'
  const [ya] = await sb(`/rest/v1/perfiles?inv_id=eq.${inv.id}&select=id,activo,eliminado,rol`, { servicio: true })
  if (ya) {
    if (ya.eliminado || !ya.activo || ya.rol !== 'etiquetero') throw mal('Tu acceso a las etiquetas está apagado. Pídeselo a la oficina.', 403)
    await sb(`/rest/v1/perfiles?id=eq.${ya.id}`, { servicio: true, method: 'PATCH', body: { nombre, accesos } })
    return ya.id
  }
  const usuario = normalizarUsuario(`etq.${nombre}.${inv.id.slice(0, 6)}`)
  const user = await sb('/auth/v1/admin/users', {
    servicio: true,
    method: 'POST',
    body: { email: correoDeUsuario(usuario), password: `${crypto.randomUUID()}${crypto.randomUUID()}`, email_confirm: true, user_metadata: { nombre } },
  })
  await sb(`/rest/v1/perfiles?id=eq.${user.id}`, {
    servicio: true,
    method: 'PATCH',
    body: { nombre, usuario, rol: 'etiquetero', activo: true, inv_id: inv.id, empresas: ['mi-semago'], ve_tareas: false, ve_biblioteca: false, ve_catalogos: false, ve_parrilla: false, ve_leads: false, ultron: false, accesos, clave_temporal: false },
  })
  return user.id
}

export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) })
  if (req.method !== 'POST') return responder(req, { ok: false, error: 'POST' }, 405)
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  if (!token) return responder(req, { ok: false, error: 'Vuelve a entrar al Inventario' }, 401)
  try {
    let user
    try {
      user = await con('inventario', '/auth/v1/user', { token })
    } catch (err) {
      if (err.status === 503) throw err
      throw mal('Tu sesión del Inventario se cerró. Vuelve a entrar.', 401)
    }
    const [inv] = await con('inventario', `/rest/v1/perfiles?id=eq.${user.id}&select=id,nombre,activo,etiquetas`)
    if (!inv || !inv.activo) throw mal('Tu usuario del Inventario está apagado', 403)
    if (!ACCESOS[inv.etiquetas]) throw mal('No tienes las etiquetas. Pídeselas a la oficina.', 403)
    const id = await cuentaDe(inv)
    const u = await sb(`/auth/v1/admin/users/${id}`, { servicio: true })
    const s = await sesionDe('centro', u.email)
    const sitio = (process.env.CRM_URL || process.env.URL || new URL(req.url).origin).replace(/\/$/, '')
    return responder(req, { ok: true, url: enlaceConSesion(`${sitio}/`, s) })
  } catch (err) {
    return responder(req, { ok: false, error: err.message }, err.status || 500)
  }
}
