// La solicitud de empleo pública de Mi Semago (/vacantes). No pide sesión: llega
// del anuncio de Meta por el enlace que manda ManyChat, así que todo se revisa
// aquí y se guarda con la llave de servicio.
//   GET  → qué vacantes están abiertas.
//   POST { accion: 'subir', vacante, archivo, tipo, tamano } → un permiso de un solo uso para subir el
//        currículum (résumé) directo al almacén privado "curriculums"; el archivo no pasa por aquí.
//   POST { accion: 'enviar', … } → guarda la solicitud en la tabla "candidatos".
// A propósito NO se pide edad, fecha de nacimiento, sexo, foto, estado civil, nacionalidad, estatus
// migratorio ni número de Seguro Social (ver docs/ads/mi-semago-vacantes/REGLAS-anuncios-de-empleo.md).
import { randomUUID } from 'node:crypto'
import { json, sb, URL_SB } from '../lib/sb.mjs'

export const VACANTES = {
  'mecanico-industrial': { es: 'Mecánico o mecánica industrial', en: 'Industrial Mechanic', abierta: true },
}
export const EXPERIENCIA = ['menos-1', '1-2', '3-5', '6-10', 'mas-10']
export const AREAS = ['mecanica', 'electrica', 'neumatica', 'hidraulica', 'soldadura', 'refrigeracion', 'plc', 'alimentos']
const EXTENSIONES = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic' }
export const MAXIMO = 10 * 1024 * 1024
const BUCKET = 'curriculums'

const txt = (v, n) => String(v ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n)
const largo = (v, n) => String(v ?? '').replace(/[<>]/g, '').trim().slice(0, n)
export function telefono(v) {
  let d = String(v || '').replace(/\D/g, '')
  if (d.length === 11 && d.startsWith('1')) d = d.slice(1)
  return d
}
/** "Mi Résumé 2026.PDF" → { nombre: "Mi-Resume-2026.pdf", ext: "pdf" }; null si el tipo no se acepta. */
export function archivoSeguro(nombre) {
  const limpio = String(nombre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const m = /^(.*)\.([A-Za-z0-9]{2,5})$/.exec(limpio)
  const ext = (m?.[2] || '').toLowerCase()
  if (!EXTENSIONES[ext]) return null
  const base = (m[1].replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'resume').slice(0, 60)
  return { nombre: `${base}.${ext}`, ext, tipo: EXTENSIONES[ext] }
}
const RUTA = /^[a-z0-9-]{3,40}\/[0-9a-f-]{36}\/[A-Za-z0-9.-]{3,70}$/

const TEXTOS = {
  es: { nombre: 'Escribe tu nombre completo', telefono: 'Escribe tu teléfono a 10 dígitos', correo: 'Ese correo no se ve bien', ciudad: 'Escribe la ciudad donde vives', experiencia: 'Elige tus años de experiencia', permiso: 'Marca la casilla para que podamos contactarte', cv: 'Sube tu currículum (résumé)', tipo: 'Sube tu currículum en PDF, Word o foto (JPG o PNG)', peso: 'El archivo pesa más de 10 MB', cerrada: 'Esta vacante ya cerró', falla: 'No pudimos guardar tu solicitud. Intenta otra vez en un momento.' },
  en: { nombre: 'Enter your full name', telefono: 'Enter your 10-digit phone number', correo: 'That email does not look right', ciudad: 'Enter the city where you live', experiencia: 'Choose your years of experience', permiso: 'Check the box so we can contact you', cv: 'Upload your résumé', tipo: 'Upload your résumé as PDF, Word or a photo (JPG or PNG)', peso: 'The file is larger than 10 MB', cerrada: 'This position is closed', falla: 'We could not save your application. Please try again in a moment.' },
}

export default async (req) => {
  if (req.method === 'GET') return json({ ok: true, vacantes: Object.fromEntries(Object.entries(VACANTES).map(([k, v]) => [k, v.abierta])) })
  if (req.method !== 'POST') return json({ ok: false, error: 'POST' }, 405)
  if (!process.env.SUPABASE_SERVICE_KEY) return json({ ok: false, error: 'Falta SUPABASE_SERVICE_KEY en Netlify' }, 503)
  const d = await req.json().catch(() => ({}))
  const T = TEXTOS[d.idioma === 'en' ? 'en' : 'es']
  if (d.sitio) return json({ ok: true }) // trampa para robots: un humano nunca llena ese campo
  const vacante = VACANTES[d.vacante] ? d.vacante : ''
  if (!vacante || !VACANTES[vacante].abierta) return json({ ok: false, error: T.cerrada }, 410)

  try {
    if (d.accion === 'subir') {
      const a = archivoSeguro(d.archivo)
      if (!a) return json({ ok: false, error: T.tipo }, 400)
      if (!(Number(d.tamano) > 0) || Number(d.tamano) > MAXIMO) return json({ ok: false, error: T.peso }, 400)
      const ruta = `${vacante}/${randomUUID()}/${a.nombre}`
      const firma = await sb(`/storage/v1/object/upload/sign/${BUCKET}/${ruta}`, { servicio: true, method: 'POST', body: {} })
      if (!firma?.url) throw new Error('sin permiso de subida')
      return json({ ok: true, ruta, tipo: a.tipo, subir: `${URL_SB()}/storage/v1${firma.url}` })
    }

    const nombre = txt(d.nombre, 80)
    const tel = telefono(d.telefono)
    const correo = txt(d.correo, 120).toLowerCase()
    const ciudad = txt(d.ciudad, 80)
    if (nombre.length < 3) return json({ ok: false, error: T.nombre, campo: 'nombre' }, 400)
    if (tel.length < 10 || tel.length > 15) return json({ ok: false, error: T.telefono, campo: 'telefono' }, 400)
    if (correo && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return json({ ok: false, error: T.correo, campo: 'correo' }, 400)
    if (ciudad.length < 2) return json({ ok: false, error: T.ciudad, campo: 'ciudad' }, 400)
    if (!EXPERIENCIA.includes(d.experiencia)) return json({ ok: false, error: T.experiencia, campo: 'experiencia' }, 400)
    if (d.permiso !== true) return json({ ok: false, error: T.permiso, campo: 'permiso' }, 400)
    const ruta = String(d.cv_ruta || '')
    if (!RUTA.test(ruta) || !ruta.startsWith(`${vacante}/`)) return json({ ok: false, error: T.cv, campo: 'cv' }, 400)

    const fila = {
      vacante,
      idioma: d.idioma === 'en' ? 'en' : 'es',
      nombre,
      telefono: tel,
      correo,
      ciudad,
      experiencia: d.experiencia,
      areas: (Array.isArray(d.areas) ? d.areas : []).filter((x) => AREAS.includes(x)).slice(0, AREAS.length),
      detalle: largo(d.detalle, 1500),
      lunes_a_sabado: d.lunes_a_sabado === true,
      inicio: txt(d.inicio, 120),
      contacto_pref: ['llamada', 'whatsapp', 'correo'].includes(d.contacto_pref) ? d.contacto_pref : 'llamada',
      contacto_idioma: ['es', 'en', 'ambos'].includes(d.contacto_idioma) ? d.contacto_idioma : d.idioma === 'en' ? 'en' : 'es',
      permiso_contacto: true,
      fuente: txt(d.fuente, 120),
      cv_ruta: ruta,
      cv_nombre: ruta.split('/').pop(),
      actualizado: new Date().toISOString(),
    }
    // Si la misma persona (mismo teléfono) vuelve a mandar la solicitud de la misma vacante, se actualiza:
    // no se duplica y no pierde su estatus ni las notas del entrevistador.
    await sb('/rest/v1/candidatos?on_conflict=vacante,telefono', { servicio: true, method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: fila })
    return json({ ok: true })
  } catch (err) {
    console.error('vacantes:', err.message)
    return json({ ok: false, error: T.falla }, 500)
  }
}
