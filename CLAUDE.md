# Preferencias de trabajo (NXUS AI)

- Hablar siempre en español, claro y sin tecnicismos.

## Voz en videos
- **Toda voz se hace con ElevenLabs**, directo en `api.elevenlabs.io` (la clave ya está en el ambiente; se manda en el encabezado `xi-api-key` y la pone el proxy, no hay que pedirla).
- No usar la voz de Higgsfield. Higgsfield es sólo para imágenes y video; la voz de ElevenLabs se junta con lo que salga de Higgsfield.
- Voz por omisión: «Alejandro – Corporate and Elegant» (`sDh3eviBhiuHKi0MjTNq`), modelo `eleven_multilingual_v2`, `language_code: es`; pasar `previous_text`/`next_text` para que las frases suenen continuas.
- Sincronización: una voz por escena; cada pantalla dura lo que dura su voz. Recortar silencios de inicio y fin, entrar la voz justo al terminar la transición y dejar menos de 1 s entre escenas. Revisar con transcripción (faster-whisper) que cada voz diga su texto.

## Proyecto crédito y cobranza (Nexus Capital)
- Lo que manda el cliente se sube al Drive en «Emmanuel – correcciones (Nexus Capital)», una carpeta por entrega: «Lote N – fecha».
- No subir al repositorio archivos con datos reales de clientes (Excel, audios, videos del cliente).
