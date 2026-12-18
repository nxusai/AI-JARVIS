// La Zebra, directo desde la página: habla con "Zebra Browser Print", el
// programa gratuito de Zebra que vive en la computadora de la impresora
// (icono junto al reloj). Con él la etiqueta sale sin ventana de imprimir y
// con el tamaño exacto. Si no está, la página sigue imprimiendo con Windows.

const BASES = ['https://127.0.0.1:9101', 'http://127.0.0.1:9100', 'https://localhost:9101', 'http://localhost:9100']
const ES_ZEBRA = /zebra|zdesigner|^z[dt]\d|gk4|gx4|zt\d|zd\d/i
export const DESCARGA = 'https://www.zebra.com/us/en/support-downloads/software/printer-software/browser-print.html'

const Z = { base: '', dev: null, modelo: '' }
const GUARDA_DPI = 'etq-zebra-dpi'
/** Los puntos por pulgada de esta Zebra: 203 (lo normal) o 300. De eso depende que la etiqueta mida 4×4. */
export function dpi() {
  try {
    return localStorage.getItem(GUARDA_DPI) === '300' ? 300 : 203
  } catch {
    return 203
  }
}
export function ponerDpi(v) {
  try {
    localStorage.setItem(GUARDA_DPI, Number(v) === 300 ? '300' : '203')
  } catch {
    /* sin memoria: queda en 203 */
  }
}
export const conectada = () => (Z.dev ? { nombre: Z.dev.name, modelo: Z.modelo, conexion: Z.dev.connection || '' } : null)

const pedir = (url, opciones = {}, ms = 4000) => fetch(url, { ...opciones, signal: AbortSignal.timeout(ms) })

/**
 * Busca el programa y su impresora. Regresa { ok, nombre } o { ok:false, falta, texto }:
 * falta = 'programa' (no está instalado o no contesta) | 'impresora' (está, pero sin Zebra).
 */
export async function conectar() {
  Z.dev = null
  Z.modelo = ''
  let alcanzado = false
  for (const base of BASES) {
    try {
      const r = await pedir(`${base}/default?type=printer`, {}, 2500)
      alcanzado = true
      let dev = null
      try {
        dev = JSON.parse(await r.text())
      } catch {
        dev = null
      }
      if (!dev?.name) {
        const todas = await pedir(`${base}/available`)
          .then((x) => (x.ok ? x.json() : null))
          .catch(() => null)
        const lista = todas?.printer || todas?.printers || []
        dev = lista.find((d) => ES_ZEBRA.test(d.name || '')) || lista[0] || null
      }
      if (!dev?.name) continue
      Z.base = base
      Z.dev = dev
      return { ok: true, nombre: dev.name }
    } catch {
      /* esa puerta no contesta: probar la siguiente */
    }
  }
  if (alcanzado) return { ok: false, falta: 'impresora', texto: 'El programa de Zebra está prendido pero no tiene ninguna impresora. Ábrelo (icono de Zebra junto al reloj) → Settings → Manage → agrega la Zebra con su dirección IP y puerto 9100, y déjala como Default Device.' }
  return { ok: false, falta: 'programa', texto: 'No encuentro el programa Zebra Browser Print en esta computadora. Si ya está instalado, ábrelo; si salió un aviso preguntando por esta página, dale Accept / Permitir y vuelve a tocar Conectar.' }
}

/** Manda ZPL a la Zebra. Regresa { ok, texto }. */
export async function mandar(zpl) {
  if (!Z.dev) {
    const r = await conectar()
    if (!r.ok) return r
  }
  try {
    const r = await pedir(`${Z.base}/write`, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify({ device: Z.dev, data: zpl }) }, 15000)
    if (r.ok) return { ok: true, nombre: Z.dev.name }
    return { ok: false, falta: 'permiso', texto: `El programa de Zebra contestó ${r.status}. Si salió una ventanita preguntando por esta página, dale Accept y vuelve a intentar. Si no, revisa que la Zebra esté prendida y con su cable de red.` }
  } catch {
    Z.dev = null
    return { ok: false, falta: 'permiso', texto: 'El programa de Zebra no aceptó el envío. Si salió una ventanita preguntando por esta página, dale Accept y vuelve a intentar.' }
  }
}

/** Le pregunta el modelo a la impresora (~HI). No todas contestan: si no, queda vacío. */
export async function modelo() {
  if (!Z.dev) return ''
  try {
    const w = await pedir(`${Z.base}/write`, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify({ device: Z.dev, data: '~HI' }) }, 5000)
    if (!w.ok) return ''
    const r = await pedir(`${Z.base}/read`, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify({ device: Z.dev }) }, 5000)
    const t = r.ok ? await r.text() : ''
    // Contesta algo como: ␂ZD421-203dpi,V93.21.17Z,8,8176KB␃
    Z.modelo = (t.replace(/[\u0000-\u001f]/g, '').split(',')[0] || '').trim().slice(0, 40)
    // El modelo trae su resolución (…-203dpi, …-300dpi): con ella la etiqueta sale del tamaño exacto.
    const m = Z.modelo.match(/(\d{3})\s*dpi/i)
    if (m && ['203', '300'].includes(m[1])) ponerDpi(m[1])
    return Z.modelo
  } catch {
    return ''
  }
}

/** Calibrar: la Zebra mide sola el largo de la etiqueta y el espacio entre etiquetas (saca una o dos en blanco). */
export const calibrar = () => mandar('~JC')

/**
 * Una etiqueta de prueba de 4×4 con marco y regla: si el marco sale completo,
 * centrado y mide 4 pulgadas (10.2 cm) por lado, está bien ajustada.
 */
export function prueba() {
  const d = dpi()
  const r = (v) => Math.round((v * d) / 203)
  const ahora = new Date().toLocaleString('es-MX', { timeZone: 'America/New_York', dateStyle: 'short', timeStyle: 'short' })
  const t = (y, h, texto, lineas = 1) => `^FO${r(24)},${r(y)}^A0N,${r(h)},${r(h - 2)}^FB${r(764)},${lineas},0,C,0^FD${texto}^FS`
  // Una regla: una rayita cada media pulgada a lo ancho.
  const regla = Array.from({ length: 9 }, (_, i) => `^FO${Math.min(r(812) - 3, Math.round((i * d) / 2))},${r(600)}^GB3,${r(i % 2 ? 24 : 44)},3^FS`)
  return mandar(
    [
      '^XA', '^CI28', `^PW${r(812)}`, `^LL${r(812)}`, '^LH0,0', '^LT0', '^LS0',
      `^FO${r(8)},${r(8)}^GB${r(796)},${r(796)},${r(6)}^FS`,
      `^FO${r(24)},${r(90)}^A0N,${r(110)},${r(100)}^FB${r(764)},1,0,C,0^FDPRUEBA 4 x 4^FS`,
      t(230, 40, 'El marco debe salir completo y medir', 1),
      t(280, 40, '4 pulgadas (10.2 cm) por lado.', 1),
      `^FO${r(106)},${r(380)}^BY${d === 300 ? 4 : 3},3,${r(120)}^BCN,${r(120)},Y,N,N^FDPRUEBA-123^FS`,
      ...regla,
      t(660, 30, 'Cada rayita larga es 1 pulgada', 1),
      t(730, 32, `${d} dpi - ${ahora.replace(/[\^~]/g, ' ')}`, 1),
      '^PQ1', '^XZ',
    ].join('\n'),
  )
}
