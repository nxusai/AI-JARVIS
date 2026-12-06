# Teaser de reinauguración (16.5 s, 9:16)

`Aurelius-Teaser.mp4` es el video terminado. Todo se hace con código; lo único que gasta es la voz (ElevenLabs, unos 130 caracteres).

- `escena.html`: la animación. `window.render(t)` dibuja el segundo `t`; los tiempos están en la constante `T`.
- `tomar.cjs`: saca los cuadros a 30 por segundo con Playwright.
- `musica.py`: música y efectos originales (numpy). Usa los mismos tiempos que `T`.
- `armar.sh`: voz a -15 LUFS, mezcla aparte con la música agachada y unión con los cuadros (-14 LUFS).
- `voz/l1..l4.mp3`: la narración, voz "AURELIUS VOZ" de ElevenLabs (`KXlmtU1aXoQONRn0P1X9`, modelo `eleven_multilingual_v2`, stability 0.38, similarity 0.8, style 0.35).

## Rehacerlo
```bash
cd aurelius-contenido && python3 -m http.server 8766 --bind 127.0.0.1 &
V=/ruta/de/trabajo; mkdir -p $V && cp -r video-teaser/voz $V/
python3.12 -m venv $V/venv && $V/venv/bin/pip install numpy scipy soundfile faster-whisper
cd video-teaser && node tomar.cjs $V/prueba 0,3.4,6.3,9,11,15   # fotos de prueba
node tomar.cjs $V/cuadros && $V/venv/bin/python musica.py $V/musica.wav
V=$V SALIDA=Aurelius-Teaser.mp4 bash armar.sh
```

## Guion
| Segundo | Voz | En pantalla |
|---|---|---|
| 0.0 | "Coacalco... cerramos las puertas." | La mirada del busto, "CERRAMOS LAS PUERTAS." y las puertas se cierran |
| 3.1 | "Y no fue para descansar." | Tres destellos por la rendija: luz, laurel y barba del logo |
| 5.3 | "Algo se está levantando." | Las puertas se abren: el busto a contraluz sobre la madera |
| 8.2 | (sin voz) | Cuenta regresiva V, IV, III, II, I |
| 10.2 | (silencio) | Negro |
| 10.7 | "Viernes once de diciembre... La conquista continúa." | "XI · XII", la fecha y la frase |
| 14.3 | | "AURELIUS", y en grande "REAPERTURA / PRÓXIMAMENTE" (sin firma de NXUS: Eduardo la quitó) |
