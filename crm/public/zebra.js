// La Zebra, directo desde la página: habla con "Zebra Browser Print", el
// programa gratuito de Zebra que vive en la computadora de la impresora
// (icono junto al reloj). Con él la etiqueta sale sin ventana de imprimir y
// con el tamaño exacto. Si no está, la página sigue imprimiendo con Windows.

const BASES = ['https://127.0.0.1:9101', 'http://127.0.0.1:9100', 'https://localhost:9101', 'http://localhost:9100']
const ES_ZEBRA = /zebra|zdesigner|^z[dt]\d|gk4|gx4|zt\d|zd\d/i
export const DESCARGA = 'https://www.zebra.com/us/en/support-downloads/software/printer-software/browser-print.html'

const Z = { base: '', dev: null, modelo: '' }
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
    return Z.modelo
  } catch {
    return ''
  }
}

/** Calibrar: la Zebra mide sola el largo de la etiqueta y el espacio entre etiquetas (saca una o dos en blanco). */
export const calibrar = () => mandar('~JC')

/** Una etiqueta de prueba 4×4 con marco: si el marco sale completo y centrado, está bien ajustada. */
export function prueba() {
  const ahora = new Date().toLocaleString('es-MX', { timeZone: 'America/New_York', dateStyle: 'short', timeStyle: 'short' })
  return mandar(
    [
      '^XA',
      '^CI28',
      '^PW812',
      '^LL812',
      '^LH0,0',
      '^FO16,16^GB780,780,6^FS',
      '^FO24,120^A0N,110,100^FB764,1,0,C,0^FDPRUEBA^FS',
      '^FO24,270^A0N,48,44^FB764,1,0,C,0^FDEtiqueta 4 x 4^FS',
      '^FO24,350^A0N,36,34^FB764,2,0,C,0^FDSi el marco sale completo y centrado, la Zebra esta bien ajustada.^FS',
      '^FO106,470^BY3,3,120^BCN,120,Y,N,N^FDPRUEBA-123^FS',
      `^FO24,700^A0N,36,34^FB764,1,0,C,0^FD${ahora.replace(/[\^~]/g, ' ')}^FS`,
      '^PQ1',
      '^XZ',
    ].join('\n'),
  )
}
