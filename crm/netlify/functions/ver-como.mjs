// "Ver como": SOLO el administrador principal (Eduardo). Abre el Centro de
// trabajo como lo ve otra persona, en una pestaña aparte y solo para ver (la
// página no deja guardar nada en ese modo). No cambia la contraseña de nadie
// ni cierra su sesión. Queda anotado en la bitácora.
import { json, quien, sb } from '../lib/sb.mjs'
import { con, sesionDe } from '../lib/otros.mjs'

const ID = /^[0-9a-f-]{36}$/i

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'POST' }, 405)
  const yo = await quien(req)
  if (!yo) return json({ ok: false, error: 'Tu sesión se cerró. Vuelve a entrar.' }, 401)
  if (!yo.perfil.dueno) return json({ ok: false, error: 'Solo el administrador principal' }, 403)
  const d = await req.json().catch(() => ({}))
  if (!ID.test(String(d.id || ''))) return json({ ok: false, error: 'Falta la persona' }, 400)
  if (d.id === yo.perfil.id) return json({ ok: false, error: 'Ese eres tú' }, 400)
  try {
    const [p] = await sb(`/rest/v1/perfiles?id=eq.${d.id}&select=id,nombre,activo,eliminado`, { servicio: true })
    if (!p || p.eliminado) return json({ ok: false, error: 'Ese usuario ya no existe' }, 404)
    if (!p.activo) return json({ ok: false, error: `${p.nombre || 'Esa persona'} tiene el acceso apagado: préndelo para ver como ella` }, 409)
    const user = await con('centro', `/auth/v1/admin/users/${p.id}`)
    if (!user?.email) return json({ ok: false, error: 'Esa cuenta no tiene correo de entrada' }, 409)
    const s = await sesionDe('centro', user.email)
    await sb('/rest/v1/bitacora', { servicio: true, method: 'POST', prefer: 'return=minimal', body: { quien: yo.perfil.id, accion: 'vio como', tabla: 'perfiles', fila: p.id, detalle: { nombre: p.nombre } } }).catch(() => {})
    return json({ ok: true, nombre: p.nombre, access_token: s.access_token, refresh_token: s.refresh_token })
  } catch (err) {
    return json({ ok: false, error: err.message }, err.status || 500)
  }
}
