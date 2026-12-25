// Mandar notificaciones a los iPhones (Apple Push Notification service) con la
// llave de Apple guardada en Netlify: APNS_KEY (contenido del .p8), APNS_KEY_ID,
// APNS_TEAM_ID (4VX2J74C3V) y APNS_TOPIC (com.nxusai.hq).
import http2 from 'node:http2'
import crypto from 'node:crypto'
import { sb } from './sb.mjs'

const env = (k, d = '') => (process.env[k] || d).trim()
export const apnsListo = () => !!(env('APNS_KEY') && env('APNS_KEY_ID') && env('SUPABASE_SERVICE_KEY'))
const s = (path, o = {}) => sb(path, { servicio: true, ...o })

let jwt = { token: '', hecho: 0 }
function tokenApple() {
  if (jwt.token && Date.now() - jwt.hecho < 40 * 60 * 1000) return jwt.token
  const b64u = (x) => Buffer.from(x).toString('base64url')
  const cab = b64u(JSON.stringify({ alg: 'ES256', kid: env('APNS_KEY_ID') }))
  const cuerpo = b64u(JSON.stringify({ iss: env('APNS_TEAM_ID', '4VX2J74C3V'), iat: Math.floor(Date.now() / 1000) }))
  const pem = env('APNS_KEY').replace(/\\n/g, '\n')
  const firma = crypto.sign('sha256', Buffer.from(`${cab}.${cuerpo}`), { key: pem, dsaEncoding: 'ieee-p1363' })
  jwt = { token: `${cab}.${cuerpo}.${firma.toString('base64url')}`, hecho: Date.now() }
  return jwt.token
}

/** Manda a varios iPhones. Devuelve los tokens que Apple dice que ya no sirven. */
export async function mandar(tokens, { titulo, texto, ruta = '' }) {
  if (!tokens.length) return []
  const host = env('APNS_HOST', 'https://api.push.apple.com')
  const cliente = http2.connect(host)
  const muertos = []
  const carga = JSON.stringify({ aps: { alert: { title: titulo, body: texto }, sound: 'default' }, ruta })
  try {
    await Promise.all(
      tokens.map(
        (t) =>
          new Promise((ok) => {
            const req = cliente.request({
              ':method': 'POST',
              ':path': `/3/device/${t}`,
              authorization: `bearer ${tokenApple()}`,
              'apns-topic': env('APNS_TOPIC', 'com.nxusai.hq'),
              'apns-push-type': 'alert',
              'apns-priority': '10',
              'content-type': 'application/json',
            })
            let estado = 0
            let resp = ''
            req.on('response', (h) => (estado = h[':status']))
            req.on('data', (d) => (resp += d))
            req.on('end', () => {
              if (estado === 410 || /BadDeviceToken|Unregistered|DeviceTokenNotForTopic/.test(resp)) muertos.push(t)
              else if (estado !== 200) console.log('APNs', estado, resp)
              ok()
            })
            req.on('error', (e) => (console.log('APNs error', e.message), ok()))
            req.setTimeout(10000, () => (req.close(), ok()))
            req.end(carga)
          }),
      ),
    )
  } finally {
    cliente.close()
  }
  return muertos
}

export async function aPersonas(ids, aviso) {
  const unicos = [...new Set(ids.filter(Boolean))]
  if (!unicos.length) return
  const disp = await s(`/rest/v1/dispositivos?persona=in.(${unicos.join(',')})&select=token`)
  const muertos = await mandar(disp.map((d) => d.token), aviso)
  if (muertos.length) await s(`/rest/v1/dispositivos?token=in.(${muertos.join(',')})`, { method: 'DELETE' })
}

/** A los iPhones de una sola persona; devuelve cuántos recibieron. */
export async function aPersona(id, aviso) {
  const disp = await s(`/rest/v1/dispositivos?persona=eq.${id}&select=token`)
  const muertos = await mandar(disp.map((d) => d.token), aviso)
  if (muertos.length) await s(`/rest/v1/dispositivos?token=in.(${muertos.join(',')})`, { method: 'DELETE' })
  return disp.length - muertos.length
}
