# Prompt para Claude in Chrome · SQL 26 (aval, antigüedad del negocio y CURP en mayúsculas)

Corre un solo archivo. No borra clientes, créditos, pagos, documentos ni peticiones. Se puede volver a correr sin problema.

Qué activa:

- **Aval**: cada solicitud dice si el crédito lleva aval. Si lo lleva, se capturan sus datos, sus documentos y su video de aceptación desde la captura. Mesa de control lo autoriza, pide correcciones o lo rechaza. Sin aval autorizado no se autoriza el crédito y sin su pagaré firmado no se entrega el dinero.
- **Antigüedad del negocio**: dato opcional de la solicitud (no frena el envío a mesa).
- **CURP en mayúsculas**: clientes, avales y personal. Las que ya estén en minúsculas se corrigen solas.

Mientras este archivo no se corra, el sitio sigue funcionando igual que hoy y no muestra nada del aval.

```
Trabaja SOLO en Supabase, organización "Credito y Cobranza", proyecto "credito-cobranza". No abras ni toques ningún otro proyecto u organización. No copies, muestres ni escribas contraseñas ni claves secretas en ningún lado. No cambies ninguna otra configuración.

Objetivo: correr UN archivo SQL en el SQL Editor del proyecto. Si da error, DETENTE, no lo arregles y dame el mensaje exacto.

1. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/26_aval.sql
2. Copia el archivo COMPLETO con el botón "Copy raw file" de esa página y pégalo, sin cambiar nada, en una consulta nueva del SQL Editor ("New query"). Comprueba que el texto del editor sea igual al archivo: empieza con "-- Sistema de crédito y cobranza · Aval del crédito, antigüedad del negocio y CURP en mayúsculas (NXUS AI)" y termina con "(select count(*) from public.solicitudes) as solicitudes;". Si se pegó otra cosa, borra el editor y vuelve a copiar.
3. Da clic en "Run". Si aparece un aviso, elige la opción que corre la consulta (es esperado: agrega columnas, funciones y candados; no borra datos).
4. Dame la fila de verificación completa, tal como salió: columnas · funciones · candados · no_autoriza_sin_aval · no_entrega_sin_pagare · pagare_se_corrige · curp_en_minusculas · solicitudes_con_aval · solicitudes.

No guardes la consulta. Cierra la pestaña de GitHub.
```

Lo que debe salir: `columnas 7 · funciones 6 · candados 5 · no_autoriza_sin_aval 1 · no_entrega_sin_pagare 1 · pagare_se_corrige 1 · curp_en_minusculas 0 · solicitudes_con_aval 0`. La última columna, `solicitudes`, es cuántas solicitudes hay hoy en el sistema.

---

# Prompt · SQL 27 (la antigüedad del negocio ya no frena el envío a mesa)

Sólo hace falta si el archivo 26 se corrió antes del 22 dic por la tarde (cuando todavía traía ese candado). No borra ni cambia datos.

```
Trabaja SOLO en Supabase, organización "Credito y Cobranza", proyecto "credito-cobranza". No abras ni toques ningún otro proyecto u organización. No copies, muestres ni escribas contraseñas ni claves secretas en ningún lado. No cambies ninguna otra configuración.

Objetivo: correr UN archivo SQL en el SQL Editor del proyecto. Si da error, DETENTE, no lo arregles y dame el mensaje exacto.

1. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/27_antiguedad_opcional.sql
2. Copia el archivo COMPLETO con el botón "Copy raw file" de esa página y pégalo, sin cambiar nada, en una consulta nueva del SQL Editor ("New query"). Comprueba que el texto del editor sea igual al archivo: empieza con "-- Sistema de crédito y cobranza · La antigüedad del negocio ya no frena el envío a mesa de control (NXUS AI)" y termina con "(select count(*) from public.solicitudes) as solicitudes;". Si se pegó otra cosa, borra el editor y vuelve a copiar.
3. Da clic en "Run". Si aparece un aviso, elige la opción que corre la consulta (es esperado: vuelve a definir una función; no borra datos).
4. Dame la fila de verificación completa, tal como salió: pide_antiguedad · candado_del_aval · pendientes_sin_antiguedad · pendientes_de_enviar · solicitudes.

No guardes la consulta. Cierra la pestaña de GitHub.
```

Lo que debe salir: `pide_antiguedad 0 · candado_del_aval 1`. Las otras columnas son conteos de ese momento.

---

# Prompt · SQL 28 («Corregir datos» vuelve a guardar)

Hace falta siempre que se haya corrido el archivo 26 antes del 22 dic por la noche. Sólo da un permiso; no borra ni cambia datos.

```
Trabaja SOLO en Supabase, organización "Credito y Cobranza", proyecto "credito-cobranza". No abras ni toques ningún otro proyecto u organización. No copies, muestres ni escribas contraseñas ni claves secretas en ningún lado. No cambies ninguna otra configuración.

Objetivo: correr UN archivo SQL en el SQL Editor del proyecto. Si da error, DETENTE, no lo arregles y dame el mensaje exacto.

1. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/28_corregir_datos_con_aval.sql
2. Copia el archivo COMPLETO con el botón "Copy raw file" de esa página y pégalo, sin cambiar nada, en una consulta nueva del SQL Editor ("New query"). Comprueba que el texto del editor sea igual al archivo: empieza con "-- Sistema de crédito y cobranza · «Corregir datos» vuelve a guardar (permiso sobre los datos nuevos de la solicitud) (NXUS AI)" y termina con "as personas_con_permiso_de_mesa;". Si se pegó otra cosa, borra el editor y vuelve a copiar.
3. Da clic en "Run". Si aparece un aviso, elige la opción que corre la consulta (es esperado: da un permiso; no borra datos).
4. Dame la fila de verificación completa, tal como salió, con los nombres de las columnas: datos_que_ya_se_corrigen · candados_abiertos_por_error · pide_antiguedad · solicitudes_por_estado · solicitudes_con_aval · usuarios_activos_por_cargo · cargos_que_revisan_en_mesa · personas_con_permiso_de_mesa.

No guardes la consulta. Cierra la pestaña de GitHub.
```

Lo que debe salir: `datos_que_ya_se_corrigen 3 · candados_abiertos_por_error 0 · pide_antiguedad 0`. Las demás columnas son un retrato de ese momento (cuántas solicitudes hay en cada paso y quién revisa en mesa).
