// Las personas del Inventario Mi Semago, manejadas desde aquí (Usuarios): quién
// entra, su código de 6 números, su rol y si tiene las Etiquetas Zebra. Solo el
// administrador. Así no hay que entrar al Inventario para dar accesos.
//
// Leer y cambiar datos sencillos va con la llave del Inventario. Dar de alta y
// los códigos los hace el propio Inventario (sus funciones "usuarios" y
// "codigo"), con una sesión de su administrador abierta aquí mismo: así las
// reglas (códigos fáciles, repetidos, la huella) viven en un solo lugar.
import { json, quien } from '../lib/sb.mjs'
import { SISTEMAS, con, sesionDe } from '../lib/otros.mjs'

const ID = /^[0-9a-f-]{36}$/i
const ROLES = ['dueno', 'compras', 'almacen']
const ETIQUETAS = ['no', 'ver', 'editar']
const mal = (mensaje, status = 400) => Object.assign(new Error(mensaje), { status })
const t = (v, n) => String(v ?? '').trim().slice(0, n)

async function adminInventario() {
  const [a] = await con('inventario', '/rest/v1/perfiles?rol=eq.admin&activo=eq.true&select=id&order=creado.asc&limit=1')
  if (!a) throw mal('El Inventario no tiene administrador activo', 409)
  const u = await con('inventario', `/auth/v1/admin/users/${a.id}`)
  return (await sesionDe('inventario', u.email)).access_token
}

/** Llama a una función del Inventario como su administrador. */
async function alla(nombre, cuerpo, token) {
  const res = await fetch(`${SISTEMAS.inventario.sitio()}/.netlify/functions/${nombre}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(20_000),
  })
  const r = await res.json().catch(() => null)
  if (!r) throw mal('El Inventario todavía no tiene publicada la entrada con código', 502)
  if (!res.ok || r.ok === false) throw mal(r.error || 'El Inventario no pudo', res.status >= 500 ? 502 : res.status)
  return r
}

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'POST' }, 405)
  const yo = await quien(req)
  if (!yo) return json({ ok: false, error: 'Tu sesión se cerró. Vuelve a entrar.' }, 401)
  if (yo.perfil.rol !== 'admin') return json({ ok: false, error: 'Solo el administrador' }, 403)
  const d = await req.json().catch(() => ({}))
  try {
    if (d.accion === 'lista') {
      const personas = await con('inventario', '/rest/v1/perfiles?select=id,nombre,cargo,rol,activo,etiquetas,con_codigo&order=nombre.asc&limit=500')
      return json({ ok: true, personas })
    }
    if (d.accion === 'sugerir') return json(await alla('codigo', { accion: 'sugerir' }, await adminInventario()))
    if (d.accion === 'crear') {
      const nombre = t(d.nombre, 80)
      if (!nombre) throw mal('Falta el nombre')
      const codigo = t(d.codigo, 6)
      if (!/^\d{6}$/.test(codigo)) throw mal('El código son 6 números')
      return json(await alla('usuarios', { accion: 'crear', nombre, cargo: t(d.cargo, 80), rol: ROLES.includes(d.rol) ? d.rol : 'almacen', etiquetas: ETIQUETAS.includes(d.etiquetas) ? d.etiquetas : 'no', codigo }, await adminInventario()))
    }
    if (!ID.test(String(d.id || ''))) throw mal('Falta la persona')
    const [p] = await con('inventario', `/rest/v1/perfiles?id=eq.${d.id}&select=id,rol`)
    if (!p) throw mal('Esa persona ya no está en el Inventario', 404)
    if (p.rol === 'admin') throw mal('El administrador del Inventario no se cambia desde aquí', 403)
    if (d.accion === 'guardar') {
      const nombre = t(d.nombre, 80)
      if (!nombre) throw mal('Falta el nombre')
      if (!ROLES.includes(d.rol)) throw mal('Ese rol no existe')
      if (!ETIQUETAS.includes(d.etiquetas)) throw mal('Ese permiso de etiquetas no existe')
      await con('inventario', `/rest/v1/perfiles?id=eq.${d.id}`, { method: 'PATCH', body: { nombre, cargo: t(d.cargo, 80), rol: d.rol, etiquetas: d.etiquetas, activo: d.activo !== false } })
      return json({ ok: true })
    }
    if (d.accion === 'codigo') return json(await alla('codigo', { accion: 'poner', id: d.id, codigo: t(d.codigo, 6) }, await adminInventario()))
    if (d.accion === 'quitar-codigo') return json(await alla('codigo', { accion: 'quitar', id: d.id }, await adminInventario()))
    return json({ ok: false, error: 'Acción desconocida' }, 400)
  } catch (err) {
    return json({ ok: false, error: /etiquetas|con_codigo|column/i.test(err.message) && err.status === 400 ? 'Falta correr el bloque de códigos en la base de datos del Inventario' : err.message }, err.status || 500)
  }
}
