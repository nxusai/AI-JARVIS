// Dar de alta a alguien y cambiar contraseñas: solo el admin. Es de lo poco
// que usa la llave de servicio de Supabase (lo demás de las personas —nombre,
// cargo, rol, apagar— lo cambia el admin directo, con sus candados).
import { randomBytes } from 'node:crypto'
import { json, quien, sb } from '../lib/sb.mjs'
import { ponerCodigo } from './codigo.mjs'

const ROLES = ['dueno', 'compras', 'almacen']
const ETIQUETAS = ['no', 'ver', 'editar']
// Quien entra solo con código no necesita correo: por dentro lleva uno que nadie usa.
const correoInterno = (nombre) => `inv.${nombre.normalize('NFD').replace(/[^a-zA-Z0-9]+/g, '.').replace(/^\.|\.$/g, '').toLowerCase().slice(0, 24) || 'persona'}.${randomBytes(3).toString('hex')}@nxusai.org`

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'POST' }, 405)
  const yo = await quien(req)
  if (!yo) return json({ ok: false, error: 'Tu sesión se cerró. Vuelve a entrar.' }, 401)
  if (yo.perfil.rol !== 'admin') return json({ ok: false, error: 'Solo el administrador' }, 403)
  if (!process.env.SUPABASE_SERVICE_KEY) return json({ ok: false, error: 'Falta SUPABASE_SERVICE_KEY en Netlify' }, 503)
  const d = await req.json().catch(() => ({}))

  try {
    if (d.accion === 'crear') {
      const nombre = String(d.nombre || '').trim().slice(0, 80)
      const cargo = String(d.cargo || '').trim().slice(0, 80)
      const rol = ROLES.includes(d.rol) ? d.rol : 'almacen'
      const etiquetas = ETIQUETAS.includes(d.etiquetas) ? d.etiquetas : 'no'
      const codigo = String(d.codigo || '').trim()
      if (!nombre) return json({ ok: false, error: 'Falta el nombre' }, 400)
      // Con código no hace falta correo ni contraseña; sin código, los dos.
      let correo = String(d.correo || '').trim().toLowerCase()
      let clave = String(d.clave || '')
      if (!codigo || correo) {
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return json({ ok: false, error: codigo ? 'Ese correo no se ve bien' : 'Ponle un código de 6 números, o un correo y contraseña' }, 400)
      } else correo = correoInterno(nombre)
      if (!codigo || clave) {
        if (clave.length < 8) return json({ ok: false, error: 'La contraseña necesita al menos 8 caracteres' }, 400)
      } else clave = randomBytes(24).toString('base64url')
      if (codigo && !/^\d{6}$/.test(codigo)) return json({ ok: false, error: 'El código son 6 números' }, 400)
      let user
      try {
        user = await sb('/auth/v1/admin/users', {
          servicio: true,
          method: 'POST',
          body: { email: correo, password: clave, email_confirm: true, user_metadata: { nombre, cargo, activo: true } },
        })
      } catch (err) {
        if (/already|registered|exists/i.test(err.message)) return json({ ok: false, error: 'Ya hay un usuario con ese correo' }, 409)
        throw err
      }
      await sb(`/rest/v1/perfiles?id=eq.${user.id}`, { servicio: true, method: 'PATCH', body: { nombre, correo, cargo, rol, etiquetas, activo: true } })
      if (codigo) {
        try {
          await ponerCodigo(user.id, codigo)
        } catch (err) {
          // Sin código no podría entrar: se deshace el alta para que lo intenten con otro.
          await sb(`/auth/v1/admin/users/${user.id}`, { servicio: true, method: 'DELETE' }).catch(() => {})
          throw err
        }
      }
      return json({ ok: true, id: user.id })
    }
    if (d.accion === 'clave') {
      if (!/^[0-9a-f-]{36}$/i.test(String(d.id || ''))) return json({ ok: false, error: 'Falta la persona' }, 400)
      if (String(d.clave || '').length < 8) return json({ ok: false, error: 'La contraseña necesita al menos 8 caracteres' }, 400)
      if (d.id === yo.perfil.id) return json({ ok: false, error: 'Tu propia contraseña cámbiala con "¿Olvidaste tu contraseña?" o desde Supabase' }, 400)
      await sb(`/auth/v1/admin/users/${d.id}`, { servicio: true, method: 'PUT', body: { password: d.clave } })
      return json({ ok: true })
    }
    return json({ ok: false, error: 'Acción desconocida' }, 400)
  } catch (err) {
    return json({ ok: false, error: err.message }, err.status || 500)
  }
}
