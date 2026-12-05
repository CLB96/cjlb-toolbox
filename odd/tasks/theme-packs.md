# Paquetes de color (theme packs)
Rama `feat/theme-packs` (desde `v2` 1872c6d). Sin publicar sin permiso. Pruebas: `npm test`, `npm run build` en `v2/`.

## Specs
- S1: "Comencemos con la implementación, con grafito lima. Los demás serían Azul galactico, Aurora, Marte, Grafito dorado."
- S2: "mantenemos el Actual claro y oscuro y hagamos otros paquetes para la gente que quiera cambiar los tonos". Sin paquete elegido, la app se ve como hoy.
- S3: Cada paquete tiene modo claro y oscuro, con los hex del mockup aprobado v3. Marte y Aurora sin textura de fondo ("no me gusta el fondo"). Estrellas solo en Nebulosa y Azul galáctico.
- S4: Selector de paquete junto al botón claro/oscuro; se recuerda en el navegador igual que el tema. "Grafito lima" va primero entre los nuevos (supuesto: no pasa a ser el predeterminado).
- S5: "al generar los resumenes ejecutivos y png el resumen sigue descargandose en nebulosa en tema oscuro" (L3): deben usar el paquete elegido. Colores de datos/resultados no cambian.

## Tasks
- T1 (S1,S2,S3) tokens por paquete · inline · hecho (commit feat de paquetes)
- T2 (S4) estado y selector · inline · hecho (commit feat de paquetes)
- T3 (S3,S5) gráficas y colores fijos de interfaz · inline · hecho (commit feat de paquetes)
- T4 pruebas, build, revisión visual · inline · hecho: pruebas, build y revisión visual del dueño

## Log
- L1 (2026-12-05): "Comencemos con la implementación, con grafito lima. Los demás serían Azul galactico, Aurora, Marte, Grafito dorado."
- Evidencia: `npm run build` OK. `vitest run --testTimeout=20000`: 1121 pasan, 13 omitidas, 1 falla (integración Bondline, pasa 2/2 sola; falla por carga). Con timeout por defecto fallan 2 por carga (Bondline y Gantt B4).
- Contraste: `--accent-2` oscuro de Azul galáctico pasó de #5b6cff a #5e70ff para cumplir AA con texto de botón.
- GageFlow: sus gráficas ahora se redibujan al cambiar de tema o paquete.
- Revisión visual (L2) hecha por el dueño en una vista temporal sin inicio de sesión, ya borrada.
- L2 (2026-12-05): "Ya está corriendo y se ven bien."
- L3 (2026-12-05): "Publica, pero vi dos problemas, uno está relacionado al cambio de colores y el otro parece un problema que ya estaba. en el despliegue de menú se genera esta falla. por otra parte, la nueva falla (detectada en localhost), al generar los resumenes ejecutivos y png el resumen sigue descargandose en nebulosa en tema oscuro."
- Publicado `1e2deba` en `v2` (L3).
- S5 cambia por L3: las exportaciones PNG usan los colores del paquete elegido; los colores de datos y estados siguen igual y Nebulosa exporta como antes. El modo claro/oscuro de cada exportación se conserva.
- T5 (S5) `theme/exportTint.ts` en los canvas de exportación · inline · hecho.
- T6 menú círculo: el cuadro sigue el alto de los despliegues (paquete y usuario) · inline · hecho.
- Evidencia: build OK; 1126 pruebas pasan, 13 omitidas (`--testTimeout=20000`). Sin revisión visual todavía.
- L4 (2026-12-05): "Funciona ahora con todos los colores pero únicamente en sus versiones oscuras, en capaflow si funcionan ambas oscura y clara. En Gantt Tracker hay una falla donde todas las paginas oscuras muestran una sección en tono nebulosa oscura."
- T7 (S5, L4) PNG de Bondline, GapCheck y GageFlow siguen el modo claro, también en Nebulosa, con su logo claro (`theme/exportLight.ts`) · inline · hecho.
- T8 (S3, L4) Gantt: encabezado y dona usan el tono del paquete; VectoriZr: lienzo y menú de muescas también · inline · hecho.
- Evidencia: build OK; 1129 pruebas pasan, 13 omitidas. Revisión visual del dueño pendiente.
- L5 (2026-12-05): "Ya lo vi, se ve bien Ahora sólo corregiría un pequeño error que tiene gapcheck. Cuando genero el PNG a veces se encogen los valores porcentuales en la tabla al lado derecho"
- T9 (L5, error anterior a los paquetes) GapCheck: el eje de compresión toma el rango del eje de espesor desde el primer dibujo · inline · hecho. RED: rango [0, 1.1] contra [0.94, 1.1]; GREEN: GapCheck 80 pasan.
- Evidencia: build OK; suite 1129 pasan, 13 omitidas, 1 falla por carga (VectoriZr, pasa 69/69 sola dos veces).
