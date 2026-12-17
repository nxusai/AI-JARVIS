# Etiquetas Zebra en el Centro de trabajo (traspaso al chat del CRM)

Escrito el 8 de diciembre de 2026. Este documento es para el chat del CRM / Centro de trabajo, que sigue el trabajo desde aquí. Lee también `CLAUDE.md`, `docs/estado-crm.md` y `docs/cerebro-cliente.md`.

## Lo que pidió Eduardo

> "Quiero que pongas todos los labels creados, todos todos, en una sola página. Debemos crear una manera de tenerlo todo junto, y cuando se agreguen más que sea ahí mismo, pero todo ordenado, y poder pasarlo al CRM del cliente."

En concreto:
1. **Una sola página con TODAS las etiquetas** de todas las empresas, ordenadas (por empresa y luego por producto), con su vista de cómo se ven.
2. **Que se actualice sola**: cuando Ana Sofi o alguien agregue o cambie una etiqueta, aparece ahí mismo, en su lugar, sin hacer nada a mano.
3. **Que viva en el Centro de trabajo** (el CRM del cliente, `crm/`), detrás de la tarjeta "🏷️ Etiquetas Zebra" que ya existe en Accesos.
4. **Y también en el cerebro**: todo lo que toque Ana Sofi o las etiquetas va en el núcleo (`bridge/nucleo`), que corre en el Mac mini del cliente.

## Lo que ya existe (no rehacerlo)

**Los datos de las etiquetas** (`bridge/nucleo/etiquetas.mjs`):
- Un archivo JSON por empresa ("set"). La copia original vive en `bridge/etiquetas/clientes/*.json`: **30 empresas, 214 productos**. Lista con tipo y número de productos al final de este documento.
- Las de verdad, con los cambios que han hecho los empleados, viven en la carpeta de datos del lugar donde corre Ana Sofi: `<data>/etiquetas/<empresa>.json`, con historial en `<data>/etiquetas/historial/<empresa>/`. Hoy ese lugar es **el cerebro (Mac mini)**. La copia del repo **puede estar vieja**.
- `listClients()` da todas las empresas en orden (`FIRST` y `LAST` arriba, luego alfabético); `readClient(id)`, `findProduct(code)`, `saveClient(c, {quien, que})` guarda y deja historial (lo usan Ana Sofi y el espejo), `history(id)`, `restore(id, n)`.
- La empresa `depensa` está retirada (`RETIRED`) y nunca debe volver.
- Dos tipos de set:
  - **gs1** (por ejemplo Mi Semago, Diamond Rock): producto con `code, name1, name2, english, pack, upc, days`. Lleva código de barras GS1-128 (GTIN-14 + fecha de venta + lote).
  - **traza** (por ejemplo Abuelito, Laboratorio): etiqueta de trazabilidad con `code, name1, pack, lineas[], empaque, days`.
- Por set: `id, nombre, tipo, store, diseno, logos` (PNG en data URL, pueden pesar), `logo_inicial, texto_inicial, sin_logo`.

**El programa de impresión** (`bridge/etiquetas/plantilla.html`, ~42 KB):
- Una sola página HTML con todas las empresas, que dibuja la etiqueta 4×4 en un canvas: `drawTo`, `layoutGs1`, `layoutTraza`, `svgLabel` (SVG) y `zpl` (para la Zebra).
- `buildCatalog()` lo arma metiendo todos los sets, y `publish()` lo guarda como `Etiquetas.html` y lo sube a la carpeta de Drive "Etiquetas Mi Semago" (Apps Script `bridge/cerebro/drive-google.gs`).
- Ahí se escoge **una** empresa y **un** producto a la vez para imprimir. **No existe una vista de todas juntas**: eso es lo nuevo.

**Ana Sofi** (`bridge/nucleo/anasofi.mjs`, herramientas en `labelTools` de `etiquetas.mjs`): en el grupo de Telegram imprime, edita, agrega productos, cambia diseño, pone logos, hace vista previa, publica y regresa versiones.

**Ultron** (`bridge/nucleo/ultron.mjs`): ya tiene "Etiquetas Zebra" en su mapa y ve la actividad de Ana Sofi. Ya se conecta al Supabase del Centro de trabajo con su llave de servicio (`centroUrl` y `centroKey`, que se escriben en el Mac mini con `llaves.mjs`; ver la función `supabase()` en `ultron.mjs`).

**En el Centro de trabajo** (`crm/public/app.js`, alrededor de la línea 702): la tarjeta `etiquetas` en Accesos ("El programa de etiquetas 4×4 (lo cuida Ana Sofi)"), que hoy solo abre un link (`enlaces.etiquetas`). El acceso se da por usuario en Usuarios → 🔓 Accesos (`perfiles.accesos` incluye `etiquetas`).

## Lo que se construyó (8 dic 2026)

Eduardo aprobó: lo ve solo quien tenga el acceso; imprimir se queda con Ana Sofi y el programa; orden Mi Semago y Diamond Rock primero, Otros y Laboratorio al final; mientras el Mac mini está apagado la página queda vacía ("Esperando a las etiquetas…"), **no** se sube la copia del repo. Además pidió: que el grupo de Ana Sofi también la vea, que se pueda agregar desde el CRM poniendo solo los datos, y poner logos desde el CRM o desde el chat.

**Base de datos** (`crm/supabase/bloque-2026-12-08-etiquetas.sql`, ya pegado al final de `esquema.sql`; probado en PGlite):
- `etiquetas_sets` (una fila por empresa: `datos` jsonb = el set completo sin el `gfa` de los logos, `version`, `quien`, `que`, `origen` cerebro/crm, `borrado`) y `etiquetas_historial` (cada versión anterior). Sin política de borrar: quitar = `borrado`, y solo el admin.
- Accesos: `etiquetas` = ver; `etiquetas_editar` = agregar y cambiar. El cerebro escribe con la llave de servicio.
- `etiquetas_grupo`: la clave del link de solo ver para el grupo y `web` (la dirección de la página; se guarda cuando el admin abre "🔗 Link para el grupo de Ana Sofi").

**Centro de trabajo** (`crm/public`):
- `etiqueta-dibujo.js`: el dibujo de `plantilla.html` en SVG, las mismas reglas que `cleanProduct`/`cleanTraza`, y `hacerLogo` (la imagen → blanco y negro + `^GFA` a 203 y 300 dpi, igual que `makeLogo` del núcleo).
- `etiquetas.js`: la página (buscador, filtro por tipo, fecha de producción, índice de empresas, cada etiqueta dibujada; detalle grande; "+ Nueva empresa", "+ Producto" con vista previa en vivo y código siguiente sugerido; "🖼️ Logo" en las de código de barras: uno al centro o dos lado a lado, cuál sale por defecto, quitar (admin)). Se revisa sola cada 30 s.
- `etiquetas/index.html` + `netlify/functions/etiquetas-grupo.mjs`: la vista de solo ver para el grupo (`/etiquetas/#k=<clave>`). Cambiar el link corta el de antes.

**Núcleo** (`bridge/nucleo/etiquetas-centro.mjs`, arrancado en `bridge/cerebro/main.mjs` con la dirección y llave de servicio de `ultron.json`):
- Cada `saveClient` sube el set a los 3 s (gancho `onLabelSave` en `etiquetas.mjs`); al arrancar sube todo lo que no esté igual; vuelta cada 60 s.
- Lo cambiado en la página (`origen = 'crm'`) baja con `saveClient` (queda en el historial), se limpia como lo haría Ana Sofi (lo que no sirve no entra y se avisa en el grupo), se publica el programa y se devuelve al CRM la versión limpia.
- Logos: los de aquí se quedan con su `gfa`; los nuevos del CRM entran solo si su `gfa` cuadra (`cleanLogo`).
- Quitada por el admin en el CRM → se quita aquí (y va a `_quitados.json`); quitada aquí → `borrado` allá.
- Si dos cambian a la vez, gana el último y el otro queda en el historial.
- Estado: `<data>/etiquetas/_centro.json`. Sin internet no truena: reintenta.
- Ana Sofi tiene `link_etiquetas` (da el link del grupo).
- Prueba con un Supabase de mentira: 17 casos (subida, sin rebotes, cambios del CRM, empresa nueva, quitar, sin internet, link, choques, logos buenos y malos).

**Imprimir desde el Centro de trabajo** (pedido de Eduardo, 8 dic): botón 🖨️ Imprimir en el detalle de cada etiqueta (cuántas, fecha de producción, logo). Lo puede usar quien ve las etiquetas (no el link del grupo, que es solo para ver).
- El pedido queda en `etiquetas_impresiones` (el trigger pone quién y revisa que el producto exista; máximo 20 por minuto por persona). El cerebro lo revisa cada 5 s, lo manda con `queuePrint` (la misma línea directa + Drive que usa Ana Sofi), lo marca `enviada` (o `error` con la razón) y avisa en el grupo de Ana Sofi. Un pedido de hace más de 15 min no se imprime (el Mac mini estaba apagado).
- `etiquetas_estado.cerebro` = cuándo se vio al cerebro (cada minuto). La página dice "🟢 Impresora lista" o "🔴 El Mac mini no está conectado" y apaga el botón.
- **Ultron** también imprime (los dueños hablan con él):
  - por escrito (cerebro, `ultron.mjs`): `buscar_etiqueta` y `proponer_impresion`, que pone un botón que la persona confirma (`app.js` y `ultron/consola.js` lo atienden);
  - por voz en el Centro de trabajo: `buscar_etiqueta` e `imprimir_etiquetas` (`Etiquetas.herramientas()`, declaradas en `scripts/ultron-voz.mjs`); hay que correr `node scripts/ultron-voz.mjs` en la Mac para que el agente las tenga;
  - por voz en la consola del Mac mini (`consola-local.mjs`): las mismas, con `queuePrint` directo; el agente se actualiza solo al arrancar el cerebro.
  - Solo con el acceso de etiquetas.

## Reglas que no hay que romper

- **El núcleo va al cliente**: `bridge/nucleo` y `bridge/cerebro` nunca pueden decir "nexy", "nex", "jarvis", "nxus", "ramos & co" ni "contacto@". Correr `node scripts/nucleo.mjs` antes de subir (debe decir "✅ The core is clean").
- **Nunca pedir ni pegar llaves en el chat.** La del Centro de trabajo ya está en el Mac mini (`llaves.mjs`).
- **Antes de mandar datos de etiquetas al cerebro**, sacar el espejo (`node scripts/cerebro.mjs espejo`) para no borrar cambios de los empleados. `datos --etiquetas` lo revisa y se detiene si hay diferencias.
- **Al terminar**, decirle a Eduardo qué hacer según lo que se tocó (tabla en `CLAUDE.md`): SQL nuevo en Supabase (darle el bloque exacto); `crm/public` se publica solo en Netlify; núcleo: zip + `node scripts/cerebro.mjs enviar mi-semago`.

## Estado del cerebro hoy (8 dic 2026)

**El Mac mini está desconectado desde el 2 de diciembre a las 3:33 AM** (hora del centro de México). Starlink en Paterson funciona (antena y router en línea, plan activo, saldo $0), pero el router tiene 0 dispositivos conectados. Lo más probable es que se reiniciara por una actualización de macOS y se quedara en la pantalla de FileVault esperando la contraseña de "Mi Semago". Eduardo se encarga de que alguien vaya a prenderlo.

Mientras tanto se puede construir y probar todo aquí. Cuando vuelva:
1. `cd ~/Desktop/nexy && node scripts/cerebro.mjs estado`
2. `cd ~/Desktop/nexy && node scripts/cerebro.mjs espejo`
3. Correr el SQL, actualizar NEX con el zip y `node scripts/cerebro.mjs enviar mi-semago`.

Pendiente de ese día: apagar las actualizaciones automáticas de macOS en el Mac mini y revisar que arranque solo tras un corte de luz.

## Las 30 empresas (copia del repo, 8 dic 2026)

| id | Nombre | Tipo | Productos |
|---|---|---|---|
| abuelito | Abuelito | traza | 40 |
| central-americana | Central Americana | traza | 3 |
| cuatro-hermanos | 4 Hermanos | traza | 3 |
| delicias-del-rancho | Delicias del Rancho | traza | 5 |
| diamond-rock | Diamond Rock | gs1 | 12 |
| don-jose | Don José | traza | 5 |
| el-gallito | El Gallito | traza | 2 |
| el-huache | El Huache | traza | 2 |
| el-viejito | El Viejito | traza | 3 |
| emis | Emis | traza | 3 |
| global-garlic | Global Garlic | traza | 1 |
| gromex | Gromex | traza | 5 |
| gustoso-food | Gustoso Food | traza | 1 |
| indura-food | Indura Food | traza | 6 |
| la-cieba | La Cieba | traza | 7 |
| la-cima | La Cima | traza | 4 |
| laboratorio | Laboratorio | traza | 41 |
| los-compadritos | Los Compadritos | traza | 7 |
| mi-semago | Mi Semago | gs1 | 20 |
| oaxaqueno | Oaxaqueño | traza | 3 |
| otros | Otros | traza | 4 |
| queso-de-hoja-dom | Queso de Hoja DOM | traza | 1 |
| quesos-el-ideal | Quesos El Ideal | traza | 7 |
| quesos-finos | Quesos Finos | traza | 2 |
| rio-grande | Río Grande | traza | 3 |
| rio-lindo | Río Lindo | traza | 13 |
| san-carlos | San Carlos | traza | 4 |
| sls-distribution | SLS Distribution | traza | 4 |
| terramar | Terramar | traza | 2 |
| tonanzin | Tonanzin | traza | 1 |
| **Total** | | | **214** |

## Imprimir sin el Mac mini (15 dic 2026)

Eduardo pidió que se pueda imprimir ya, con el Mac mini apagado.
- **🖨️ Imprimir** ahora imprime desde la computadora donde está abierta la página (`imprimirAqui` en `etiquetas.js`): ventana de imprimir del navegador, una hoja 4×4 pulgadas por etiqueta, hasta 300. Esa computadora debe tener la Zebra instalada como impresora. El botón "Mandarla a la Zebra de la oficina" (por el cerebro) solo sale si el cerebro está conectado. Ultron sigue imprimiendo solo por el cerebro.
- **📥 Cargar las etiquetas guardadas** (solo admin; función `etiquetas-cargar`): mete las empresas de la copia del repo (`crm/netlify/lib/etiquetas-copia.mjs`, 30 empresas, 214 productos) que falten en `etiquetas_sets`, con `origen = 'cerebro'`. Nunca pisa una que ya esté.
- **Cuando el Mac mini vuelva:** sus etiquetas reemplazan a las de la copia que nadie tocó; las empresas cambiadas en la página bajan al cerebro y reemplazan a las suyas (lo anterior queda en su historial): revisar el historial de las empresas tocadas.
- El encargado de etiquetas (rol `etiquetero`) no ve "+ Nueva empresa": las empresas las crea la oficina.

## UPCs Generator (17 dic 2026)

- Dentro de Etiquetas Zebra hay una segunda pestaña, **🔢 UPCs Generator**: todos los UPC por empresa, con su nombre, quién lo creó y si ya está en una etiqueta.
- En el formulario de una etiqueta de código de barras hay un botón **🔢 Generar UPC**: da el siguiente de la numeración de esa empresa y lo deja guardado.
- Cada empresa tiene su numeración (`upc_empresas`: prefijo GS1, siguiente número, paso). Diamond Rock (815944, de 2 en 2) y Mi Semago (890237, de 1 en 1) salen de los UPC que ya tenían; **falta confirmar con el certificado de GS1 cuántos dígitos tiene de verdad cada prefijo**.
- Un UPC nunca se borra ni se repite: se anula. Cambiar el nombre, anular o poner la numeración: el administrador y quien tenga el acceso `upc_admin` (Senen). El encargado de etiquetas solo genera.
- Los UPC escritos a mano en una etiqueta entran solos al registro.
- Base: `crm/supabase/bloque-2026-12-17-upcs.sql`. Página: `crm/public/upcs.js`.
- La impresión directa a la Zebra (Zebra Browser Print) vive en `crm/public/zebra.js`.

## Nombre grande y dirección junto al logo (17 dic 2026)

Lo pidió el cliente al ver las primeras etiquetas impresas de Prime Meats. Solo en las etiquetas con código de barras (gs1):

- El **nombre del producto** sale lo más grande que quepa, en 1 o 2 renglones (`nombreGrande` en `crm/public/etiqueta-dibujo.js`). Sin nombre en inglés, el nombre ocupa ese espacio.
- La **dirección y el teléfono del cliente** ya no van en el nombre: cada etiqueta guarda `dir` (hasta 3 renglones) y `dir_lado` (`derecha` o `izquierda`). Salen abajo, en una mitad, y el logo en la otra. Sin dirección, el logo sigue al centro.
- Las etiquetas hechas antes con la dirección escrita en el nombre (y el nombre en "Marca") se acomodan solas al abrir la página (`arreglado`): se reconocen porque traen un teléfono en los renglones del nombre. Quedan guardadas así la próxima vez que alguien guarde algo en esa empresa.
- Las etiquetas sin código de barras (traza) no cambiaron.
- El programa de la oficina (`bridge/etiquetas/plantilla.html`, el del Mac mini) sigue con el diseño anterior: falta pasarle esto cuando el Mac mini vuelva a prenderse.
