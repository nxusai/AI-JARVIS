// Las etiquetas para el grupo de Ana Sofi (página /etiquetas/#k=…): solo ver,
// sin usuario, con la clave del link (tabla etiquetas_grupo; el administrador
// la cambia para cortar el link). Sale lo que se necesita para dibujarlas: sin
// los logos en formato de impresora.
import { timingSafeEqual } from 'node:crypto'
import { json, sb } from '../lib/sb.mjs'

const igual = (a, b) => {
  const x = Buffer.from(String(a))
  const y = Buffer.from(String(b))
  return x.length === y.length && timingSafeEqual(x, y)
}

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'POST' }, 405)
  if (!process.env.SUPABASE_SERVICE_KEY) return json({ ok: false, error: 'Falta SUPABASE_SERVICE_KEY en Netlify' }, 503)
  const { clave = '' } = await req.json().catch(() => ({}))
  if (!/^[\w-]{20,100}$/.test(clave)) return json({ ok: false, error: 'Este link ya no sirve. Pídele a Ana Sofi el link nuevo.' }, 403)
  try {
    const [g] = await sb('/rest/v1/etiquetas_grupo?id=eq.1&select=clave', { servicio: true })
    if (!g || !igual(g.clave, clave)) return json({ ok: false, error: 'Este link ya no sirve. Pídele a Ana Sofi el link nuevo.' }, 403)
    const filas = await sb('/rest/v1/etiquetas_sets?borrado=eq.false&select=id,nombre,tipo,datos,version,actualizado,quien', { servicio: true })
    const sets = filas.map((f) => ({
      ...f,
      datos: { ...f.datos, logos: Object.fromEntries(Object.entries(f.datos.logos ?? {}).map(([k, v]) => [k, { nombre: v.nombre, png: v.png, at: v.at }])) },
    }))
    return json({ ok: true, sets })
  } catch (err) {
    return json({ ok: false, error: /etiquetas_/.test(err.message) ? 'Las etiquetas todavía no están listas.' : err.message }, err.status || 500)
  }
}
