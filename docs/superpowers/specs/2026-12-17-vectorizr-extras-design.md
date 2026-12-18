# VectoriZr: versión del DXF, tolerancia de corte y videotutoriales

Fecha: 2026-12-17 · Estado: pendiente de aprobación del dueño

## Intención y por qué

Hoy un ingeniero abre el DXF de VectoriZr en DraftSight o AutoCAD, genera el offset a mano, lo mete en un template y lo imprime en B/N. La nominal se ve en un color y las tolerancias en otro, y así se decide si el patrón llegó grande, chico o bien. Queremos que VectoriZr entregue ese archivo ya hecho y que el DXF salga en la versión que cada máquina o programa necesite.

## Alcance (tres entregas, en este orden)

1. **Versión del DXF seleccionable** y visible en el diálogo de exportar.
2. **Tolerancia de corte** (offset ± en mm) con el notch V cortado en el contorno.
3. **Videotutoriales.** Se diseñan aparte, al final, y no forman parte de este documento.

## Metas

- El usuario ve en qué versión se guarda el DXF y puede elegirla. Valor por defecto: R12, como hoy.
- Con la tolerancia activa, el DXF trae la nominal y dos offsets (+ y −), con el valor elegido (2 mm por defecto, ajustable).
- El offset incluye contorno, trazos interiores y drills. Los notches V forman parte del contorno.
- Los notches I y T no llevan offset.

## No metas y anti-metas

- No cambiar nada de lo ya aprobado cuando la tolerancia está apagada, salvo el corte del V (ver más abajo).
- No hay offsets asimétricos (+ distinto de −) en esta entrega. Con un solo valor ±.
- No tocar el SVG ni el PDF. La tolerancia es solo DXF.
- Es un fallo aunque «funcione» un DXF cuyo `ACADVER` diga 2007 sin traer la estructura de esa versión, o un offset que deje el NOK de tu imagen (triángulos sobre la línea).

## Decisiones del dueño

- Tolerancia: la nominal y las tolerancias van separadas. Todo en negro, porque se imprime en B/N.
- Notch I y notch T no llevan offset.
- Los drills y los V sí llevan offset.
- **El V se corta en el contorno siempre** que se exporta con notches. Ese contorno es la nueva nominal. Desaparece la línea recta bajo el triángulo. Es un cambio de resultado aprobado por el dueño.
- Enfoque elegido: **A**, cortar el V dentro del contorno y offsetear ese único trazo. Se descartó B (offsetear por separado y unir con booleanas) por frágil y porque produce el NOK.

## Enfoques considerados

| | Qué hace | Costo |
|---|---|---|
| **A (elegido)** | Contorno `…→a→punta→b→…`, offset con Clipper en miter | Hay que insertar `a` y `b` en el contorno, también en curvas |
| B | Offset del triángulo y del contorno por separado, y unión | Frágil, deja restos |

## Diseño

### 1. Versión del DXF
- Selector en [ExportDialog.tsx](../../../v2/src/tools/vectorizr/components/editor/ExportDialog.tsx): R12, 2000, 2004, 2007, 2010, 2013, 2018. La versión elegida se ve en el diálogo.
- [exportDxf.ts](../../../v2/src/tools/vectorizr/logic/exportDxf.ts) escribe hoy solo `HEADER` y `ENTITIES` en R12. Para cada versión debe escribir la estructura que ese formato exige: cabecera con `ACADVER` y variables propias de la versión, tablas (incluida la de capas, con color), y las secciones adicionales que pida cada versión. Si hay una librería adecuada se evalúa. Si no, se escribe a mano.
- Se recuerda la última elección (a mi criterio).
- **Verificación:** el dueño abre un archivo de cada versión en DraftSight y AutoCAD. Yo no puedo abrirlos. Las pruebas automáticas validan la estructura y el `ACADVER`.

### 2. Tolerancia de corte
- Opción en el diálogo: «Generar tolerancia» con campo numérico en mm (por defecto 2).
- **Capas con la tolerancia activa:** `NOMINAL` (contorno y trazos), `NOTCHES` (I, T y drills nominales, como hoy), `TOL +N` y `TOL -N` (offsets de contorno, trazos y drills). Todo en negro. Sin tolerancia, las capas siguen como hoy.
- Offset de polígonos con `clipper-lib` (JS puro, sin WASM, compatible con la política de seguridad actual). Esquinas en miter, como en tu imagen OK.
- Drills: círculo concéntrico con radio ±tol.
- Corte del V: insertar los extremos `a` y `b` de la base sobre el contorno (proyectados al punto más cercano, porque en una curva `a` y `b` no caen exactos), quitar el tramo entre ellos y poner `a → punta → b`. Funciona igual en el trazo activo y en los trazos guardados. Los notches I y T no cambian.
- Se aplica a la exportación de todo en un archivo y a la individual por pieza.

### 3. Mockup
La regla del dueño exige mockup antes de cualquier rediseño. Se hace un mockup breve del diálogo de exportar con los dos controles nuevos antes de escribir la interfaz.

## Pruebas (acotadas, ~100 por herramienta como tope)
- Corte del V: contorno recto, curvo, dos notches cercanos, V cerca de una esquina.
- Offset: cuadrado, pieza con V (sin triángulos sobrantes), pieza con drill, tolerancia 0, tolerancia mayor que el notch.
- DXF: `ACADVER` y estructura por cada versión; capas y nombres con tolerancia.
- Con la tolerancia apagada y sin notches, el DXF es idéntico al de hoy.

## Queda para quien construya
- Elegir librería de DXF o escribirlo a mano.
- Casos límite del corte del V (notches pegados, pieza muy delgada, offset interior que se come la pieza).
- Textos de la interfaz en ES e idiomas existentes (`i18n.ts`).
