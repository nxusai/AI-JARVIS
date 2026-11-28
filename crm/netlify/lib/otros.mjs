// Los otros sistemas del Cerebro (Abuelito GO y el Inventario de Mi Semago) y
// el propio Centro de trabajo: dar a alguien su sesión sin escribir contraseña.
//
// Cómo: con la llave de servicio de ese sistema se pide un enlace mágico para
// la cuenta de la persona y aquí mismo se canjea por su sesión. La sesión viaja
// al navegador solo en el "#" de la dirección (nunca llega a ningún servidor) y
// la página de ese sistema la toma sola (supabase-js lo hace al abrir).
// Así no hace falta configurar nada en esos sistemas.

const env = (k) => process.env[k] || ''

export const SISTEMAS = {
  // Abuelito GO (El Abuelito INC): pedidos, rutas, clientes e inventario.
  'abuelito-go': {
    url: () => (env('AG_SUPABASE_URL') || 'https://rvucewmnemkaaflwvouu.supabase.co').replace(/\/$/, ''),
    llave: () => env('AG_SERVICE_KEY'),
    sitio: () => (env('AG_SITIO') || 'https://abuelito-go.netlify.app').replace(/\/$/, ''),
    falta: 'Falta la llave de Abuelito GO en Netlify (AG_SERVICE_KEY)',
  },
  // Inventario Mi Semago.
  inventario: {
    url: () => (env('INV_SUPABASE_URL') || 'https://afyaxunjsnmdwgrwbtxy.supabase.co').replace(/\/$/, ''),
    llave: () => env('INV_SERVICE_KEY'),
    sitio: () => (env('INV_SITIO') || 'https://inventario-mi-semago.netlify.app').replace(/\/$/, ''),
    falta: 'Falta la llave del Inventario en Netlify (INV_SERVICE_KEY)',
  },
  // Este mismo Centro de trabajo (para "ver como" y las vendedoras).
  centro: {
    url: () => env('SUPABASE_URL').replace(/\/$/, ''),
    llave: () => env('SUPABASE_SERVICE_KEY'),
    sitio: () => '',
    falta: 'Falta SUPABASE_SERVICE_KEY en Netlify',
  },
}

const mal = (mensaje, status = 400) => Object.assign(new Error(mensaje), { status })

/** Pide algo a la base de datos de un sistema con su llave de servicio. */
export async function con(sistema, path, { method = 'GET', body, token } = {}) {
  const s = SISTEMAS[sistema]
  const llave = s.llave()
  if (!llave) throw mal(s.falta, 503)
  const res = await fetch(`${s.url()}${path}`, {
    method,
    headers: {
      apikey: llave,
      authorization: `Bearer ${token || llave}`,
      'content-type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  })
  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }
  if (!res.ok) throw mal(data?.msg || data?.message || data?.error_description || data?.error || `${sistema} respondió ${res.status}`, res.status >= 500 ? 502 : res.status)
  return data
}

/** La sesión de una cuenta de ese sistema, sin contraseña. */
export async function sesionDe(sistema, correo) {
  const link = await con(sistema, '/auth/v1/admin/generate_link', { method: 'POST', body: { type: 'magiclink', email: correo } })
  const token_hash = link?.hashed_token ?? link?.properties?.hashed_token
  if (!token_hash) throw mal('No se pudo abrir la sesión', 502)
  const s = await con(sistema, '/auth/v1/verify', { method: 'POST', body: { type: 'magiclink', token_hash } })
  if (!s?.access_token || !s?.refresh_token) throw mal('No se pudo abrir la sesión', 502)
  return s
}

/** La dirección que abre el sistema ya con la sesión puesta. */
export function enlaceConSesion(base, s) {
  const expira = s.expires_at ?? Math.floor(Date.now() / 1000) + (s.expires_in ?? 3600)
  const h = new URLSearchParams({
    access_token: s.access_token,
    refresh_token: s.refresh_token,
    expires_in: String(s.expires_in ?? 3600),
    expires_at: String(expira),
    token_type: 'bearer',
    type: 'magiclink',
  })
  return `${base}#${h}`
}
