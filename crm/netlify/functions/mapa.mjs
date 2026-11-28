// El mapa de El Abuelito INC: sus clientes y prospectos, leídos de Abuelito GO
// (solo lectura: aquí no se cambia nada allá). Solo para quien tiene el acceso
// "mapa". De cada uno solo sale lo que el mapa necesita.
import { json, quien } from '../lib/sb.mjs'
import { con } from '../lib/otros.mjs'

const ESTADOS = new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY PR'.split(' '))
/** "123 Main St, Newark, NJ 07102" → { ciudad: 'Newark', estado: 'NJ' } */
export function lugar(direccion) {
  const d = String(direccion || '').replace(/\s+/g, ' ').replace(/,?\s*(USA|United States|EE\.? ?UU\.?)\s*$/i, '')
  const m = d.match(/(?:^|,)\s*([^,]+?)\s*,\s*([A-Za-z]{2})\.?\s*(\d{5}(?:-\d{4})?)?\s*$/)
  if (m && ESTADOS.has(m[2].toUpperCase())) return { ciudad: m[1].trim(), estado: m[2].toUpperCase() }
  const n = d.match(/\b([A-Z]{2})\s+\d{5}(?:-\d{4})?\b/)
  if (n && ESTADOS.has(n[1])) return { ciudad: '', estado: n[1] }
  return { ciudad: '', estado: '' }
}
const redondo = (x) => (typeof x === 'number' && Number.isFinite(x) ? Math.round(x * 10000) / 10000 : null)

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'POST' }, 405)
  const yo = await quien(req)
  if (!yo) return json({ ok: false, error: 'Tu sesión se cerró. Vuelve a entrar.' }, 401)
  const p = yo.perfil
  if (!(p.rol === 'admin' || (p.rol !== 'vendedora' && (p.accesos ?? []).includes('mapa')))) return json({ ok: false, error: 'No tienes el acceso al mapa' }, 403)
  try {
    const [clientes, prospectos] = await Promise.all([
      con('abuelito-go', '/rest/v1/clientes?select=id,nombre,direccion,lat,lng,activo,desactivado_auto&limit=20000'),
      con('abuelito-go', '/rest/v1/prospectos?select=id,nombre,direccion,lat,lng,estado,tipo&estado=not.in.(cliente,descartado)&limit=20000').catch(() => []),
    ])
    const puntos = [
      ...clientes.map((c) => ({
        id: c.id,
        tipo: c.activo === false ? (c.desactivado_auto ? 'dejo' : 'inactivo') : 'cliente',
        nombre: c.nombre,
        ...lugar(c.direccion),
        lat: redondo(c.lat),
        lng: redondo(c.lng),
      })),
      ...prospectos.map((x) => ({ id: x.id, tipo: 'prospecto', nombre: x.nombre, detalle: x.tipo || '', ...lugar(x.direccion), lat: redondo(x.lat), lng: redondo(x.lng) })),
    ]
    return json({ ok: true, puntos, al: new Date().toISOString() })
  } catch (err) {
    return json({ ok: false, error: err.message }, err.status || 500)
  }
}
