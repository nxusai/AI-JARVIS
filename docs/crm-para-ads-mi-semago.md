# El CRM para el chat de anuncios de Mi Semago

Todo lo del Centro de trabajo (el CRM) que tiene que ver con los anuncios de Mi
Semago, para tenerlo presente cuando haya que modificar algo del área de leads:
por dónde entra un lead, dónde cae, cómo se sabe de qué anuncio vino, quién le
llama, cómo se mide y dónde está cada pieza en el código.

Leer también, en este orden: `CLAUDE.md` (reglas y qué hacer después de cada
cambio), `docs/lecciones-anuncios-mensajes.md`, `docs/estado-ana-sofi.md` (sección
"Anuncios de Mi Semago"), `docs/estado-crm.md` (sección Leads) y
`docs/cerebro-cliente.md` (punto 6, la línea de ventas en el cerebro).

---

## 1. El camino de un lead, de punta a punta

```
Anuncio de Meta (Click-to-WhatsApp)                  misemago.com (formulario "Cotizar")
  └ mensaje prellenado distinto por anuncio            └ casilla "Quiero que me llamen" (permiso por escrito)
WhatsApp +1 484-969-8507 (ManyChat, página Mi Semago)
  └ disparador de frase EXACTA → guarda "MS Fuente"
  └ chat corto: idioma, nombre, negocio y ciudad, ¿te llamamos?
  └ External Request → crm/netlify/functions/manychat.mjs     crm/netlify/functions/leads.mjs
                               \                                   /
                                tabla `leads` (Supabase del CRM) ←
                                        │  etapa "nuevo" si dio permiso
                                        ▼
            Ana Sofi en el CEREBRO (Mac mini del cliente, bridge/nucleo/ventas.mjs)
              llama al momento, califica, da precios, agenda Google Meet
                                        ▼
            Centro de trabajo → Leads (ficha con "De qué anuncio", llamada, Meet, notas)
```

### Piezas y dónde viven
| Pieza | Archivo / lugar | Quién lo publica |
|---|---|---|
| Campaña, imágenes, prompts de Claude in Chrome | `docs/ads/mi-semago-distribuidores-oeste/` | Eduardo en Meta Ads Manager |
| ManyChat (disparadores, flujo, External Request) | En ManyChat; prompts en `docs/manychat-misemago-construccion.md` y `docs/ads/mi-semago-distribuidores-oeste/PROMPT-claude-in-chrome.md` | Eduardo (Claude in Chrome, perfil "Mi Semago") |
| Puerta de ManyChat → CRM | `crm/netlify/functions/manychat.mjs` | Netlify, solo |
| Puerta del formulario de misemago.com → CRM | `crm/netlify/functions/leads.mjs` | Netlify, solo |
| Tablas `leads`, `leads_notas`, `website_leads` | `crm/supabase/esquema.sql` | Eduardo corre el SQL en Supabase |
| Vista Leads y Website leads en la página | `crm/public/app.js` (`vistaLeads`, `vistaLeadsMovil`, `abrirLead`, `tarjetaLead`, `vistaWeb`), `crm/public/estilo.css`, muestra en `crm/public/datos-muestra.js` | Netlify, solo |
| Ana Sofi (llama, califica, agenda) | **Cerebro**: `bridge/nucleo/ventas.mjs` (+ `bridge/nucleo/anasofi.mjs`, `bridge/cerebro/*`) | Eduardo: zip + `node scripts/cerebro.mjs enviar mi-semago` |
| Agenda del Meet | Apps Script `bridge/cerebro/calendario-google.gs` (cuenta NXUS de Eduardo) | Eduardo en script.google.com |
| Llamadas a Eduardo (Meet nuevo, mañana, 1 h antes) | NEX en su Mac (`bridge/ventas.mjs`) | Zip + reiniciar NEX |

---

## 2. Cómo se sabe de qué anuncio vino (la atribución)

1. Cada anuncio tiene su **mensaje prellenado distinto** (Meta → anuncio → Message template):
   - Capacidad 500k lb → "Hola, quiero precios para producción por volumen."
   - Tu marca → "Hola, quiero precios de quesos con mi marca."
   - Logística 40°F → "Hola, quiero precios con envío refrigerado."
   - Carrusel planta real → "Hola, quiero precios para distribuir sus quesos."
2. En ManyChat, cada frase dispara una automatización **"MS Ads · …"** con regla **"Message is"** (frase EXACTA; nunca "contains"), con variantes sin punto y sin acentos. Cada una guarda el campo **MS Fuente** ("Anuncio · Capacidad", "Anuncio · Tu marca", "Anuncio · Logística", "Anuncio · Carrusel") y arranca el flujo **"Mi Semago · Chat corto (Centro de trabajo)"**. Los posts usan "INFO" → "Orgánico · INFO". La automatización vieja con "contains" está **apagada** (contestaba a robots de otros negocios: ver `lecciones-anuncios-mensajes.md`).
3. Las dos External Request del flujo (español e inglés) mandan `"fuente": "{{MS Fuente}}"`.
4. `manychat.mjs` lo guarda en **`leads.fuente`** (texto, hasta 120). En la ficha del lead sale como **"De qué anuncio"**. Si un lead vuelve a escribir, un campo vacío no borra lo que ya había.
5. Los de misemago.com llegan con `origen = 'web'` (etiqueta 🌐 Web) y su solicitud queda también en `website_leads` (pestaña WEBSITE LEADS, con `lead_id` al lead).

**Para un anuncio nuevo:** mensaje prellenado único → automatización "MS Ads · <nombre>" con "Message is" (más variantes sin punto/acentos) → MS Fuente = "Anuncio · <nombre>". No hace falta tocar el CRM: `fuente` acepta cualquier texto.

---

## 3. La puerta `manychat.mjs` (lo que recibe)

- `POST https://centro-misemago-abuelito.netlify.app/.netlify/functions/manychat`
- Encabezado **`x-manychat-clave`** = variable `MANYCHAT_CLAVE` de Netlify (se compara en tiempo constante; mínimo 20 caracteres). Nunca pedirla ni pegarla en el chat.
- Cuerpo JSON: `contacto_id` (obligatorio), `nombre`, `negocio_ciudad` (se separa en negocio y ciudad: "X en Houston", "X - Houston", "X, Houston"), o `negocio` y `ciudad`, `telefono`, `hora`, `permiso` ("Sí, llámenme"/"Yes…" o `true`), `idioma` ("es"/"en"), `fuente`.
- Lo que hace: lead nuevo con permiso → etapa **nuevo**; sin permiso → **no_llamar** con nota. Si ya existía, actualiza (lo vacío no borra) y, si vuelve a pedir llamada y estaba en hablo/no_contesto/cerrado/no_califica/no_llamar, regresa a **nuevo**. Si la columna `fuente` aún no existiera, guarda sin ella (nunca se pierde un lead).
- Variables de ManyChat sin reemplazar (`{{cuf_123}}`) cuentan como vacías.

## 4. La tabla `leads` (Supabase del CRM)

Columnas: `id, manychat_id, origen ('manychat'|'web'), nombre, negocio, ciudad, telefono, correo, idioma, hora_pedida, zona, permiso_llamada, permiso_fecha, permiso_texto, etapa, calificacion (caliente/medio/frio), tipo_negocio, quesos, libras, frecuencia, marca_propia, precios, resumen, transcripcion, llamada_programada, intentos, ultima_llamada, llamada_estado (marcando/en_llamada/no_salio), llamada_id, meet_inicio, meet_link, meet_evento, fuente, creado, actualizado`. Notas en `leads_notas` (autor_nombre "Ana Sofi", "WhatsApp" o la persona).

Etapas: `nuevo` → `programada` → `no_contesto` → `hablo` → `meet` → `cerrado`, más `no_califica` y `no_llamar`.

Permisos (RLS): ven Leads el admin y quien tenga **"Ve Leads"** en Usuarios (Senen). **Solo Eduardo** (`es_dueno`) cambia etapa o borra; los demás agregan notas. Las vendedoras solo entran a "Contenido para vender" (no ven Leads). El cerebro escribe con la llave de servicio (escrita en el Mac mini con `llaves.mjs`).

## 5. Ana Sofi y la línea de ventas (en el cerebro)

- Corre en el **Mac mini** (`bridge/nucleo/ventas.mjs`), no en la Mac de Eduardo. Toma los leads `nuevo` con permiso con un cambio atómico (nuevo → programada) para no llamar dos veces; llama **al momento** con 3 horarios de Meet; un reintento; agenda el Meet con el Apps Script del calendario; "llámame después" se vuelve fecha con Claude. Solo números de EE. UU.; la IA nunca inventa un número.
- **Nunca el nombre de Eduardo** ante el lead: "nuestro encargado de ventas".
- NEX (Mac de Eduardo) ya no llama a leads: solo le llama a Eduardo (Meet nuevo, la mañana del día del Meet, 1 hora antes).
- Revisar: `cd ~/Desktop/nexy && node scripts/cerebro.mjs estado` (último latido: ahora, Sello ✅, "prendida" en cada IA).
- Falta en el cerebro: cambios o cancelaciones que pide el lead por WhatsApp o por llamada entrante (quedan como nota).

## 6. Cómo medir los anuncios con el CRM

- **Centro de trabajo → Leads**: cada ficha dice "De qué anuncio", la calificación de Ana Sofi, si hubo Meet y el resumen de la llamada. Juzgar por **leads calificados y Meets**, no por costo por mensaje.
- Desde el chat se puede leer sin pedir nada a Eduardo: la página publicada (`curl` a `https://centro-misemago-abuelito.netlify.app/app.js`) y si una columna o función existe en Supabase (ver "Antes de pedirle algo a Eduardo" en `docs/estado-crm.md`). Los datos de los leads **no** se leen desde aquí (RLS): se le piden a Eduardo (captura de Leads) o los cuenta Ultron en el Centro de trabajo ("Ultron, ¿cuántos leads llegaron del anuncio Tu marca?" usa su herramienta `leads`).
- Fase 2 pendiente: mandar a Meta la señal de "lead bueno" cuando la persona terminó el filtro (ManyChat → Ads Optimization / Conversions API). Si se hace desde el CRM, sería una función nueva en `crm/netlify/functions/` disparada al pasar a `hablo`/`meet`.

## 7. Al modificar el área de leads: dónde está cada cosa y qué cuidar

**Dónde se toca:** `crm/netlify/functions/manychat.mjs` y `leads.mjs` (las puertas), las tablas `leads`, `leads_notas` y `website_leads` en `crm/supabase/esquema.sql` (por ejemplo, columnas nuevas de UTM o de campaña), la vista Leads y Website leads en `crm/public/app.js` (`vistaLeads`, `vistaLeadsMovil`, `abrirLead`, `tarjetaLead`, `vistaWeb`), sus estilos en `crm/public/estilo.css` y su muestra en `crm/public/datos-muestra.js`, y la línea de ventas del cerebro en `bridge/nucleo/ventas.mjs`. Ultron también lee los leads: su herramienta `leads` está en `herramientasUltron()` de `app.js`; si cambian columnas o etapas, conviene ajustarla.

**Qué cuidar:**
- `app.js` y `estilo.css` tienen todo el Centro de trabajo (tareas, parrilla, fiesta, Ultron, diseño); otros chats también los cambian, así que hay que traer lo último de la rama antes de editar y no reacomodar lo que no es de leads.
- En celular la página es otra experiencia (barra de abajo, `esMovil()`, `vistaLeadsMovil`): un cambio a Leads debe verse bien en computadora y en iPhone. Se prueba con la muestra (`node scripts/crm-muestra.mjs <salida.html>`) y Playwright con `devices['iPhone 15 Pro']`.
- Nunca cambiar `crm/public/acceso.js` (rompe las contraseñas).
- Esquema: cambios con `add column if not exists` / `create or replace`, que se puedan correr otra vez sin romper nada; a Eduardo se le da el bloque SQL nuevo para Supabase → SQL Editor → New query → Run (https://supabase.com/dashboard/project/viqvpjhjerihnqzjjppb/sql/new), y también se deja en `crm/supabase/esquema.sql`.

## 8. Después de cada cambio, qué le toca a Eduardo

| Lo que cambió | Qué hace Eduardo |
|---|---|
| `crm/public`, `crm/netlify` | Nada: Netlify lo publica solo desde `claude/jarvis-project-setup-gs6uu2` |
| `crm/supabase/esquema.sql` | Correr el bloque SQL nuevo en Supabase (darle el bloque exacto) |
| `bridge/nucleo/*`, `bridge/cerebro/*` (Ana Sofi, ventas) | Zip + `cd ~/Desktop/nexy && node scripts/cerebro.mjs enviar mi-semago` ("✅ Cerebro instalado"). Antes: `node scripts/nucleo.mjs` (sin "nexy", "nex", "jarvis", "nxus", "ramos & co", "contacto@") |
| Solo NEX (`bridge/*.mjs` fuera de nucleo/cerebro, `scripts/`) | Zip + reiniciar NEX (Ctrl + C, `npm start`) |
| ManyChat o Meta | Prompt para Claude in Chrome: primero informe ✅/⚠️/❌ solo mirando; nunca publicar ni tocar pagos sin su frase clara de autorización |

El zip y el comando para actualizar NEX están en `CLAUDE.md` (darlos completos cada vez).

## 9. Datos fijos
- Centro de trabajo: https://centro-misemago-abuelito.netlify.app (Netlify, proyecto centro-misemago-abuelito, base `crm`, rama `claude/jarvis-project-setup-gs6uu2`).
- Supabase del CRM: proyecto `viqvpjhjerihnqzjjppb`.
- WhatsApp de los anuncios: +1 484-969-8507 (ManyChat, página Mi Semago). Número de Ana Sofi: +1 973-750-4108.
- Campaña de prueba: "Mi Semago · Distribuidores Oeste · WhatsApp · Prueba 7 días" ($25/día, tope $175, 9 al 16 de nov de 2026; 4 anuncios). Lecciones: campaña manual, presupuesto en el conjunto, público con límites fijos (30–65, sin intereses, códigos postales de bodegas y mayoreo del oeste + Chicago), ubicaciones manuales, mejoras de IA apagadas.
- Pedido mínimo: 1,500 lb. Precios de lista: en las instrucciones del agente de Ana Sofi en ElevenLabs (texto fuente `SALIDA_PROMPT` en `bridge/ventas.mjs`, que se aplica con `node scripts/ana-sofi.mjs instrucciones`).

## 10. El panel "Anuncios" (18 nov 2026): Meta + leads + lo aprendido
Copia del sistema de aprendizaje de anuncios de NXUS HQ (`docs/sistema-aprendizaje-anuncios.md`), adaptado a Mi Semago. **Solo lo ve el creador del sistema** (`perfiles.dueno`): ni Senen ni los administradores. El candado está en tres lugares: la pestaña (`veoAnuncios()` en `app.js`), la función `anuncios` (403 si no es el dueño) y las tablas (política `es_dueno()`).

| Pieza | Archivo |
|---|---|
| Cómo se reconoce cada anuncio (ronda + mercado + letra) y el embudo (`pasoDe`) | `crm/public/anuncios-claves.js` |
| El panel: Activos / Historial por mes / Aprendizajes | `crm/public/anuncios.js` (estilos `.an-*` al final de `estilo.css`; muestra en `datos-muestra.js`) |
| Leer Meta (solo lectura, solo campañas con "Mi Semago" en el nombre) | `crm/netlify/lib/meta.mjs`, `crm/netlify/functions/anuncios.mjs` |
| Foto semanal (lunes 11:00 UTC) | `crm/netlify/lib/semana.mjs`, `crm/netlify/functions/anuncios-semana.mjs` |
| Acceso del reporte de los lunes (encabezado `X-Reporte-Key`) | `crm/netlify/functions/anuncios-reporte.mjs` |
| Tablas `anuncios_semanas` y `anuncios_aprendizajes` | `crm/supabase/esquema.sql` (último bloque) |
| Memoria en el repo | `docs/aprendizajes-anuncios-mi-semago.md` |
| Prompt de competencia para la extensión | `docs/ads/mi-semago-competencia/PROMPT-claude-in-chrome.md` |

- Variables de Netlify que faltan (las pega Eduardo; nunca en el chat): `META_TOKEN` (ads_read), `META_AD_ACCOUNT_ID`, `REPORTE_CLAVE` (24 caracteres o más). Sin ellas el panel funciona con los leads y avisa qué falta.
- Embudo: entró al Centro de trabajo → dio permiso de llamada → Ana Sofi habló (hay calificación o etapa hablo/meet/cerrado) → lead bueno (caliente o medio) → Meet (`meet_inicio` o etapa meet) → cliente (etapa cerrado). No hay "asistió al Meet" todavía.
- Si cambian las etapas o columnas de `leads`, ajustar `pasoDe` en `anuncios-claves.js` (lo usan el panel y la foto semanal).
- Ultron no lee nada de anuncios (el cliente habla con Ultron).
- Estado al 18 nov 2026: Meta conectada (usuario de sistema "Mi Semago lectura", solo `ads_read`, cuenta `act_1159974735432976`, app Nexy Vigilancia) y `REPORTE_CLAVE` puesta. Las campañas sin "R#" que no son la de Distribuidores Oeste salen como "Anteriores" (ronda 0). Meta sigue diciendo ACTIVE cuando la campaña llegó a su fecha de fin: el panel lo muestra como TERMINADO.
- El acceso del reporte: `https://centro-misemago-abuelito.netlify.app/.netlify/functions/anuncios-reporte` con el encabezado `X-Reporte-Key` (en las sesiones en la nube lo pone solo el ambiente; nunca en el chat).

## 11. Vacantes y candidatos (28 dic 2026)
Para los anuncios de empleo de Mi Semago (primero: mecánico o mecánica industrial). Nuestro trabajo termina cuando la solicitud llega: el entrevistador del cliente revisa cada una y contacta él a la persona. Ana Sofi NO llama a candidatos (decisión del cliente, 28 dic 2026).

Anuncio de Meta (categoría Employment) → WhatsApp → ManyChat manda el enlace → formulario público bilingüe `https://centro-misemago-abuelito.netlify.app/vacantes` (`?lang=en` en inglés, `?f=<nombre del anuncio>` para saber de cuál llegó) → tabla `candidatos` + currículum (résumé) en el almacén privado `curriculums` → Centro de trabajo → **Candidatos**.

| Pieza | Archivo |
|---|---|
| Formulario público (español / inglés, sube el résumé) | `crm/public/vacantes/index.html` |
| Puerta: permiso de subida de un solo uso + guardar la solicitud | `crm/netlify/functions/vacantes.mjs` |
| Sección Candidatos (lista, ficha, estatus, notas, ver résumé) | `crm/public/candidatos.js` + ganchos en `app.js`, `datos-supabase.js`, `datos-muestra.js`, estilos `.cand-*` |
| Tabla `candidatos`, permiso `perfiles.ve_candidatos`, almacén `curriculums` | `crm/supabase/esquema.sql` (último bloque) |
| Reglas de Meta y de ley para anuncios de empleo | `docs/ads/mi-semago-vacantes/REGLAS-anuncios-de-empleo.md` |

- Quién ve Candidatos: el creador del sistema y quien tenga la casilla "Candidatos a empleo de Mi Semago" en Usuarios. Pueden cambiar el estatus (nuevo, revisado, contactado, entrevista, contratado, descartado) y escribir notas; lo que escribió la persona no se puede cambiar. Solo el creador borra.
- El formulario NO pide edad, fecha de nacimiento, sexo, foto, estado civil, nacionalidad, estatus migratorio ni Seguro Social. No agregar esos campos.
- Si la misma persona (mismo teléfono) vuelve a mandar la solicitud, se actualiza y conserva su estatus y sus notas.
- Para otra vacante: agregarla en `VACANTES` de `vacantes.mjs` y de `candidatos.js`, y sus textos en el formulario.
