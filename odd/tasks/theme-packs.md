# Paquetes de color (theme packs)
Rama `feat/theme-packs` (desde `v2` 1872c6d). Sin publicar sin permiso. Pruebas: `npm test`, `npm run build` en `v2/`.

## Specs
- S1: "Comencemos con la implementación, con grafito lima. Los demás serían Azul galactico, Aurora, Marte, Grafito dorado."
- S2: "mantenemos el Actual claro y oscuro y hagamos otros paquetes para la gente que quiera cambiar los tonos". Sin paquete elegido, la app se ve como hoy.
- S3: Cada paquete tiene modo claro y oscuro, con los hex del mockup aprobado v3. Marte y Aurora sin textura de fondo ("no me gusta el fondo"). Estrellas solo en Nebulosa y Azul galáctico.
- S4: Selector de paquete junto al botón claro/oscuro; se recuerda en el navegador igual que el tema. "Grafito lima" va primero entre los nuevos (supuesto: no pasa a ser el predeterminado).
- S5: Exportaciones (PNG, PDF) y colores de datos/resultados no cambian.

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
