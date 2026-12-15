// Entrar solo con un código de 6 números (sin correo ni contraseña).
//
// · "entrar" (sin sesión): busca de quién es el código y le abre su sesión.
//   Frena a quien prueba códigos al azar: 5 fallas en 10 minutos desde el mismo
//   lugar, o 40 fallas en 15 minutos entre todos, y hay que esperar.
// · "poner" / "quitar" / "sugerir" (solo el administrador): el código de cada
//   persona. No se guarda el código, solo su huella; por eso no se puede "ver"
//   el código de alguien después: se le pone uno nuevo.
// El administrador no entra con código: su cuenta lo puede todo.
import { createHmac, randomInt } from 'node:crypto'
import { json, quien, sb } from '../lib/sb.mjs'

const LARGO = 6
const FALLAS_LUGAR = 5
const FALLAS_TODOS = 40
const huella = (codigo) => createHmac('sha256', process.env.SUPABASE_SERVICE_KEY).update(`inventario-codigo:${codigo}`).digest('hex')
const hace = (min) => new Date(Date.now() - min * 60e3).toISOString()
const mal = (mensaje, status = 400) => Object.assign(new Error(mensaje), { status })

/** Códigos que cualquiera adivina: todos iguales, escaleras y los de siempre. */
export function flojo(c) {
  if (/^(\d)\1+$/.test(c)) return true
  const d = [...c].map(Number)
  if (d.every((x, i) => i === 0 || x === (d[i - 1] + 1) % 10) || d.every((x, i) => i === 0 || x === (d[i - 1] + 9) % 10)) return true
  return /^(\d\d)\1\1$/.test(c) || /^(\d\d\d)\1$/.test(c) || ['112233', '123123', '121212', '100000', '000001'].includes(c)
}

async function entrar(d, ip) {
  const fallas = (q) => sb(`/rest/v1/codigo_intentos?bien=is.false&cuando=gte.${encodeURIComponent(q.desde)}${q.ip ? `&ip=eq.${encodeURIComponent(q.ip)}` : ''}&select=id&limit=${q.tope}`, { servicio: true })
  const [mias, todas] = await Promise.all([fallas({ desde: hace(10), ip, tope: FALLAS_LUGAR }), fallas({ desde: hace(15), tope: FALLAS_TODOS })])
  if (mias.length >= FALLAS_LUGAR || todas.length >= FALLAS_TODOS) throw mal('Demasiados intentos. Espera 10 minutos y vuelve a probar.', 429)
  const codigo = String(d.codigo ?? '').replace(/\D/g, '')
  const anotar = (bien) => sb('/rest/v1/codigo_intentos', { servicio: true, method: 'POST', body: { ip, bien }, prefer: 'return=minimal' }).catch(() => {})
  let perfil = null
  if (codigo.length === LARGO) {
    const [c] = await sb(`/rest/v1/codigos?huella=eq.${huella(codigo)}&select=perfil_id`, { servicio: true })
    if (c) [perfil] = await sb(`/rest/v1/perfiles?id=eq.${c.perfil_id}&select=id,activo,rol`, { servicio: true })
  }
  if (!perfil || !perfil.activo || perfil.rol === 'admin') {
    await anotar(false)
    throw mal('Ese código no es. Revísalo y vuelve a probar.', 401)
  }
  await anotar(true)
  // Limpieza: lo de hace más de un día ya no sirve.
  sb(`/rest/v1/codigo_intentos?cuando=lt.${encodeURIComponent(hace(24 * 60))}`, { servicio: true, method: 'DELETE', prefer: 'return=minimal' }).catch(() => {})
  const user = await sb(`/auth/v1/admin/users/${perfil.id}`, { servicio: true })
  const link = await sb('/auth/v1/admin/generate_link', { servicio: true, method: 'POST', body: { type: 'magiclink', email: user.email } })
  const token_hash = link?.hashed_token ?? link?.properties?.hashed_token
  if (!token_hash) throw mal('No se pudo abrir la sesión', 502)
  const s = await sb('/auth/v1/verify', { servicio: true, method: 'POST', body: { type: 'magiclink', token_hash } })
  if (!s?.access_token || !s?.refresh_token) throw mal('No se pudo abrir la sesión', 502)
  return { ok: true, access_token: s.access_token, refresh_token: s.refresh_token }
}

async function libre() {
  for (let i = 0; i < 30; i++) {
    const c = String(randomInt(0, 10 ** LARGO)).padStart(LARGO, '0')
    if (flojo(c)) continue
    const ya = await sb(`/rest/v1/codigos?huella=eq.${huella(c)}&select=perfil_id`, { servicio: true })
    if (!ya.length) return c
  }
  throw mal('No encontré un código libre. Intenta otra vez.', 500)
}

/** Pone (o cambia) el código de una persona. Lo usa también "usuarios" al dar de alta. */
export async function ponerCodigo(id, crudo) {
  const codigo = String(crudo ?? '').trim()
  if (!new RegExp(`^\\d{${LARGO}}$`).test(codigo)) throw mal(`El código son ${LARGO} números`)
  if (flojo(codigo)) throw mal('Ese código es muy fácil de adivinar. Elige otro.')
  const [p] = await sb(`/rest/v1/perfiles?id=eq.${id}&select=id,rol`, { servicio: true })
  if (!p) throw mal('No encontré a esa persona', 404)
  if (p.rol === 'admin') throw mal('El administrador entra con correo y contraseña')
  const [ocupado] = await sb(`/rest/v1/codigos?huella=eq.${huella(codigo)}&select=perfil_id`, { servicio: true })
  if (ocupado && ocupado.perfil_id !== id) throw mal('Ese código ya lo tiene otra persona. Elige otro.', 409)
  await sb('/rest/v1/codigos?on_conflict=perfil_id', { servicio: true, method: 'POST', body: { perfil_id: id, huella: huella(codigo), puesto: new Date().toISOString() }, prefer: 'resolution=merge-duplicates,return=minimal' })
  await sb(`/rest/v1/perfiles?id=eq.${id}`, { servicio: true, method: 'PATCH', body: { con_codigo: true } })
}

export default async (req, context) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'POST' }, 405)
  if (!process.env.SUPABASE_SERVICE_KEY) return json({ ok: false, error: 'Falta SUPABASE_SERVICE_KEY en Netlify' }, 503)
  const d = await req.json().catch(() => ({}))
  try {
    if (d.accion === 'entrar') return json(await entrar(d, String(context?.ip || req.headers.get('x-nf-client-connection-ip') || 'sin-ip').slice(0, 60)))
    const yo = await quien(req)
    if (!yo) return json({ ok: false, error: 'Tu sesión se cerró. Vuelve a entrar.' }, 401)
    if (yo.perfil.rol !== 'admin') return json({ ok: false, error: 'Solo el administrador' }, 403)
    if (d.accion === 'sugerir') return json({ ok: true, codigo: await libre() })
    if (!/^[0-9a-f-]{36}$/i.test(String(d.id || ''))) return json({ ok: false, error: 'Falta la persona' }, 400)
    if (d.accion === 'poner') {
      await ponerCodigo(d.id, d.codigo)
      return json({ ok: true })
    }
    if (d.accion === 'quitar') {
      await sb(`/rest/v1/codigos?perfil_id=eq.${d.id}`, { servicio: true, method: 'DELETE', prefer: 'return=minimal' })
      await sb(`/rest/v1/perfiles?id=eq.${d.id}`, { servicio: true, method: 'PATCH', body: { con_codigo: false } })
      return json({ ok: true })
    }
    return json({ ok: false, error: 'Acción desconocida' }, 400)
  } catch (err) {
    return json({ ok: false, error: err.message }, err.status || 500)
  }
}
