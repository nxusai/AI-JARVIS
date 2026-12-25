// "Probar notificación" de Mi cuenta (app de iPhone): le manda un aviso a los iPhones de quien lo pide.
import { aPersona, apnsListo } from '../lib/apns.mjs'
import { json, quien } from '../lib/sb.mjs'

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'POST' }, 405)
  const yo = await quien(req)
  if (!yo) return json({ ok: false, error: 'Tu sesión se cerró. Vuelve a entrar.' }, 401)
  if (!apnsListo()) return json({ ok: false, error: 'Las notificaciones todavía no están conectadas (falta la llave de Apple en Netlify).' }, 503)
  const n = await aPersona(yo.perfil.id, { titulo: 'NXUS HQ', texto: 'Así te llegan los avisos ✅', ruta: '#inicio' })
  if (!n) return json({ ok: false, error: 'Este iPhone todavía no está registrado. Permite las notificaciones y vuelve a intentar.' }, 400)
  return json({ ok: true, enviados: n })
}
