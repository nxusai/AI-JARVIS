// La puerta de las vendedoras: desde su portal de Abuelito GO tocan "Contenido
// para vender" y entran aquí sin usuario ni contraseña, SOLO a esa sección (el
// rol "vendedora" no ve nada más; los candados están en la base de datos).
//
// Abuelito GO manda la sesión de la vendedora; aquí se revisa con Abuelito GO
// que sea una vendedora activa. La primera vez se le crea su cuenta (rol
// vendedora, empresas de El Abuelito INC). Si el administrador se la apagó en
// Usuarios, ya no entra.
import { json, sb } from '../lib/sb.mjs'
import { con, enlaceConSesion, sesionDe } from '../lib/otros.mjs'
import { correoDeUsuario, normalizarUsuario } from '../../public/acceso.js'

const sitioAG = () => (process.env.AG_SITIO || 'https://abuelito-go.netlify.app').replace(/\/$/, '')
const cors = (req) => {
  const origen = req.headers.get('origin') || ''
  return origen && origen === new URL(sitioAG()).origin
    ? { 'access-control-allow-origin': origen, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'POST, OPTIONS', vary: 'origin' }
    : {}
}
const responder = (req, o, status = 200) => Response.json(o, { status, headers: { 'cache-control': 'no-store', ...cors(req) } })
const mal = (mensaje, status = 400) => Object.assign(new Error(mensaje), { status })

async function cuentaDeVendedora(ag) {
  const [ya] = await sb(`/rest/v1/perfiles?ag_id=eq.${ag.id}&select=id,activo,eliminado,nombre`, { servicio: true })
  if (ya) {
    if (ya.eliminado || !ya.activo) throw mal('Tu acceso al contenido está apagado. Pídeselo a la oficina.', 403)
    if (ag.nombre && ag.nombre !== ya.nombre) await sb(`/rest/v1/perfiles?id=eq.${ya.id}`, { servicio: true, method: 'PATCH', body: { nombre: ag.nombre } }).catch(() => {})
    return ya.id
  }
  const usuario = normalizarUsuario(`vend.${ag.usuario || ag.nombre || ag.id.slice(0, 8)}`)
  const correo = correoDeUsuario(usuario)
  let id
  try {
    const user = await sb('/auth/v1/admin/users', {
      servicio: true,
      method: 'POST',
      body: { email: correo, password: `${crypto.randomUUID()}${crypto.randomUUID()}`, email_confirm: true, user_metadata: { nombre: ag.nombre || usuario } },
    })
    id = user.id
  } catch (err) {
    if (!/already|registered|exists/i.test(err.message)) throw err
    const [otro] = await sb(`/rest/v1/perfiles?usuario=eq.${encodeURIComponent(usuario)}&select=id,rol,ag_id`, { servicio: true })
    if (!otro || otro.rol !== 'vendedora' || (otro.ag_id && otro.ag_id !== ag.id)) throw mal('Ya hay otra cuenta con ese nombre. Avísale a la oficina.', 409)
    id = otro.id
  }
  const empresas = (await sb('/rest/v1/empresas?grupo=eq.Abuelito%20INC&select=id', { servicio: true })).map((e) => e.id)
  await sb(`/rest/v1/perfiles?id=eq.${id}`, {
    servicio: true,
    method: 'PATCH',
    body: {
      nombre: ag.nombre || usuario,
      usuario,
      rol: 'vendedora',
      activo: true,
      ag_id: ag.id,
      empresas: empresas.length ? empresas : null,
      ve_tareas: false,
      ve_biblioteca: false,
      ve_catalogos: false,
      ve_parrilla: false,
      ve_leads: false,
      ultron: false,
      accesos: [],
      clave_temporal: false,
    },
  })
  return id
}

export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) })
  if (req.method !== 'POST') return responder(req, { ok: false, error: 'POST' }, 405)
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  if (!token) return responder(req, { ok: false, error: 'Vuelve a entrar a Abuelito GO' }, 401)
  try {
    let user
    try {
      user = await con('abuelito-go', '/auth/v1/user', { token })
    } catch (err) {
      if (err.status === 503) throw err
      throw mal('Tu sesión de Abuelito GO se cerró. Vuelve a entrar.', 401)
    }
    const [ag] = await con('abuelito-go', `/rest/v1/perfiles?id=eq.${user.id}&select=id,nombre,usuario,rol,activo`)
    if (!ag || ag.activo === false) throw mal('Tu usuario de Abuelito GO está apagado', 403)
    if (ag.rol !== 'vendedor') throw mal('Esta puerta es solo para las vendedoras', 403)
    const id = await cuentaDeVendedora(ag)
    const u = await sb(`/auth/v1/admin/users/${id}`, { servicio: true })
    const s = await sesionDe('centro', u.email)
    const sitio = (process.env.CRM_URL || process.env.URL || new URL(req.url).origin).replace(/\/$/, '')
    return responder(req, { ok: true, url: enlaceConSesion(`${sitio}/`, s) })
  } catch (err) {
    return responder(req, { ok: false, error: err.message }, err.status || 500)
  }
}
