// Los datos de verdad, en Supabase. Las reglas de quién ve y toca qué las
// cuida la base de datos (supabase/esquema.sql); si algo no se permite, aquí
// solo llega el error y se le enseña a la persona en palabras.

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/+esm'
import { claveReal, correoDeUsuario, normalizarUsuario } from './acceso.js'

const BUCKET = 'archivos'

/** Un nombre de archivo que el almacenamiento acepta (sin acentos ni signos raros). */
function nombreSeguro(nombre) {
  const limpio = String(nombre)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  return limpio.slice(-120) || 'archivo'
}

/** Los errores de la base de datos, en palabras. */
function claro(error) {
  const m = error?.message || String(error)
  if (/Invalid login credentials/i.test(m)) return new Error('Usuario o contraseña incorrectos')
  if (/rate limit|too many/i.test(m)) return new Error('Demasiados intentos. Espera unos minutos y vuelve a intentar.')
  if (/row-level security|violates row-level|permission denied/i.test(m)) return new Error('No tienes permiso para hacer eso')
  if (/duplicate key.*carpetas/i.test(m)) return new Error('Ya hay una carpeta con ese nombre aquí')
  if (/carpetas.*foreign key|violates foreign key constraint .*carpeta/i.test(m)) return new Error('Solo se borran carpetas vacías')
  if (/exceeded the maximum allowed size|Payload too large|413/i.test(m)) return new Error('El archivo es muy pesado (máximo 50 MB)')
  if (/should be different from the old password/i.test(m)) return new Error('Esa es la misma contraseña que ya tenías. Escribe otra.')
  if (/Password should be at least|weak password|weak_password/i.test(m)) return new Error('El sistema no aceptó esa contraseña. Prueba con otra.')
  if (/reauthenticat/i.test(m)) return new Error('Por seguridad, sal y vuelve a entrar antes de cambiar tu contraseña.')
  if (/Could not find the .* column|schema cache|does not exist/i.test(m)) return new Error('Falta actualizar la base de datos: corre el esquema en Supabase (SQL Editor) y vuelve a intentar.')
  if (/Failed to fetch|NetworkError/i.test(m)) return new Error('Sin conexión. Revisa tu internet e intenta otra vez.')
  return new Error(m)
}
const ok = ({ data, error }) => {
  if (error) throw claro(error)
  return data
}

// "Ver como" (solo Eduardo): la sesión de la otra persona vive solo en esa
// pestaña (sessionStorage, con otro nombre), nunca pisa la suya, y en ese modo
// la página solo lee: todo lo que guardaría algo se detiene antes de salir.
const LECTURA = new Set(['sesion', 'empresas', 'gente', 'clientes', 'tareas', 'carpetas', 'biblioteca', 'catalogos', 'leads', 'plan', 'fiesta', 'fiestaEmpresas', 'anuncios', 'webLeads', 'contenidos', 'url', 'usuarios', 'bitacora', 'enlaces', 'mapaAbuelito', 'mapaPuntos', 'piezas', 'urlPieza', 'pedidosContenido', 'ranking', 'usos', 'mesasFiesta', 'etiquetas', 'claveGrupoEtiquetas', 'impresionEtiqueta', 'cerebroEtiquetas', 'salir'])
const SIN_EFECTO = new Set(['anotar', 'anotarUso', 'anotarEntrada'])
const SIN_ULTRON = new Set(['ultron', 'ultronVivo', 'transcribir'])
export const CLAVE_VER_COMO = 'crm-ver-como'

export function crearSupabase({ url, anon }, { verComo = null } = {}) {
  const sb = createClient(
    url,
    anon,
    verComo
      ? { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: CLAVE_VER_COMO, storage: window.sessionStorage } }
      : { auth: { persistSession: true, autoRefreshToken: true } },
  )
  let yo = null
  let listo = !verComo?.access_token

  async function miPerfil() {
    const { data } = await sb.auth.getUser()
    if (!data?.user) return null
    const p = ok(await sb.from('perfiles').select('*').eq('id', data.user.id).maybeSingle())
    if (!p || !p.activo) {
      await sb.auth.signOut()
      throw new Error('Tu acceso está apagado. Pídeselo a tu administrador.')
    }
    yo = p
    return p
  }

  async function subir(carpeta, file) {
    const ruta = `${carpeta}/${crypto.randomUUID()}-${nombreSeguro(file.name)}`
    ok(await sb.storage.from(BUCKET).upload(ruta, file, { contentType: file.type || 'application/octet-stream', upsert: false }))
    return { ruta, tamano: file.size, tipo_mime: file.type || '' }
  }

  /** Borra del almacenamiento los archivos que ya ninguna ficha usa. */
  async function limpiar(rutas) {
    for (const ruta of new Set(rutas)) {
      const otros = await sb.from('archivos').select('id').eq('ruta', ruta).limit(1)
      if (!otros.error && !otros.data.length) await sb.storage.from(BUCKET).remove([ruta])
    }
  }

  async function token() {
    const { data } = await sb.auth.getSession()
    if (!data?.session) throw new Error('Tu sesión se cerró. Vuelve a entrar.')
    return data.session.access_token
  }

  async function funcion(nombre, cuerpo) {
    const res = await fetch(`/.netlify/functions/${nombre}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${await token()}` },
      body: JSON.stringify(cuerpo),
    })
    const r = await res.json().catch(() => ({}))
    if (!res.ok || r.ok === false) throw new Error(r.error || 'No se pudo')
    return r
  }

  const api = {
    async sesion() {
      if (!listo) {
        ok(await sb.auth.setSession({ access_token: verComo.access_token, refresh_token: verComo.refresh_token }))
        listo = true
      }
      return miPerfil()
    },
    // Se entra con el usuario ("senen"); el admin también con su correo.
    // Primero con la contraseña como se guarda ahora; si no, como se guardaba
    // antes (cuentas creadas antes de los usuarios por nombre).
    async entrar(quien, clave) {
      quien = String(quien || '').trim()
      const email = quien.includes('@') ? quien.toLowerCase() : correoDeUsuario(normalizarUsuario(quien))
      let r = await sb.auth.signInWithPassword({ email, password: claveReal(clave) })
      const tal = String(clave ?? '')
      if (r.error && /Invalid login credentials/i.test(r.error.message) && tal.length >= 6) r = await sb.auth.signInWithPassword({ email, password: tal })
      ok(r)
      return miPerfil()
    },
    async salir() {
      await sb.auth.signOut()
      yo = null
    },
    async empresas() {
      return ok(await sb.from('empresas').select('*').order('orden'))
    },
    // Nombre y papel de cada persona (función personas() del esquema). Sin el esquema nuevo, lo que se pueda.
    async gente() {
      const r = await sb.rpc('personas')
      if (r.error) return null
      return r.data ?? []
    },
    async clientes() {
      return ok(await sb.from('perfiles').select('id, nombre, activo').eq('rol', 'cliente').order('nombre'))
    },
    async tareas() {
      const [tareas, correcciones, archivos, notas] = await Promise.all([
        sb.from('tareas').select('*').order('pedida', { ascending: false }).limit(5000).then(ok),
        sb.from('correcciones').select('*').limit(10000).then(ok),
        sb.from('archivos').select('*').in('tipo', ['referencia', 'entrega']).limit(20000).then(ok),
        sb.from('notas').select('*').order('creada').limit(20000).then(ok),
      ])
      return tareas.map((t) => ({
        ...t,
        correcciones: correcciones.filter((c) => c.tarea_id === t.id),
        archivos: archivos.filter((a) => a.tarea_id === t.id),
        notas: notas.filter((n) => n.tarea_id === t.id),
      }))
    },
    // Una tarea nunca se registra dos veces: cada formulario trae su "clave" y,
    // si el mismo envío llega otra vez (doble toque, mala señal), se usa la que ya
    // existe. Los archivos que ya subieron no se vuelven a subir. Si un archivo
    // falla, la tarea ya quedó: el error lo dice (err.tarea) para no reintentarla.
    async pedir({ cliente_id, empresa_id, titulo, descripcion, urgente, archivos, clave = null }) {
      if (!empresa_id) throw new Error('Elige la empresa')
      if (!titulo) throw new Error('Escribe qué necesitas')
      let t = null
      if (clave) {
        const ya = await sb.from('tareas').select('*').eq('clave_envio', clave).maybeSingle()
        if (!ya.error && ya.data) t = ya.data
      }
      if (!t) {
        const r = await sb.from('tareas').insert({ cliente_id, empresa_id, titulo, descripcion, urgente, ...(clave ? { clave_envio: clave } : {}) }).select().single()
        if (r.error && /clave_envio/.test(r.error.message) && /column/i.test(r.error.message)) {
          // Sin el bloque nuevo de la base de datos: como antes.
          t = ok(await sb.from('tareas').insert({ cliente_id, empresa_id, titulo, descripcion, urgente }).select().single())
        } else if (r.error && /tareas_clave_envio|duplicate key/i.test(r.error.message) && clave) {
          t = ok(await sb.from('tareas').select('*').eq('clave_envio', clave).single())
        } else if (r.error && /TAREA_REPETIDA:(\d+)/.test(r.error.message)) {
          const folio = r.error.message.match(/TAREA_REPETIDA:(\d+)/)[1]
          throw Object.assign(new Error(`Esa tarea ya se registró hace un momento (#${folio}). No se duplicó.`), { repetida: Number(folio) })
        } else t = ok(r)
      }
      const yaSubidos = new Set(ok(await sb.from('archivos').select('nombre').eq('tarea_id', t.id).eq('tipo', 'referencia')).map((a) => a.nombre))
      const fallaron = []
      for (const f of archivos ?? []) {
        if (yaSubidos.has(f.name)) continue
        try {
          const s = await subir(`ref/${yo.id}/${t.id}`, f)
          ok(await sb.from('archivos').insert({ tipo: 'referencia', empresa_id, tarea_id: t.id, nombre: f.name, ...s }))
        } catch (err) {
          fallaron.push(`${f.name} (${claro(err).message})`)
        }
      }
      if (fallaron.length) throw Object.assign(new Error(`La tarea #${t.folio} sí quedó registrada, pero no se subió: ${fallaron.join(', ')}. Ábrela y agrégalo con “+ Agregar instrucciones o archivos”.`), { tarea: t })
      return t
    },
    async agregarNota(tarea, texto, archivos = []) {
      if (!texto && !archivos.length) throw new Error('Escribe las instrucciones nuevas o adjunta un archivo')
      const n = ok(await sb.from('notas').insert({ tarea_id: tarea.id, texto }).select().single())
      for (const f of archivos) {
        const s = await subir(`ref/${yo.id}/${tarea.id}`, f)
        ok(await sb.from('archivos').insert({ tipo: 'referencia', empresa_id: tarea.empresa_id, tarea_id: tarea.id, nota_id: n.id, nombre: f.name, ...s }))
      }
    },
    async borrarTarea(t) {
      const rutas = t.archivos.map((a) => a.ruta)
      ok(await sb.from('tareas').delete().eq('id', t.id))
      await limpiar(rutas)
    },
    async borrarCorreccion(c, archivos) {
      ok(await sb.from('correcciones').delete().eq('id', c.id))
      await limpiar(archivos.map((a) => a.ruta))
    },
    async borrarNota(n, archivos) {
      ok(await sb.from('notas').delete().eq('id', n.id))
      await limpiar(archivos.map((a) => a.ruta))
    },
    async cambiarTarea(id, cambios) {
      ok(await sb.from('tareas').update(cambios).eq('id', id))
    },
    async subirEntrega(tarea, correccion_id, file) {
      const s = await subir(`tareas/${tarea.id}`, file)
      ok(await sb.from('archivos').insert({ tipo: 'entrega', empresa_id: tarea.empresa_id, tarea_id: tarea.id, correccion_id, nombre: file.name, ...s }))
    },
    async corregir(tarea_id, instrucciones) {
      if (!instrucciones) throw new Error('Escribe qué hay que corregir')
      ok(await sb.from('correcciones').insert({ tarea_id, instrucciones, n: 0 }))
    },
    async cambiarCorreccion(id, cambios) {
      ok(await sb.from('correcciones').update(cambios).eq('id', id))
    },
    async aprobar(tarea_id) {
      ok(await sb.rpc('aprobar', { p_tarea: tarea_id }))
    },
    async carpetas() {
      return ok(await sb.from('carpetas').select('*').limit(10000))
    },
    async crearCarpeta({ empresa_id, padre_id, nombre }) {
      ok(await sb.from('carpetas').insert({ empresa_id, padre_id: padre_id ?? null, nombre }))
    },
    async renombrarCarpeta(id, nombre) {
      ok(await sb.from('carpetas').update({ nombre }).eq('id', id))
    },
    async borrarCarpeta(id) {
      ok(await sb.from('carpetas').delete().eq('id', id))
    },
    async biblioteca() {
      return ok(await sb.from('archivos').select('*').eq('tipo', 'biblioteca').limit(20000))
    },
    async subirBiblioteca({ empresa_id, carpeta_id, file, anterior_id }) {
      const s = await subir(`biblioteca/${empresa_id}`, file)
      ok(await sb.from('archivos').insert({ tipo: 'biblioteca', empresa_id, carpeta_id: carpeta_id ?? null, anterior_id: anterior_id ?? null, nombre: file.name, ...s }))
    },
    async cambiarArchivo(id, cambios) {
      ok(await sb.from('archivos').update(cambios).eq('id', id))
    },
    async guardarEnBiblioteca(a, { carpeta_id, nombre, empresa_id }) {
      ok(await sb.from('archivos').insert({ tipo: 'biblioteca', empresa_id, carpeta_id, nombre, ruta: a.ruta, tamano: a.tamano, tipo_mime: a.tipo_mime }))
    },
    async borrarArchivo(a) {
      ok(await sb.from('archivos').delete().eq('id', a.id))
      // El archivo de verdad solo se borra si ya nadie lo usa (una entrega
      // guardada en la biblioteca comparte el mismo archivo).
      await limpiar([a.ruta])
    },
    async catalogos() {
      return ok(await sb.from('archivos').select('*').eq('tipo', 'catalogo').limit(5000))
    },
    // Leads de Mi Semago (los llama Ana Sofi; los candados: esquema.sql, "leads").
    async leads() {
      const r = await sb.from('leads').select('*, leads_notas(*)').order('creado', { ascending: false }).limit(2000)
      if (r.error && /leads|schema cache|does not exist|PGRST205|42P01/i.test(`${r.error.code} ${r.error.message}`)) return []
      return ok(r)
    },
    async notaLead(lead_id, texto) {
      ok(await sb.from('leads_notas').insert({ lead_id, texto: String(texto || '').trim() }))
    },
    async etapaLead(id, etapa) {
      const filas = ok(await sb.from('leads').update({ etapa }).eq('id', id).select('id'))
      if (!filas.length) throw new Error('Solo el administrador principal cambia la etapa')
    },
    // El dueño registra a mano un Meet que ya creó en su calendario.
    async meetLead(id, inicio, link) {
      const filas = ok(await sb.from('leads').update({ etapa: 'meet', meet_inicio: inicio, meet_link: link || '' }).eq('id', id).select('id'))
      if (!filas.length) throw new Error('Solo el administrador principal registra el Meet')
      await sb.from('leads_notas').insert({ lead_id: id, texto: `Videollamada registrada a mano para el ${new Date(inicio).toLocaleString('es-MX', { timeZone: 'America/New_York', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })} (hora del Este).` })
    },
    async borrarLead(id) {
      const filas = ok(await sb.from('leads').delete().eq('id', id).select('id'))
      if (!filas.length) throw new Error('Solo el administrador principal borra leads')
    },
    // Lo que se espera cada mes en la parrilla (los candados: esquema.sql, "plan").
    async plan() {
      const r = await sb.from('plan').select('*').order('orden').order('creado').limit(5000)
      // Si todavía no corren el esquema nuevo, la parrilla funciona igual (sin plan).
      if (r.error && /plan|schema cache|does not exist|PGRST205|42P01/i.test(`${r.error.code} ${r.error.message}`)) return []
      return ok(r)
    },
    async pedirExtra({ marca, nombre, cantidad, detalle = '', desde }) {
      ok(await sb.from('plan').insert({ marca, fijo: false, nombre: String(nombre || '').trim(), detalle: String(detalle || '').trim(), cantidad: Math.max(1, Number(cantidad) || 1), desde }))
    },
    async guardarFijo({ clave = null, marca, nombre, cantidad, detalle = '' }) {
      ok(await sb.rpc('plan_fijo_guardar', { p_clave: clave, p_marca: marca, p_nombre: String(nombre || '').trim(), p_cantidad: Number(cantidad), p_detalle: detalle }))
    },
    async quitarFijo(clave) {
      ok(await sb.rpc('plan_fijo_quitar', { p_clave: clave }))
    },
    async borrarExtra(id) {
      const [x] = ok(await sb.from('plan').select('clave').eq('id', id).eq('fijo', false))
      if (!x) throw new Error('Ese extra ya no está')
      ok(await sb.from('contenidos').update({ plan_clave: null }).eq('plan_clave', x.clave))
      const borrados = ok(await sb.from('plan').delete().eq('id', id).select('id'))
      if (!borrados.length) throw new Error('No tienes permiso para hacer eso')
    },
    // La fiesta de empleados: confirman desde /fiesta (función de Netlify); aquí solo se ve y el admin borra.
    async fiesta() {
      return ok(await sb.from('fiesta_asistentes').select('*').order('actualizada', { ascending: false }).limit(5000))
    },
    // Las empresas de la fiesta (se agregan a mano). Sin el esquema nuevo: null.
    async fiestaEmpresas() {
      const r = await sb.from('fiesta_empresas').select('nombre, orden').order('orden').order('nombre')
      return r.error ? null : r.data.map((x) => x.nombre)
    },
    async agregarEmpresaFiesta(nombre) {
      ok(await sb.from('fiesta_empresas').insert({ nombre }))
    },
    async agregarInvitado({ nombre, telefono, empresa }) {
      ok(await sb.from('fiesta_asistentes').insert({ nombre, telefono: telefono || null, empresa }))
    },
    async borrarInvitado(id) {
      ok(await sb.from('fiesta_asistentes').delete().eq('id', id))
    },
    async editarInvitado(id, { nombre, telefono, empresa }) {
      const filas = ok(await sb.from('fiesta_asistentes').update({ nombre, telefono: telefono || null, empresa }).eq('id', id).select('id'))
      if (!filas.length) throw new Error('No tienes permiso para hacer eso')
    },
    // Candidatos a vacantes (formulario público /vacantes). Los candados están en esquema.sql.
    async candidatos() {
      return ok(await sb.from('candidatos').select('*').order('creado', { ascending: false }).limit(2000))
    },
    async cambiarCandidato(id, cambios) {
      const filas = ok(await sb.from('candidatos').update(cambios).eq('id', id).select('id'))
      if (!filas.length) throw new Error('No tienes permiso para cambiar candidatos')
    },
    async urlCurriculum(c, descargar) {
      const r = ok(await sb.storage.from('curriculums').createSignedUrl(c.cv_ruta, 3600, descargar ? { download: c.cv_nombre || true } : undefined))
      return r.signedUrl
    },
    async borrarCandidato(c) {
      const filas = ok(await sb.from('candidatos').delete().eq('id', c.id).select('id'))
      if (!filas.length) throw new Error('Solo el administrador principal borra candidatos')
      if (c.cv_ruta) await sb.storage.from('curriculums').remove([c.cv_ruta])
    },
    // Anuncios de Mi Semago: Meta (solo lectura) + fotos semanales + lo aprendido. Solo el creador del sistema.
    async anuncios() {
      return funcion('anuncios', {})
    },
    // Website leads: llegan del formulario de misemago.com (función de Netlify "leads").
    async webLeads() {
      return ok(await sb.from('website_leads').select('*').order('creada', { ascending: false }).limit(5000))
    },
    async cambiarWebLead(id, cambios) {
      const filas = ok(await sb.from('website_leads').update(cambios).eq('id', id).select('id'))
      if (!filas.length) throw new Error('No tienes permiso para hacer eso')
    },
    async borrarWebLead(id) {
      ok(await sb.from('website_leads').delete().eq('id', id))
    },
    // La parrilla de contenidos de las vendedoras (los candados: supabase/esquema.sql).
    async contenidos() {
      return ok(await sb.from('contenidos').select('*, archivos(*)').order('fecha').order('hora', { nullsFirst: true }).limit(5000))
    },
    async guardarContenido({ id, ...c }) {
      if (id) return ok(await sb.from('contenidos').update(c).eq('id', id).select().single())
      return ok(await sb.from('contenidos').insert(c).select().single())
    },
    async borrarContenido(id) {
      const material = ok(await sb.from('archivos').select('ruta').eq('contenido_id', id))
      ok(await sb.from('contenidos').delete().eq('id', id))
      await limpiar(material.map((a) => a.ruta))
    },
    // Una imagen o un video para un contenido de la parrilla.
    async subirMaterial(contenido, file) {
      const s = await subir(`contenidos/${contenido.empresa_id}`, file)
      ok(await sb.from('archivos').insert({ tipo: 'contenido', contenido_id: contenido.id, empresa_id: contenido.empresa_id, nombre: file.name, ...s }))
    },
    async subirCatalogo({ empresa_id, file, anterior_id }) {
      const s = await subir(`catalogos/${empresa_id}`, file)
      ok(await sb.from('archivos').insert({ tipo: 'catalogo', empresa_id, anterior_id: anterior_id ?? null, nombre: file.name, ...s }))
    },
    async url(a, { descargar = false } = {}) {
      const r = ok(await sb.storage.from(BUCKET).createSignedUrl(a.ruta, 3600, descargar ? { download: a.nombre } : undefined))
      return r.signedUrl
    },
    async correo(a) {
      return funcion('correo', { archivo: a.id })
    },
    // Una frase de voz → texto (ElevenLabs Scribe, en la función "oido" de Netlify).
    async transcribir(blob) {
      const res = await fetch('/.netlify/functions/oido', { method: 'POST', headers: { 'content-type': blob.type || 'audio/webm', authorization: `Bearer ${await token()}` }, body: blob })
      const r = await res.json().catch(() => ({}))
      if (!res.ok || r.ok === false) throw new Error(r.error || 'No te pude oír')
      return r.texto ?? ''
    },
    // Ultron en vivo: el permiso de un solo uso para hablar con su agente de ElevenLabs.
    async ultronVivo() {
      return funcion('ultron-vivo', {})
    },
    async correoVarios(ids) {
      return funcion('correo', { archivos: ids })
    },
    anotar(accion, id) {
      sb.rpc('anotar', { p_accion: accion, p_archivo: id }).then(
        () => {},
        () => {},
      )
    },
    async usuarios() {
      return ok(await sb.from('perfiles').select('*').order('nombre'))
    },
    // Las tres regresan { para, enviado, aviso }: a quién y si salió el correo de acceso.
    async crearUsuario(datos) {
      return funcion('usuarios', { accion: 'crear', ...datos })
    },
    async cambiarUsuario(id, datos) {
      const filas = ok(await sb.from('perfiles').update(datos).eq('id', id).select('id'))
      if (!filas.length) throw new Error('No tienes permiso para hacer eso')
    },
    async cambiarClave(id, clave, mandar = true) {
      return funcion('usuarios', { accion: 'clave', id, clave, mandar })
    },
    // { borrado: true } si se borró de verdad; false si tenía historial y solo se le cerró la cuenta.
    async eliminarUsuario(id) {
      return funcion('usuarios', { accion: 'eliminar', id })
    },
    async cambiarAcceso(id, { usuario, correo, clave, mandar = true }) {
      return funcion('usuarios', { accion: 'acceso', id, usuario, correo, clave, mandar })
    },
    // Mi propia contraseña: la cambia la persona con su sesión.
    async cambiarMiClave(clave) {
      ok(await sb.auth.updateUser({ password: claveReal(clave) }))
      ok(await sb.rpc('ya_cambie_mi_clave'))
      if (yo) yo.clave_temporal = false
    },
    async cambiarEmpresa(id, cambios) {
      ok(await sb.from('empresas').update(cambios).eq('id', id))
    },
    // Ultron: la pregunta va a su buzón; él (en su computadora) contesta ahí.
    // El texto llega primero; su voz (ElevenLabs) unos segundos después: se sigue
    // esperando aparte y llega por onVoz, sin detener la respuesta.
    async ultron(texto, canal = 'crm', { onVoz } = {}) {
      const m = ok(await sb.from('ultron_mensajes').insert({ canal, pregunta: texto, persona: yo.id }).select('id').single())
      const firmar = async (ruta) => (await sb.storage.from('ultron').createSignedUrl(ruta, 3600)).data?.signedUrl ?? null
      const hasta = Date.now() + 120_000
      while (Date.now() < hasta) {
        await new Promise((r) => setTimeout(r, 700))
        const r = ok(await sb.from('ultron_mensajes').select('estado, respuesta, acciones, voz').eq('id', m.id).single())
        if (r.estado === 'listo' || r.estado === 'error') {
          if (r.voz) return { texto: r.respuesta || 'Listo.', acciones: r.acciones ?? [], voz: await firmar(r.voz) }
          if (onVoz && r.estado === 'listo') {
            ;(async () => {
              const fin = Date.now() + 25_000
              while (Date.now() < fin) {
                await new Promise((x) => setTimeout(x, 600))
                const v = await sb.from('ultron_mensajes').select('voz').eq('id', m.id).single()
                if (v.data?.voz) return onVoz(await firmar(v.data.voz))
              }
              onVoz(null)
            })()
          }
          return { texto: r.respuesta || 'Listo.', acciones: r.acciones ?? [], voz: null, vozLuego: Boolean(onVoz && r.estado === 'listo') }
        }
      }
      return { texto: 'Ultron está dormido en este momento (su computadora no responde). Intenta en un rato.', acciones: [] }
    },
    async bitacora() {
      return ok(await sb.from('bitacora').select('*').order('cuando', { ascending: false }).limit(300))
    },

    // -- la puerta a todo ---------------------------------------------------
    async enlaces() {
      const r = await sb.from('enlaces').select('clave, url')
      if (r.error) return {}
      return Object.fromEntries(r.data.map((x) => [x.clave, x.url]))
    },
    async guardarEnlace(clave, url) {
      const filas = ok(await sb.from('enlaces').update({ url, actualizado: new Date().toISOString() }).eq('clave', clave).select('clave'))
      if (!filas.length) throw new Error('No tienes permiso para hacer eso')
    },
    // Abuelito GO o el Inventario, ya con la sesión puesta: { url }.
    async pase(sistema, ruta = '/') {
      return funcion('pase', { sistema, ruta })
    },
    async mapaAbuelito() {
      return funcion('mapa', {})
    },
    async mapaPuntos() {
      const r = await sb.from('mapa_puntos').select('*').order('nombre')
      return r.error ? [] : r.data
    },
    async agregarPunto(p) {
      return ok(await sb.from('mapa_puntos').insert(p).select().single())
    },
    async borrarPunto(id) {
      ok(await sb.from('mapa_puntos').delete().eq('id', id))
    },
    async piezas() {
      const [piezas, archivos] = await Promise.all([
        sb.from('piezas').select('*').order('creada', { ascending: false }).limit(2000),
        sb.from('piezas_archivos').select('*').limit(5000),
      ])
      if (piezas.error) return []
      const arch = archivos.error ? [] : archivos.data
      return piezas.data.map((x) => ({ ...x, archivos: arch.filter((a) => a.pieza_id === x.id) }))
    },
    async subirPieza({ archivos = [], ...p }) {
      const pieza = ok(await sb.from('piezas').insert(p).select().single())
      for (const f of archivos) {
        const ruta = `${pieza.id}/${crypto.randomUUID()}-${nombreSeguro(f.name)}`
        ok(await sb.storage.from('piezas').upload(ruta, f, { contentType: f.type || 'application/octet-stream', upsert: false }))
        ok(await sb.from('piezas_archivos').insert({ pieza_id: pieza.id, ruta, nombre: f.name, tipo_mime: f.type || '', tamano: f.size }))
      }
      return pieza
    },
    async cambiarPieza(id, cambios) {
      const filas = ok(await sb.from('piezas').update(cambios).eq('id', id).select('id'))
      if (!filas.length) throw new Error('No tienes permiso para hacer eso')
    },
    async borrarPieza(x) {
      ok(await sb.from('piezas').delete().eq('id', x.id))
      const rutas = (x.archivos ?? []).map((a) => a.ruta)
      if (rutas.length) await sb.storage.from('piezas').remove(rutas)
    },
    async urlPieza(a, { descargar = false } = {}) {
      const r = ok(await sb.storage.from('piezas').createSignedUrl(a.ruta, 3600, descargar ? { download: a.nombre } : undefined))
      return r.signedUrl
    },
    anotarUso(pieza_id, accion) {
      sb.from('pieza_usos').insert({ pieza_id, accion }).then(
        () => {},
        () => {},
      )
    },
    anotarEntrada() {
      sb.from('entradas').insert({}).then(
        () => {},
        () => {},
      )
    },
    async pedidosContenido() {
      const r = await sb.from('pedidos_contenido').select('*').order('creado', { ascending: false }).limit(1000)
      return r.error ? [] : r.data
    },
    async pedirContenido({ empresa_id = null, tipo, que, para_cuando }) {
      if (String(que || '').trim().length < 3) throw new Error('Escribe qué necesitas')
      return ok(await sb.from('pedidos_contenido').insert({ empresa_id, tipo, que: que.trim(), para_cuando: String(para_cuando || '').trim() }).select().single())
    },
    async moverPedido(id, cambios) {
      const filas = ok(await sb.from('pedidos_contenido').update(cambios).eq('id', id).select('id'))
      if (!filas.length) throw new Error('No tienes permiso para hacer eso')
    },
    async ranking() {
      const r = await sb.rpc('vendedoras_ranking')
      return r.error ? [] : r.data
    },
    async usos() {
      const r = await sb.from('pieza_usos').select('*').order('cuando', { ascending: false }).limit(500)
      return r.error ? [] : r.data
    },
    // Fiesta → Mesas: el acomodo guardado (null si falta el bloque de la base de datos).
    async mesasFiesta() {
      const [aj, nombres, asientos] = await Promise.all([
        sb.from('fiesta_ajustes').select('mesas, sillas').eq('id', 1).maybeSingle(),
        sb.from('fiesta_mesas').select('numero, nombre'),
        sb.from('fiesta_asientos').select('asistente_id, mesa, actualizado'),
      ])
      if (aj.error || nombres.error || asientos.error) return null
      return { mesas: aj.data?.mesas ?? 17, sillas: aj.data?.sillas ?? 8, nombres: Object.fromEntries(nombres.data.map((x) => [x.numero, x.nombre])), fijos: Object.fromEntries(asientos.data.map((x) => [x.asistente_id, x.mesa])) }
    },
    // Fija a varias personas en su mesa (mesa null = que el sistema la acomode).
    async fijarMesas(lista) {
      const poner = lista.filter((x) => x.mesa)
      const quitar = lista.filter((x) => !x.mesa).map((x) => x.asistente_id)
      if (poner.length) ok(await sb.from('fiesta_asientos').upsert(poner.map((x) => ({ asistente_id: x.asistente_id, mesa: x.mesa }))))
      if (quitar.length) ok(await sb.from('fiesta_asientos').delete().in('asistente_id', quitar))
    },
    async quitarTodasLasMesas() {
      ok(await sb.from('fiesta_asientos').delete().gte('mesa', 1))
    },
    async ajustesMesas({ mesas, sillas }) {
      const filas = ok(await sb.from('fiesta_ajustes').update({ mesas, sillas, actualizado: new Date().toISOString() }).eq('id', 1).select('id'))
      if (!filas.length) throw new Error('No tienes permiso para hacer eso')
    },
    async nombrarMesa(numero, nombre) {
      ok(await sb.from('fiesta_mesas').upsert({ numero, nombre: String(nombre || '').trim().slice(0, 40) }))
    },
    // 🏷️ Etiquetas Zebra: una fila por empresa con su set completo (el cerebro las sube).
    async etiquetas() {
      return ok(await sb.from('etiquetas_sets').select('id, nombre, tipo, datos, version, actualizado, quien, origen, borrado').limit(500))
    },
    // Guarda una empresa nueva (set = null) o los cambios de una (solo si nadie la cambió mientras).
    async guardarEtiquetas(set, datos, que = '') {
      if (!set) return ok(await sb.from('etiquetas_sets').insert({ id: datos.id, nombre: datos.nombre, tipo: datos.tipo, datos, que }).select('id, version').single())
      const filas = ok(await sb.from('etiquetas_sets').update({ datos, que }).eq('id', set.id).eq('version', set.version).select('id, version'))
      if (!filas.length) throw new Error('Alguien más cambió esta empresa hace un momento. Toca ↻ Actualizar y vuelve a intentarlo.')
      return filas[0]
    },
    // 🔢 UPCs Generator: el registro de UPC por empresa y la numeración de cada una.
    async upcs() {
      const [upcs, empresas] = await Promise.all([sb.from('upcs').select('upc, set_id, nombre, code, origen, anulado, quien, creado, cambiado, cambio_quien').order('upc').limit(5000), sb.from('upc_empresas').select('set_id, prefijo, siguiente, paso, interno')])
      return { upcs: ok(upcs), empresas: ok(empresas) }
    },
    async generarUpc(set_id, nombre, code = '') {
      return ok(await sb.rpc('generar_upc', { p_set: set_id, p_nombre: nombre, p_code: code }))
    },
    async guardarUpcEmpresa(set_id, { prefijo, siguiente, paso, interno }) {
      ok(await sb.from('upc_empresas').upsert({ set_id, prefijo, siguiente, paso, interno: Boolean(interno) }))
    },
    async cambiarUpc(upc, cambios) {
      const filas = ok(await sb.from('upcs').update(cambios).eq('upc', upc).select('upc'))
      if (!filas.length) throw new Error('No tienes permiso para cambiar un UPC')
    },
    // Las personas del Inventario Mi Semago (solo admin): lista, alta, código, permisos.
    async inventarioPersonas(cuerpo) {
      return funcion('inventario-personas', cuerpo)
    },
    // Trae la copia guardada de las etiquetas (solo admin; solo las empresas que falten).
    async cargarEtiquetas() {
      return funcion('etiquetas-cargar', {})
    },
    // 🖨️ Imprimir: el pedido lo atiende el cerebro (lo manda a la computadora de la Zebra).
    async imprimirEtiqueta({ set_id, code, cantidad, fecha, logo = '', por = 'boton' }) {
      return ok(await sb.from('etiquetas_impresiones').insert({ set_id, code, cantidad, fecha, logo: logo || '', por }).select('id, estado, nota').single())
    },
    async impresionEtiqueta(id) {
      return ok(await sb.from('etiquetas_impresiones').select('id, estado, nota').eq('id', id).single())
    },
    // Cuándo se vio al cerebro por última vez (si está, se puede imprimir).
    async cerebroEtiquetas() {
      const { data } = await sb.from('etiquetas_estado').select('cerebro').eq('id', 1).maybeSingle()
      return data?.cerebro ?? null
    },
    async claveGrupoEtiquetas() {
      const { clave, web } = ok(await sb.from('etiquetas_grupo').select('clave, web').eq('id', 1).single())
      // Ana Sofi arma el link con esta dirección: se guarda cuando el admin lo ve.
      if (web !== location.origin) await sb.from('etiquetas_grupo').update({ web: location.origin }).eq('id', 1)
      return clave
    },
    async cambiarClaveGrupoEtiquetas() {
      const bytes = crypto.getRandomValues(new Uint8Array(24))
      const clave = [...bytes].map((x) => x.toString(16).padStart(2, '0')).join('')
      const filas = ok(await sb.from('etiquetas_grupo').update({ clave, actualizado: new Date().toISOString() }).eq('id', 1).select('id'))
      if (!filas.length) throw new Error('No tienes permiso para hacer eso')
    },
    // Solo el administrador principal: { nombre, access_token, refresh_token } de esa persona.
    async verComo(id) {
      return funcion('ver-como', { id })
    },
  }

  if (!verComo) return api
  // Modo "ver como": solo leer. Lo que guardaría algo se detiene aquí.
  const soloVer = () => Promise.reject(new Error('Estás en "ver como": aquí solo se ve, no se guarda nada.'))
  for (const k of Object.keys(api)) {
    if (SIN_ULTRON.has(k)) delete api[k]
    else if (SIN_EFECTO.has(k)) api[k] = () => {}
    else if (!LECTURA.has(k)) api[k] = soloVer
  }
  api.salir = async () => {
    await sb.auth.signOut({ scope: 'local' }).catch(() => {})
    try {
      sessionStorage.clear()
    } catch {}
  }
  api.verComoActivo = true
  return api
}
