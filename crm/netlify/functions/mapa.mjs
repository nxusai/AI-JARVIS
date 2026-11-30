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
// El estado por el ZIP (los 3 primeros dígitos), por si el cliente no lo tiene escrito.
const RANGOS_ZIP = [
  [5, 5, 'NY'], [6, 9, 'PR'], [10, 27, 'MA'], [28, 29, 'RI'], [30, 38, 'NH'], [39, 49, 'ME'], [50, 59, 'VT'], [60, 69, 'CT'], [70, 89, 'NJ'],
  [100, 149, 'NY'], [150, 196, 'PA'], [197, 199, 'DE'], [200, 205, 'DC'], [206, 219, 'MD'], [220, 246, 'VA'], [247, 268, 'WV'], [270, 289, 'NC'],
  [290, 299, 'SC'], [300, 319, 'GA'], [320, 349, 'FL'], [350, 369, 'AL'], [370, 385, 'TN'], [386, 397, 'MS'], [398, 399, 'GA'], [400, 427, 'KY'],
  [430, 459, 'OH'], [460, 479, 'IN'], [480, 499, 'MI'], [500, 528, 'IA'], [530, 549, 'WI'], [550, 567, 'MN'], [569, 569, 'DC'], [570, 577, 'SD'],
  [580, 588, 'ND'], [590, 599, 'MT'], [600, 629, 'IL'], [630, 658, 'MO'], [660, 679, 'KS'], [680, 693, 'NE'], [700, 714, 'LA'], [716, 729, 'AR'],
  [730, 749, 'OK'], [750, 799, 'TX'], [800, 816, 'CO'], [820, 831, 'WY'], [832, 838, 'ID'], [840, 847, 'UT'], [850, 865, 'AZ'], [870, 884, 'NM'],
  [885, 885, 'TX'], [889, 898, 'NV'], [900, 961, 'CA'], [967, 968, 'HI'], [970, 979, 'OR'], [980, 994, 'WA'], [995, 999, 'AK'],
]
export function estadoDeZip(zip) {
  const m = String(zip || '').match(/(\d{5})/)
  if (!m) return ''
  const n = Number(m[1].slice(0, 3))
  return RANGOS_ZIP.find(([a, b]) => n >= a && n <= b)?.[2] ?? ''
}
const NOMBRES = { ALABAMA: 'AL', ALASKA: 'AK', ARIZONA: 'AZ', ARKANSAS: 'AR', CALIFORNIA: 'CA', COLORADO: 'CO', CONNECTICUT: 'CT', DELAWARE: 'DE', FLORIDA: 'FL', GEORGIA: 'GA', HAWAII: 'HI', IDAHO: 'ID', ILLINOIS: 'IL', INDIANA: 'IN', IOWA: 'IA', KANSAS: 'KS', KENTUCKY: 'KY', LOUISIANA: 'LA', MAINE: 'ME', MARYLAND: 'MD', MASSACHUSETTS: 'MA', MICHIGAN: 'MI', MINNESOTA: 'MN', MISSISSIPPI: 'MS', MISSOURI: 'MO', MONTANA: 'MT', NEBRASKA: 'NE', NEVADA: 'NV', 'NEW HAMPSHIRE': 'NH', 'NEW JERSEY': 'NJ', 'NEW MEXICO': 'NM', 'NEW YORK': 'NY', 'NORTH CAROLINA': 'NC', 'NORTH DAKOTA': 'ND', OHIO: 'OH', OKLAHOMA: 'OK', OREGON: 'OR', PENNSYLVANIA: 'PA', 'RHODE ISLAND': 'RI', 'SOUTH CAROLINA': 'SC', 'SOUTH DAKOTA': 'SD', TENNESSEE: 'TN', TEXAS: 'TX', UTAH: 'UT', VERMONT: 'VT', VIRGINIA: 'VA', WASHINGTON: 'WA', 'WEST VIRGINIA': 'WV', WISCONSIN: 'WI', WYOMING: 'WY', 'PUERTO RICO': 'PR' }
/** El estado escrito ("NJ", "N.J.", "New Jersey") → "NJ"; '' si no se entiende. */
export function estadoEscrito(e) {
  const t = String(e || '').toUpperCase().replace(/[.\s]+/g, ' ').trim()
  const corto = t.replace(/ /g, '')
  if (ESTADOS.has(corto)) return corto
  return NOMBRES[t] ?? ''
}
/** Ciudad y estado de un cliente: lo que tenga escrito; si no, el ZIP; si no, la dirección. */
export function lugarDe(c) {
  const dir = lugar([c.direccion, c.direccion2, [c.ciudad, c.estado].filter(Boolean).join(', '), c.zip].filter(Boolean).join(', '))
  const estado = estadoEscrito(c.estado) || estadoDeZip(c.zip) || dir.estado || estadoDeZip(c.direccion)
  return { ciudad: String(c.ciudad || '').trim() || dir.ciudad, estado }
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
      con('abuelito-go', '/rest/v1/clientes?select=id,nombre,direccion,direccion2,ciudad,estado,zip,lat,lng,activo,desactivado_auto&limit=20000').catch(() => con('abuelito-go', '/rest/v1/clientes?select=id,nombre,direccion,lat,lng,activo,desactivado_auto&limit=20000')),
      con('abuelito-go', '/rest/v1/prospectos?select=id,nombre,direccion,lat,lng,estado,tipo&estado=not.in.(cliente,descartado)&limit=20000').catch(() => []),
    ])
    const puntos = [
      ...clientes.map((c) => ({
        id: c.id,
        tipo: c.activo === false ? (c.desactivado_auto ? 'dejo' : 'inactivo') : 'cliente',
        nombre: c.nombre,
        ...lugarDe(c),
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
