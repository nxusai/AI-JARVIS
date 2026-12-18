# Estado: creaciones y anuncios de El Abuelito

Escrito el 17 de diciembre de 2026 para el chat nuevo de creaciones y anuncios de El Abuelito. **Este chat lee esto completo al empezar**, y luego:
1. `docs/receta-el-abuelito.md`: marca, influencers, personajes, voces, IDs de Higgsfield y lo que al cliente le gustó y no.
2. `docs/aprendizajes-anuncios-abuelito.md`: la memoria de anuncios de Abuelito. Se escribe ahí todo lo nuevo.
3. Para anuncios: `docs/sistema-aprendizaje-anuncios.md`, `docs/lecciones-anuncios-mensajes.md`, `docs/aprendizajes-anuncios-mi-semago.md` y `docs/aprendizajes-anuncios.md` (NXUS). Si es de empleo, también `docs/aprendizajes-anuncios-aurelius.md`.

## Cómo trabajar con Eduardo
- Español. Pasos clic por clic con los nombres de los botones en inglés como salen en pantalla; links y comandos dentro de cada paso y repetidos al final.
- Enseñar foto o vista previa antes de subir o publicar algo. Nunca pedir ni pegar llaves.
- No inventar estadísticas. Si un dato falta, se dice que falta.
- Videos siempre con voz en español. **Firma al final:** `CLAUDE.md` dice que los videos terminan con "Hecho por NXUS AI" y su logo, pero la receta del cliente dice "no usar marca de NXUS en nada de este cliente". **Preguntarle a Eduardo** cuál manda en los anuncios de Abuelito antes del primer video, y anotar la respuesta en la receta.
- Rama `claude/jarvis-project-setup-gs6uu2`.

## Quién es El Abuelito
- **El Abuelito Inc.** Holding con **Abuelito Cheese, Abuelito Meat y Abuelito Corn**. Slogan: "¡Solo lo mejor...!". Desde 1998. Fundador: Don Miguel Torres (mexicano, de Puebla, ya fallecido; el sitio le rinde memoria). Dueño hoy: **Senen** (el mismo de Mi Semago y VAYRO).
- 607 Main St, Paterson, NJ 07503 · +1 (973) 345-3503 · gratis 888-522-8356 · IG @elabuelito_inc · Facebook id 61572668835839.
- Sitios: abuelitocheese.com (viejo) y el nuevo `el-abuelito-web/` (dominio www.abuelitoinc.com). El catálogo, las recetas, "La ruta del queso" y la historia están en `el-abuelito-web/src/data.js`: **83 productos y 105 presentaciones** en 6 departamentos (Quesos, Cremas, Carnes, Despensa, Maíz y antojitos, Postres) y quesos de 8 países (MX, SV, HN, GT, EC, PE, CO, DO).
- Mercados que se han mencionado: NY, NJ, Florida y Kansas. Le vende a familias (en tiendas) y por mayoreo a tiendas, carnicerías, taquerías y restaurantes.
- **Dato clave (cliente, 16 nov 2026): Abuelito Cheese NO produce el queso, lo distribuye.** Nunca decir "fábrica", "producción" ni "cómo hacemos nuestros quesos". Sí: almacén, bodega, cuarto frío, rutas, camiones, entregas, tiendas. (`docs/cerebro-cliente.md` dice que Mi Semago distribuye los quesos de Abuelito: **confirmar con Eduardo** quién hace y quién distribuye antes de escribirlo en un anuncio.)

## Marca (resumen; lo completo en la receta)
- Colores: verde `#0b7a3e`, dorado `#f2b33d`, rojo `#c8102e`, rosa `#d94f8a`, crema `#fff8ec`, verde oscuro para contornos `#043d1e`.
- Letras: Lilita One (títulos), Caveat Brush (frases a mano, en amarillo), Nunito (texto).
- Personaje: el Abuelito en caricatura (pelo y bigote canosos, camisa roja, mandil blanco, pantalón azul, saludando). Logo con la banda verde-blanco-rojo "EL ABUELITO" y "¡Solo lo Mejor...!".
- Voz de marca: abuelo cariñoso que les habla a "mis nietos", "mijo". Cálido, familiar, juguetón. Bilingüe.
- Archivos: `el-abuelito-web/public/img/ui/abuelito.png` (el Abuelito oficial), `logo.png` (sin fondo blanco), `dept-*.webp` (grupos de productos reales sobre tela bordada), `hero-family.webp`. 105 fotos de producto en `el-abuelito-web/public/img/p/`.

## Lo que ya se ha creado para El Abuelito (y lo que se aprendió)
| Fecha | Pieza | Dónde | Lo que se aprendió |
|---|---|---|---|
| 12–16 nov 2026 | Influencers Regina y Renata, presentaciones y primera edición | Receta, Higgsfield, Drive "Influencers IA" | Súper reales tipo iPhone, estatura y cuerpo normales, acento fresa de Santa Fe sin palabras "nacas", habla fluida sin pausas. Los guiones que dicen "fábrica" hay que regrabarlos |
| 16 nov 2026 | Sketches con Beto, Paty y Chuy | Receta, Drive "El Abuelito - Sketches" | El sketch largo de dos personajes "se veía súper falso". Funciona: tomas de 3–4 s, actuación contenida, estilo celular, texto gancho arriba, remate con logo. Aprobado: "Cosas que JAMÁS vas a escuchar en El Abuelito" |
| nov 2026 | Reel de Thanksgiving | `El-Abuelito-Thanksgiving-Reel.mp4` (raíz del repo, no va en git) | Logo sin fondo blanco |
| 25 nov 2026 | Video de la renovación del call center (16:9, 77.7 s) | `ads/abuelito-callcenter/` | Voz de Regina; "Estado actual" con fotos reales y "Concepto" con renders; montos "sujetos a cotización"; sin cifras de productividad inventadas |
| 3–4 dic 2026 | Calendario 2027 "La Ruta del Abuelito" (portada + 12 meses) | `El-Abuelito-Calendario-2027-Ruta/` (no va en git) | La primera versión se rechazó: copiaba lo del equipo del cliente y rediseñaba al Abuelito. **Nunca modificar al Abuelito: usar el PNG oficial tal cual.** Conceptos totalmente nuevos y fotos reales del sitio. Gustó: un platillo y un país por mes con los productos reales de ese país |

## Anuncios de El Abuelito: dónde estamos
- **No se ha hecho ninguna ronda de anuncios de El Abuelito** con este sistema. Todo lo de anuncios que hay es de NXUS, Mi Semago y Aurelius (abajo).
- **Cuenta de anuncios:** las tres Abuelito anuncian desde la cuenta de **Abuelito INC**, compartida con Mi Semago pero separada por nombre: cada campaña lleva la empresa entre corchetes ("[Abuelito Cheese] …") y solo se tocan las de esa empresa (`bridge/brands.mjs`, `bridge/anuncios.mjs`). Confirmar con Eduardo el nombre y el ID de la cuenta en Ads Manager antes de armar nada, y anotarlo en la memoria.
- **Competencia (Biblioteca de Anuncios, 18 nov 2026):** El Abuelito tenía ~1 anuncio activo, para consumidor: video de 1:57 con un chef ("El Chef Saúl lleva los irresistibles Eggs Benedict a otro nivel…"), botón "Visit Instagram profile". LALA USA (~70), V&V Supremo (~33) y Los Altos (~33) le hablan solo al consumidor. Informe completo: `docs/ads/mi-semago-competencia/informe-2026-11-18.md`.
- **Embudo:** a diferencia de Mi Semago, El Abuelito todavía no tiene ManyChat, línea de llamadas ni panel de anuncios propio. En el Centro de trabajo, con El Abuelito se esconden Leads, Website leads y Anuncios (`docs/estado-crm.md`). Si los anuncios van a traer negocios de mayoreo, hay que decidir con Eduardo a dónde llegan (WhatsApp → ManyChat → Centro de trabajo, como Mi Semago) antes de prender.

**Preguntas para Eduardo antes de la primera ronda:**
1. ¿A quién le hablan los anuncios: a familias (que compren en su tienda), a negocios de mayoreo, o los dos por separado?
2. ¿Qué empresa: Cheese, Meat, Corn o la marca general?
3. ¿Qué zonas y qué idioma? ¿Cuánto presupuesto por día y qué tope?
4. ¿Qué se busca: mensajes de WhatsApp, visitas a la web, seguidores o ventas en tienda?
5. ¿A dónde llega el lead y quién le contesta?
6. ¿Firma de NXUS al final o no?

## Cómo hemos hecho anuncios (lo que ya sabemos, de NXUS, Mi Semago y Aurelius)

### El proceso de cada ronda
1. **Leer antes de proponer:** la memoria del cliente + los números en vivo. Investigar si Meta cambió reglas o algoritmo. Revisar la competencia en la Biblioteca de Anuncios con la extensión (solo lectura; ⭐ = prendido más de 30 días).
2. **Ideas por problema del cliente ideal**, no por giro: 3 ideas × (video + imagen). Video corto de 10–16 s con la pregunta grande desde el segundo 0 y subtítulos dentro de la zona segura. Imágenes 4:5.
3. **Armarlo con la extensión de Claude en Chrome:** primero que revise y reporte (solo mirar), luego que cree en borrador, y que se detenga antes de publicar con un informe ✅/⚠️/❌. Publicar solo con permiso explícito de Eduardo.
4. **Probar de punta a punta** con el celular (anuncio → chat → CRM → llamada) antes de prender.
5. **7 días sin tocar.** Juzgar por leads buenos, citas y clientes, no por costo por mensaje. No juzgar un anuncio con menos de ~$40–60 gastados.
6. **Cerrar la ronda** con foto de los números y aprendizaje escrito. Pausar (nunca borrar) lo viejo.

### Reglas que ya nos costaron dinero
- **$210 USD → 0 personas reales (NXUS, oct 2026):** público Advantage+ abierto desde 18 años, radios grandes, saludo de Meta sin botones → solo contestaban los robots de otros negocios. Desde entonces: **campaña manual**, presupuesto en el conjunto con tope, **edad mínima fija** (30+ o la del cliente ideal) sin "Use as a suggestion", **zonas chicas** (códigos postales o pines), **sin intereses**, **ubicaciones manuales** (FB e IG Feed, Stories y Reels; fuera in-stream, Audience Network, Messenger inbox, Threads, Explore), **todas las mejoras Advantage+ creative apagadas** una por una (se vuelven a prender al duplicar o editar).
- **ManyChat:** palabra exacta ("Message is"), nunca "contiene". Primer mensaje con **botones** que un robot no puede tocar. Una automatización por anuncio que guarda su **fuente** ("Anuncio <MERCADO> R<n> · Video A"). Ligar el anuncio a ManyChat solo cuando la automatización ya está LIVE.
- **Chat corto:** los filtros largos pierden gente. Mi Semago ronda 1: de 53 conversaciones solo 15 terminaron; 14 ni tocaron el primer botón (idioma). Cuando escriben en vez de tocar un botón, el bot se queda callado. Menos preguntas, y que conteste aunque cambien la frase.
- **Meta mete casi todo el dinero en 1–2 anuncios** con presupuesto chico (Mi Semago: 98 % en 2 de 4). Para probar todos: herramienta de prueba de creativos, "Push delivery to this ad", o 2–3 anuncios por conjunto.
- **Formatos:** un video 9:16 no entra en Instagram Feed ni Profile feed (quitarlos o hacer versión 4:5).
- **"Review and publish" publica TODOS los borradores de la cuenta.** Mientras la extensión arma algo, no pausar ni publicar en otra pestaña. Esto importa más en una cuenta compartida con Mi Semago.
- **Políticas de Meta:** prometer lo que se entrega, nunca resultados ni urgencia falsa; preguntar por el negocio, no por la persona ("atributos personales"). En empleo: categoría Employment obligatoria en esta cuenta (es de EE. UU.), radio mínimo de 15 millas, sin edad máxima ni físico, "meseras y meseros".
- **Trampas de Ads Manager** (Aurelius): "Your business hours" viene marcado y limita el horario; cambiar el destino de mensajes resetea el conjunto; "Crop and expand (Meta AI)" se vuelve a marcar en cada imagen; abrir "+ Create" ya deja un borrador.

### Lo que ha funcionado
- **NXUS:** el único cliente llegó por un video de 10 s con una pregunta grande de un problema de operación ("¿Sabes dónde está tu repartidor AHORA?"): 34 % de gancho, FB Reels lo más barato. La única cita de la ronda 1 vino de "¿Tienes un restaurante con varias sucursales?": nombrar al cliente ideal en la pregunta.
- **Mi Semago:** con público acotado y sin intereses el chat salió a $2.97 (antes $4.51–8.67), con 1 robot en 53 chats. Los anuncios de **planta y capacidad** trajeron a los dos distribuidores; "Tu marca" trajo más chats pero tiendas chicas. Ganchos de la competencia que duran: nombran al comprador y lo que vende ("¿Buscas proveedor para tu negocio?").
- **Contenido de El Abuelito:** sketches cortos estilo celular con texto gancho arriba y remate con logo; un país o platillo con los productos reales.

### Nombres (para que el panel los entienda)
- Campaña: `[Abuelito Cheese] ABUELITO | <MERCADO> | R<n> | <objetivo>`
- Anuncio: `<MERCADO> | <letra> | <de qué trata>`
- Fuente en ManyChat: `Anuncio <MERCADO> R<n> · Video <letra>`

## Cómo va aprendiendo este chat
- La memoria es **`docs/aprendizajes-anuncios-abuelito.md`**. Antes de proponer: leerla completa. Después de cada ronda, revisión semanal, corrección del cliente o descubrimiento (Meta, competencia, una trampa de Ads Manager), escribir ahí: **fecha, qué pasó, de dónde salió (fuente) y qué regla queda**. Lo que falla también se anota.
- Estados: **confirmado** (visto con datos o en página oficial), **hipótesis** (por probar), **descartado**.
- Las preferencias de creación (cómo se ven, cómo hablan, edición) van en `docs/receta-el-abuelito.md`, sección "Preferencias".
- Sin datos personales de leads. Sin números inventados.
- Subir los cambios de esos dos archivos a la rama al final de cada sesión de trabajo.
