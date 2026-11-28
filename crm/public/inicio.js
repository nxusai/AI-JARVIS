// Arranque: si el sitio ya está conectado a Supabase, los datos de verdad; si
// todavía no, la muestra.
//
// "Ver como" (solo Eduardo): la pestaña se abre con #vercomo&access_token=…
// Esa sesión se queda solo en esta pestaña y en modo de solo ver.
import { iniciar } from './app.js'

let cfg = {}
try {
  const r = await fetch('/.netlify/functions/config')
  if (r.ok) cfg = await r.json()
} catch {
  cfg = {}
}

function verComoDeLaDireccion() {
  let activo = false
  try {
    activo = sessionStorage.getItem('crm-ver-como-activo') === '1'
  } catch {}
  const hash = location.hash.replace(/^#/, '')
  if (!hash.startsWith('vercomo')) return activo ? {} : null
  const p = new URLSearchParams(hash.replace(/^vercomo&?/, ''))
  history.replaceState(null, '', location.pathname + location.search)
  try {
    sessionStorage.setItem('crm-ver-como-activo', '1')
  } catch {}
  return { access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), nombre: p.get('nombre') || '' }
}

if (cfg.url && cfg.anon) {
  const { crearSupabase } = await import('./datos-supabase.js')
  const verComo = verComoDeLaDireccion()
  iniciar(crearSupabase(cfg, { verComo }), { verComo: Boolean(verComo) })
} else {
  const { crearMuestra } = await import('./datos-muestra.js')
  iniciar(crearMuestra(), { muestra: true })
}
