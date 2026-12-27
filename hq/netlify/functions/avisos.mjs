// Notificaciones de la app de iPhone de NXUS HQ. Corre sola cada 5 minutos y manda:
//   · Tarea nueva → a quien se la asignaron (si no se la asignó solo).
//   · Prospecto nuevo → a Eduardo (admin).
//   · Cita de prospecto en ~30 min → a Eduardo y a quien lo atiende.
//   · Pendiente de Eduardo con hora → 15 min antes (hora de Nueva York, como Mis pendientes).
//   · Lunes a viernes 10:30 (hora de su sede) → a Eduardo, quién no ha marcado entrada.
// El aviso de prueba de "Mi cuenta" está en avisos-prueba.mjs. La llave de Apple: lib/apns.mjs.
import { aPersonas, apnsListo } from '../lib/apns.mjs'
import { sb } from '../lib/sb.mjs'

export const config = { schedule: '*/5 * * * *' }

const s = (path, o = {}) => sb(path, { servicio: true, ...o })

/** true la primera vez que se pide esta clave (así ningún aviso se repite). */
async function primeraVez(clave) {
  try {
    await s('/rest/v1/avisos_enviados', { method: 'POST', body: { clave }, prefer: 'return=minimal' })
    return true
  } catch {
    return false
  }
}

// --------------------------------------------------------------- horas

function partes(fecha, zona) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' })
      .formatToParts(fecha)
      .map((x) => [x.type, x.value]),
  )
  return { iso: `${p.year}-${p.month}-${p.day}`, hora: Number(p.hour), min: Number(p.minute), dia: p.weekday }
}
/** La hora UTC de una fecha y hora "de pared" en una zona (p. ej. 2026-12-25 14:30 en Nueva York). */
function enZona(iso, hhmm, zona) {
  const guess = new Date(`${iso}T${hhmm.slice(0, 5)}:00Z`)
  const p = partes(guess, zona)
  const visto = Date.UTC(...p.iso.split('-').map((n, i) => (i === 1 ? n - 1 : Number(n))), p.hora, p.min)
  return new Date(guess.getTime() - (visto - guess.getTime()))
}
const hhmm = (d, zona) => new Intl.DateTimeFormat('es-MX', { timeZone: zona, hour: 'numeric', minute: '2-digit' }).format(d)
const ZONA_EDUARDO = 'America/New_York'
const ZONA_SEDE = { usa: 'America/New_York', mexico: 'America/Mexico_City' }

// --------------------------------------------------------------- reglas

async function revisar() {
  const ahora = new Date()
  const hace = (min) => new Date(ahora.getTime() - min * 60000).toISOString()
  const en = (min) => new Date(ahora.getTime() + min * 60000).toISOString()
  const admins = (await s('/rest/v1/perfiles?rol=eq.admin&activo=is.true&select=id')).map((p) => p.id)
  let mandados = 0
  const avisar = async (clave, ids, aviso) => {
    if (!(await primeraVez(clave))) return
    await aPersonas(ids, aviso)
    mandados++
  }

  // Tareas nuevas asignadas a alguien más.
  const tareas = await s(`/rest/v1/tareas?creada=gte.${hace(30)}&asignado=not.is.null&estado=neq.hecha&select=id,titulo,asignado,creada_por`)
  for (const t of tareas) if (t.asignado !== t.creada_por) await avisar(`tarea:${t.id}`, [t.asignado], { titulo: 'Tarea nueva', texto: t.titulo, ruta: '#tareas' })

  // Prospectos nuevos.
  const pros = await s(`/rest/v1/prospectos?creado=gte.${hace(30)}&select=id,nombre,empresa`)
  for (const p of pros)
    await avisar(`pros:${p.id}`, admins, { titulo: 'Prospecto nuevo', texto: [p.nombre, p.empresa].filter(Boolean).join(' · ') || 'Alguien entró al portal', ruta: `#prospecto/${p.id}` })

  // Citas de prospectos en ~30 minutos.
  const citas = await s(`/rest/v1/prospectos?cita=gte.${en(20)}&cita=lte.${en(35)}&etapa=neq.perdido&select=id,nombre,empresa,cita,asignado`)
  for (const c of citas)
    await avisar(`cita:${c.id}:${c.cita}`, [...admins, c.asignado], {
      titulo: `Cita a las ${hhmm(new Date(c.cita), ZONA_EDUARDO)}`,
      texto: `${[c.nombre, c.empresa].filter(Boolean).join(' · ')} en 30 minutos`,
      ruta: `#prospecto/${c.id}`,
    })

  // Pendientes de Eduardo con hora: 15 minutos antes.
  const hoy = partes(ahora, ZONA_EDUARDO).iso
  const pend = await s(`/rest/v1/pendientes?estado=eq.pendiente&fecha=eq.${hoy}&hora=not.is.null&select=id,titulo,fecha,hora`)
  for (const p of pend) {
    const cuando = enZona(p.fecha, p.hora, ZONA_EDUARDO)
    const faltan = (cuando - ahora) / 60000
    if (faltan > 0 && faltan <= 20) await avisar(`pend:${p.id}:${p.fecha}:${p.hora}`, admins, { titulo: `A las ${hhmm(cuando, ZONA_EDUARDO)}`, texto: p.titulo, ruta: '#pendientes' })
  }

  // Lunes a viernes 10:30: quién no ha marcado entrada (cada quien según su sede).
  const equipo = await s('/rest/v1/perfiles?rol=eq.equipo&activo=is.true&select=id,nombre,sede')
  const faltan = []
  for (const [sede, zona] of Object.entries(ZONA_SEDE)) {
    const p = partes(ahora, zona)
    if (['Sat', 'Sun'].includes(p.dia) || p.hora !== 10 || p.min < 30) continue
    const gente = equipo.filter((x) => x.sede === sede)
    if (!gente.length) continue
    const desde = enZona(p.iso, '00:00', zona).toISOString()
    const marcaron = new Set((await s(`/rest/v1/jornadas?entrada=gte.${desde}&select=persona`)).map((j) => j.persona))
    const sin = gente.filter((x) => !marcaron.has(x.id))
    if (sin.length && (await primeraVez(`asistencia:${sede}:${p.iso}`))) faltan.push(...sin.map((x) => x.nombre || 'Alguien'))
  }
  if (faltan.length) {
    await aPersonas(admins, { titulo: faltan.length === 1 ? '1 persona sin marcar entrada' : `${faltan.length} personas sin marcar entrada`, texto: faltan.join(', '), ruta: '#nomina' })
    mandados++
  }

  // Limpieza: lo enviado hace más de 30 días.
  if (ahora.getUTCMinutes() < 5 && ahora.getUTCHours() === 8) await s(`/rest/v1/avisos_enviados?enviado=lt.${hace(60 * 24 * 30)}`, { method: 'DELETE' }).catch(() => {})
  return mandados
}

export default async () => {
  if (!apnsListo()) return new Response('sin llave de Apple')
  try {
    return new Response(`ok ${await revisar()}`)
  } catch (err) {
    console.log('avisos:', err.message)
    return new Response('error', { status: 500 })
  }
}
