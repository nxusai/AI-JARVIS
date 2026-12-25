# Receta: subir apps de iPhone a TestFlight / App Store (lo aprendido con NXUS HQ, 23 dic 2026)

Leer completa antes de hacer o subir cualquier app de iPhone de Eduardo. Anotar aquí, con fecha, todo lo nuevo que se aprenda.

## Datos de la cuenta de Apple (no son secretos)
- Cuenta **individual** a nombre de Eduardo Ramos (el usuario sale como "NXUS AI"). **Team ID `4VX2J74C3V`**.
- Apps que ya existen, que **nunca se tocan** desde otro chat:
  - **Abuelito Go**: se compila en Codemagic con la llave "Abuelito Go builds" (Admin, `HU59L2P785`).
  - **Aurelius Rest**: Codemagic con la llave "Codemagic" (App Manager, `DVZ7656RY8`). El 23 dic 2026 estaba "Rejected", con mensajes de App Review pendientes.
  - Las dos firman con el certificado de distribución "Eduardo Ramos", que vence el 21 dic 2027 (Codemagic lo llama `aurelius_dist`). Sus perfiles son "Abuelito Go App Store" y "Aurelius App Store". **No revocar ni borrar nada de eso.**
  - Sus Bundle IDs empiezan con `org.nxusai.`.
- **NXUS HQ**: Bundle ID `com.nxusai.hq`, Apple ID `6851035292`, código en `hq-ios/`.
  - Se sube con la llave **"NXUS HQ CI"** (Admin, Key ID `W3ND7CA478`, Issuer ID `33043afe-d31c-4c7d-b6c2-f56347dc876f`).
  - El .p8 quedó en las Descargas de Eduardo como `AuthKey_W3ND7CA478.p8`.
- **Torres Empire** (23 dic 2026): el Centro de trabajo de Mi Semago / Abuelito (abre `centro-misemago-abuelito.netlify.app`). Bundle ID `org.nxusai.torresempire`, código en `torres-ios/`, workflow `.github/workflows/torres-ios.yml`. Se sube con la misma llave "NXUS HQ CI" y los mismos 4 secretos del repositorio (no hubo que pegar el .p8 otra vez). En la rama de trabajo el workflow solo prueba que compila; firma y sube solo en la rama por defecto. Ícono: `torres-ios/icono.svg` (T en oro de Mi Semago, E con verde, blanco y rojo de El Abuelito).
- Grupo de TestFlight interno: "Equipo NXUS", con Eduardo como tester y distribución automática.
- Para una app nueva, usar un Bundle ID `org.nxusai.<app>`, igual que sus otras apps.

## Cómo se hace (lo que sí funcionó)
1. **La extensión de Chrome NO compila ni sube apps.** Solo prepara la cuenta de Apple. Darle a Eduardo el prompt completo **en el mismo mensaje**: nunca decirle "cuando la extensión termine" sin habérselo dado. El prompt hace esto:
   - Crear el App ID en Identifiers, sin capabilities extra.
   - Crear la app en App Store Connect → New App (Spanish (Mexico), SKU, Full Access).
   - TestFlight → Internal Testing → grupo con Eduardo como tester.
   - Llave de la API: **reusar "NXUS HQ CI"** si Eduardo todavía tiene el .p8. Si hace falta una llave nueva, debe ser **Access "Admin"**, porque App Manager no puede crear certificados. El .p8 se descarga una sola vez y la extensión no lo abre.
   - Reglas que van en el prompt: no tocar las otras apps, llaves ni certificados; no aceptar contratos; no pagar.
   - Al final, la extensión da un resumen: Team ID, Bundle ID, Apple ID de la app, Key ID, Issuer ID y si Eduardo quedó como tester.
2. **La compila una Mac de GitHub Actions** (`runs-on: macos-15`, eligiendo el Xcode más nuevo; el 23 dic 2026 era Xcode 26.3). Plantilla: `.github/workflows/hq-ios.yml`.
   - El proyecto se arma con **XcodeGen** (`project.yml`): no se sube un `.xcodeproj`.
   - Poner `ITSAppUsesNonExemptEncryption: false` en el Info.plist, para que Apple no pregunte por el cifrado.
   - El número de build es `github.run_number`.
   - Mientras no hay secretos, la Mac **compila sin firmar** (`CODE_SIGNING_ALLOWED=NO`) para probar que el código no tiene errores. Hacerlo antes de pedirle nada a Eduardo: aquí no hay Swift.
   - El botón **Run workflow** solo aparece si el workflow está en la rama por defecto del repositorio (aquí `claude/jarvis-project-setup-gs6uu2`).
3. **Firma: NO usar la firma automática de Xcode en la nube.** Falla con "Your team has no devices…", porque necesita un iPhone registrado, y además deja un certificado de Development "Created via API" sobrando.
   - Usar `hq-ios/firmar.py`. Con la API de App Store Connect crea un certificado **Apple Distribution** y un perfil **App Store** solo para ese build, firma en un keychain temporal, sube la app y al final **borra el perfil y revoca ese certificado**. Solo borra lo que él creó.
   - Copiar `firmar.py` y cambiar `BUNDLE_ID` en el workflow.
   - Exportar con `method app-store-connect`, `destination upload`, `signingStyle manual`.
4. **Secretos del repositorio** (GitHub → Settings → Secrets and variables → Actions): `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID` y `ASC_KEY_P8`.
   - El .p8 se copia **sin abrirlo**, con `pbcopy < ~/Downloads/AuthKey_XXXX.p8 && echo "Llave copiada"`, y Eduardo lo pega con Cmd + V. Nunca pasa por el chat.
   - Después de ese paso no darle otro texto para copiar, porque se le borra el portapapeles.
5. Eduardo instala la app **TestFlight** en su iPhone → **Install**. Las pruebas internas no pasan por revisión de Apple. Cada build dura 90 días.

## Avisarle ANTES (para que no se asuste)
- **Cada build le manda un correo de Apple: "certificado revocado"**, enviado por "null null" (la llave de la API). Es el certificado temporal de `firmar.py`. El 23 dic 2026 pensó que lo habían hackeado: avisarle siempre antes del primer build.
- Dar las horas en hora de México (UTC−6).
- Los minutos de Mac en GitHub cuestan 10 veces más en repos privados. Un build tarda unos 5 minutos.
- La **App Store pública** puede rechazar una app que solo muestra una página web (regla 4.2). Para publicarla hay que agregarle cosas nativas, como notificaciones, widgets o la cámara. TestFlight interno no tiene ese problema.

## App que solo abre una página web (como NXUS HQ)
Plantilla: `hq-ios/NXUSHQ/NXUSHQApp.swift` (SwiftUI + WKWebView).
- Sesión guardada con `websiteDataStore = .default()`.
- Micrófono y cámara permitidos para su dominio, con los textos de `NSMicrophoneUsageDescription` y los demás en `project.yml`.
- Descargas (`WKDownload`) que abren la hoja de compartir.
- `alert`, `confirm` y `prompt` nativos.
- Links de otros dominios en Safari.
- Pantalla de "Sin conexión" y bajar para recargar.
- Ícono de 1024×1024 sin transparencia: se hace con Playwright desde el logo SVG.
- Los cambios de la página web se ven al instante y no requieren subir otra versión.

## Para la App Store pública o "Unlisted" (lo aprendido con NXUS HQ, 25 dic 2026)
- Una app que solo abre una web la rechazan por la **regla 4.2**, y una app solo para los empleados de una empresa por la **3.2**. Para NXUS HQ Eduardo eligió **Unlisted**: es una app normal de la App Store, pero no sale en el buscador, solo con el link. Se pide en https://developer.apple.com/contact/request/unlisted-app/ con el Apple ID de la app. Mandar la versión con **"Manually release this version"**, para que no salga pública antes de que aprueben lo de Unlisted.
- Funciones nativas que se le agregaron (`hq-ios/NXUSHQ/Nativo.swift`):
  - Notificaciones (APNs).
  - Face ID con `LocalAuthentication` y `.deviceOwnerAuthentication`; pide el código si no hay Face ID.
  - Pantalla que tapa la app en el selector de apps.
  - Atajos al dejar presionado el ícono.
  - Puente con la página: `window.webkit.messageHandlers.hq` y el evento `hq-nativo` (`hq/public/nativo.js`).
- **La capacidad de notificaciones (Push) del App ID se activa por la API** en `firmar.py` (`bundleIdCapabilities`), sin la extensión. El perfil se crea después, y la app lleva `aps-environment: production` en `project.yml`.
- **La llave para MANDAR notificaciones es otra**: Certificates, Identifiers & Profiles → **Keys** → APNs. No se crea por la API: la crea la extensión. Su .p8 va en Netlify como `APNS_KEY`, junto con `APNS_KEY_ID`, `APNS_TEAM_ID` y `APNS_TOPIC`. Código: `hq/netlify/lib/apns.mjs` (HTTP/2 + JWT ES256, sin librerías).
- Las funciones programadas de Netlify (`config.schedule`) no se pueden llamar desde la página. El botón "Probar" va en otra función (`avisos-prueba.mjs`).
- **Cuenta de prueba para Apple** sin tocar datos reales: el login reconoce `revision@nxusai.org` / `NxusDemo2027` y abre la muestra (`localStorage hq-demo`). Ponerla en App Review Information → Sign-In Information.
- **Capturas de la tienda**: los datos de muestra traen nombres reales de clientes (Abuelito, Mi Semago, Aurelius, Grupo Norte). Antes de tomar capturas públicas, cambiarlos por nombres genéricos (script en el chat del 25 dic). Tamaño: 1290×2796 (iPhone 6.7"/6.9"). Si la app es solo para iPhone (`TARGETED_DEVICE_FAMILY: "1"`), no pide capturas de iPad.
- Privacidad y soporte: `https://nxus-hq.netlify.app/privacidad.html` y `/soporte.html`. Netlify sirve los archivos que existen antes de mandar todo a `index.html`.
- Las Macs de GitHub con chip Apple (`macos-15`) se saturan: el 25 dic 2026 GitHub canceló dos builds con "The job was not acquired by Runner… capacity constraints". La Mac Intel (`macos-15-intel`, también con Xcode 26.3) arrancó de inmediato y ahora es la de siempre. En Run workflow se puede elegir cualquiera de las dos.

## Cuando Apple pide información (regla 2.1) — lo aprendido con Aurelius Rest, 25 dic 2026
- "Guideline 2.1 - Information Needed" no es una falla de la app: Apple pide un video grabado en un iPhone real, para qué sirve la app, cómo entrar, servicios externos, regiones y compras. Hay que ponerlo en dos lados: la respuesta en la conversación de App Review y el campo **Notes** de App Review Information.
- **Contestar no basta.** Eduardo contestó el 21 dic con los videos y el envío se quedó cuatro días en "Rejected / Unresolved Issues" sin respuesta. Se movió hasta reenviar.
- **Cómo reenviar el mismo build:** "Resubmit to App Review" sale desactivado. Primero se toca **"Update Review"** en la página de la versión (queda "Ready for Review"), y ya se activa "Resubmit to App Review". Queda en "Waiting for Review". No pide compilar de nuevo.
- Antes de cambiar las Notes, leer las que ya están: deben decir exactamente lo que ve la cuenta de prueba (en Aurelius Rest la cuenta limitada sólo ve "Tareas"). Si las Notes prometen pantallas que la cuenta no ve, es motivo de rechazo.
- El primer prompt para la extensión es de **sólo lectura** (estado, mensajes de Apple palabra por palabra, Notes, build, forma de distribución). Nada se manda a Apple sin el visto bueno de Eduardo.
- Pendiente de saber (al 25 dic 2026): si Apple aprueba o pide la regla 3.2 (app para empleados); la app sigue como "Public" porque la solicitud de Unlisted no se ha aplicado.

## Detalles del repositorio
- El clon viene a medias (shallow): antes de mezclar ramas correr `git fetch --unshallow origin`. Si no, sale "refusing to merge unrelated histories".
- Revisar los builds con `gh api repos/<dueño>/<repo>/actions/runs/...` y los registros de cada job. Así no hay que pedirle capturas a Eduardo.

## Prompt para empezar una app nueva en otro chat
Eduardo lo pega en el chat nuevo, junto con su idea de app:

> Vamos a hacer y subir una app de iPhone a TestFlight. Antes de empezar, aplica lo aprendido con NXUS HQ: (1) La extensión de Chrome solo prepara la cuenta de Apple; dame su prompt completo en el mismo mensaje. Ese prompt crea el App ID `org.nxusai.<app>`, la app en App Store Connect y el grupo interno de TestFlight conmigo como tester, reusa la llave "NXUS HQ CI" (Key ID W3ND7CA478, Issuer 33043afe-d31c-4c7d-b6c2-f56347dc876f, Team 4VX2J74C3V) y no toca Abuelito Go, Aurelius Rest, sus llaves ni el certificado de distribución "Eduardo Ramos". (2) Compila en una Mac de GitHub Actions (macos-15, el Xcode más nuevo) con XcodeGen. Primero prueba que compila sin firmar. (3) No uses la firma automática de Xcode (falla sin iPhone registrado). Crea por la API un certificado Apple Distribution y un perfil App Store temporales, súbela con `xcodebuild -exportArchive` (destination upload) y revoca el certificado al final. Copia `hq-ios/firmar.py` y `.github/workflows/hq-ios.yml` del repo nxusai/AI-JARVIS. (4) Avísame antes de que Apple me mande el correo de "certificado revocado". (5) La llave .p8 la pego yo en GitHub Secrets con pbcopy; nunca por el chat. (6) Recuerda que la App Store pública rechaza apps que solo muestran una web (regla 4.2). La receta completa está en `docs/receta-apps-iphone.md` del repo nxusai/AI-JARVIS.
