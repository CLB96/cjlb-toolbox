# VectoriZr: versión del DXF y tolerancia de corte — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** El diálogo de exportar de VectoriZr deja elegir la versión del DXF y generar, además de la nominal, dos offsets ± (tolerancia de corte) con el notch V cortado en el contorno.

**Architecture:** La exportación DXF deja de escribirse directo desde los puntos. Un planificador (`dxfPlan`) convierte las piezas en un documento neutro (polilíneas en mm con su capa), aplicando el corte del V y el offset. Un escritor (`dxfWriter`) convierte ese documento a texto DXF de la versión elegida. R12 sigue siendo el valor por defecto y su salida, sin tolerancia ni notches, es idéntica a la de hoy.

**Tech Stack:** TypeScript, React, Zustand, Vitest, `clipper-lib` (offset de polígonos, JS puro, sin WASM), `dxf-parser` (solo desarrollo, para validar archivos en las pruebas).

**Spec:** `docs/superpowers/specs/2026-12-17-vectorizr-extras-design.md`

## Global Constraints

- Todo vive en `v2/`; comandos desde `v2/`: `npm test`, `npm run build`.
- Estilo: sin punto y coma, comillas simples, archivos de menos de 400 líneas, UTF-8.
- Los textos de la interfaz van en `v2/src/tools/vectorizr/i18n.ts` (ES y EN, mismas claves).
- Cualquier cambio de interfaz pasa antes por un mockup aprobado por el dueño (Task 5).
- Unas 100 pruebas esenciales por herramienta como tope; sin matrices enormes.
- La Y NO se invierte al exportar. Coordenadas del DXF con 6 decimales, en mm (`px * scaleFactor`).
- Versión por defecto: R12 (`AC1009`). Sin tolerancia y sin notches, el DXF es idéntico al de hoy.
- SVG y PDF no cambian. El notch V sigue dibujándose como triángulo en el SVG.
- Notches I y T y drills nominales siguen en la capa `NOTCHES`. I y T no llevan offset.
- Tolerancia: un solo valor ± (simétrico), en mm, por defecto 2, máximo 20. Todo en negro (sin colores de capa).
- Se trabaja en una rama nueva (`feat/vectorizr-extras`) cortada de `v2`. Un push a `v2` publica el sitio: no se hace push ni merge sin preguntar al dueño.

## Review Focus

- Tolerancia vacía, cero, negativa o no numérica: se usa el valor por defecto (2), igual que los demás campos numéricos.
- Tolerancia mayor que la mitad de la parte más delgada: el offset interior desaparece o se parte en varios polígonos; no debe fallar ni escribir polilíneas vacías.
- Dos notches V encimados o muy cercanos: el segundo se omite y el contorno sigue siendo un polígono válido.
- V sobre un tramo Bezier o pegado a una esquina: los extremos `a` y `b` se proyectan sobre el contorno y el resultado no cruza sobre sí mismo.
- Trazos guardados (agujeros o contornos interiores): cada trazo se offsetea como figura propia, como haría AutoCAD, y los V de un trazo guardado se cortan en ese trazo (`notch.pathIndex`).

---

### Task 1: Offset de polígonos

**Files:**
- Create: `v2/src/tools/vectorizr/logic/offset.ts`
- Create: `v2/src/tools/vectorizr/logic/offset.test.ts`
- Create: `v2/src/tools/vectorizr/logic/clipper-lib.d.ts` (declaración mínima del módulo, que no trae tipos)
- Modify: `v2/package.json` (dependencias `clipper-lib`; `dxf-parser` en devDependencies)

**Interfaces:**
- Produces: `offsetClosed(points: ImagePoint[], delta: number): ImagePoint[][]` y `clampTolerance(v: unknown): number`, más las constantes `DEFAULT_TOLERANCE = 2` y `MAX_TOLERANCE = 20`.

- [ ] **Step 1: Instalar** `clipper-lib` y, como desarrollo, `dxf-parser` (`npm install clipper-lib` y `npm install -D dxf-parser`).
- [ ] **Step 2: Escribir las pruebas que fallan** en `offset.test.ts`:
  - `offsetClosed` de un cuadrado de 100 mm con `+2` da un solo polígono cuyo ancho es 104 y con las esquinas en punta (4 vértices).
  - Con `-2` da un cuadrado de 96. El resultado es el mismo con el cuadrado en sentido horario o antihorario.
  - Con `-60` sobre ese cuadrado devuelve `[]`.
  - Con `0` devuelve el mismo polígono.
  - `clampTolerance('')`, `0`, `-3` y `'abc'` dan 2; `2.5` da 2.5; `99` da 20.
- [ ] **Step 3: Ejecutar** `npx vitest run src/tools/vectorizr/logic/offset.test.ts` y comprobar que falla por módulo inexistente.
- [ ] **Step 4: Implementar** `offsetClosed` con `ClipperOffset`: multiplicar por 1000 para trabajar con enteros, unión en miter con límite 10 (para que la punta del V quede afilada), normalizar la orientación antes de offsetear para que `+` crezca siempre, y devolver cada polígono resultante en las unidades originales. Implementar `clampTolerance` con el mismo estilo que `clampDiameter` en `drills.ts`.
- [ ] **Step 5: Ejecutar** el mismo archivo de pruebas y comprobar que pasan.
- [ ] **Step 6: Commit** `feat(vectorizr): offset de polígonos para la tolerancia de corte`.

### Task 2: Corte del notch V en el contorno

**Files:**
- Create: `v2/src/tools/vectorizr/logic/notchCarve.ts`
- Create: `v2/src/tools/vectorizr/logic/notchCarve.test.ts`

**Interfaces:**
- Consumes: `flattenContour` (`contourPath.ts`), `notchGeometry` (`notches.ts`: `{type, base, tip, a?, b?}` en píxeles).
- Produces: `carveVNotches(contour: ContourPoint[], notches: Notch[], scaleFactor: number): ImagePoint[]`. Devuelve el contorno aplanado y cerrado, en píxeles, con cada V cortado; ignora los notches que no son V. Sin notches V devuelve exactamente `flattenContour(contour)`.

- [ ] **Step 1: Escribir las pruebas que fallan** en `notchCarve.test.ts`:
  - Cuadrado de 100×100 con un V en el centro del lado superior, profundidad 10 y escala 1: el resultado tiene 7 puntos, que son las 4 esquinas más `a`, `tip` y `b` en orden de recorrido, y no hay ningún punto entre `a` y `b` sobre el lado.
  - El área del resultado es menor que la del cuadrado en el área del triángulo (25).
  - Un notch I o T no cambia el contorno.
  - Dos V a menos de media profundidad entre sí: se corta solo el primero.
  - V sobre un tramo Bezier: `a` y `b` quedan sobre el contorno aplanado (distancia < 0.01) y el polígono no se cruza sobre sí mismo.
  - V con el mismo contorno en sentido horario y antihorario deja el vértice en el interior en ambos casos.
- [ ] **Step 2: Ejecutar** el archivo y comprobar que falla.
- [ ] **Step 3: Implementar `carveVNotches`.** Aplanar, y por cada V calcular su geometría. Proyectar `a` y `b` sobre el polígono (tramo más cercano y parámetro) y tomar el recorrido más corto entre ambos. Reemplazar ese recorrido por `a' → tip → b'`, en el orden de avance del polígono. Procesar los notches por posición a lo largo del contorno y omitir el que se encime con otro ya cortado.
- [ ] **Step 4: Ejecutar** el archivo y comprobar que pasa.
- [ ] **Step 5: Commit** `feat(vectorizr): cortar la base del notch V en el contorno`.

### Task 3: Escritor DXF por versión

**Files:**
- Create: `v2/src/tools/vectorizr/logic/dxfDocument.ts` (tipos y constantes)
- Create: `v2/src/tools/vectorizr/logic/dxfWriter.ts`
- Create: `v2/src/tools/vectorizr/logic/dxfWriter.test.ts`

**Interfaces:**
- Produces, en `dxfDocument.ts`:
  - `type DxfVersion = 'R12' | '2000' | '2004' | '2007' | '2010' | '2013' | '2018'`
  - `DXF_VERSIONS: readonly DxfVersion[]` en ese orden y `DEFAULT_DXF_VERSION: DxfVersion = 'R12'`
  - `ACADVER: Record<DxfVersion, string>` con `AC1009`, `AC1015`, `AC1018`, `AC1021`, `AC1024`, `AC1027`, `AC1032`
  - `interface DxfPolyline { layer: string; points: ImagePoint[]; closed: boolean }` con los puntos ya en mm
  - `interface DxfDocument { polylines: DxfPolyline[] }`
- Produces, en `dxfWriter.ts`: `writeDxf(doc: DxfDocument, version: DxfVersion): string`.

- [ ] **Step 1: Escribir las pruebas que fallan** en `dxfWriter.test.ts`:
  - Para cada versión, la cabecera contiene `$ACADVER` con su código.
  - R12: la salida es idéntica byte a byte a `pointsToDxf(square, 1, [])` de `exportDxf.ts` para un documento equivalente (`POLYLINE`, `VERTEX`, `SEQEND`, sin tablas).
  - 2000 y posteriores: la salida se lee con `dxf-parser` sin error, trae las capas usadas, cada polilínea como `LWPOLYLINE` cerrada o abierta con sus vértices en mm con 6 decimales, y termina en `EOF`.
  - 2000 y posteriores: todos los handles (código 5) son únicos y cada entidad lleva su marcador de subclase.
  - Un documento sin polilíneas produce un archivo válido por versión.
- [ ] **Step 2: Ejecutar** el archivo y comprobar que falla.
- [ ] **Step 3: Implementar R12** como hoy: solo `HEADER` (`$ACADVER`) y `ENTITIES`.
- [ ] **Step 4: Implementar 2000 y posteriores** con una sola estructura parametrizada por `ACADVER`: `HEADER` (`$ACADVER`, `$HANDSEED`, y `$DWGCODEPAGE` o su equivalente UTF-8 en 2007+), `CLASSES` vacía, `TABLES` completas (`VPORT`, `LTYPE` con `Continuous`, `LAYER` con las capas usadas más la `0`, `STYLE`, `VIEW`, `UCS`, `APPID` con `ACAD`, `DIMSTYLE`, `BLOCK_RECORD`), `BLOCKS` con `*Model_Space` y `*Paper_Space`, `ENTITIES` con `LWPOLYLINE` y `OBJECTS` con el diccionario raíz. Todos los objetos llevan handle único. Todas las capas con color 7 (negro al imprimir).
- [ ] **Step 5: Ejecutar** el archivo y comprobar que pasa.
- [ ] **Step 6: Commit** `feat(vectorizr): escritor DXF para R12 a 2018`.

### Task 4: Planificador de la exportación con tolerancia

**Files:**
- Create: `v2/src/tools/vectorizr/logic/dxfPlan.ts`
- Create: `v2/src/tools/vectorizr/logic/dxfPlan.test.ts`
- Modify: `v2/src/tools/vectorizr/logic/notchExport.ts` (`notchPolylines` acepta `opts?: { skipV?: boolean }`; sin opciones se comporta como hoy)
- Modify: `v2/src/tools/vectorizr/logic/exportPieces.ts`
- Modify: `v2/src/tools/vectorizr/logic/exportDxf.ts` (nueva `downloadDxfDocument(doc, version, filename)`; `downloadDxf` se elimina si queda sin uso)

**Interfaces:**
- Consumes: `carveVNotches`, `offsetClosed`, `clampTolerance`, `writeDxf`, `drillPolyline`/`drillRadiusPx`, `notchPolylines`.
- Produces:
  - `interface ExportOptions { withNotches: boolean; dxfVersion: DxfVersion; tolerance: number | null }` y `DEFAULT_EXPORT_OPTIONS` con `{ withNotches: false, dxfVersion: 'R12', tolerance: null }`, en `exportPieces.ts`.
  - `buildDxfDocument(pieces: PieceGeometry[], scaleFactor: number, opts: ExportOptions): DxfDocument`, con `PieceGeometry = Pick<Piece, 'contourPoints' | 'paths' | 'notches' | 'drills'>`. El contorno de la primera pieza es el trazo activo.
  - `exportAllInOne(format, pieces, scaleFactor, opts?: ExportOptions)` y `exportIndividual(...)` con la misma firma nueva (el parámetro booleano `withNotches` se sustituye por `opts`).

- [ ] **Step 1: Escribir las pruebas que fallan** en `dxfPlan.test.ts`:
  - Sin notches ni tolerancia, el documento produce con `writeDxf(..., 'R12')` el mismo texto que `pointsToDxf` de hoy, con las mismas capas (`0`, `1`, `2`…) y el mismo orden.
  - Con notches y sin tolerancia: el contorno trae el V cortado, la capa `NOTCHES` trae I, T y drills, y ya no hay triángulo V en `NOTCHES`.
  - Con tolerancia 2 en un cuadrado de 100 mm: las capas son `NOMINAL`, `TOL +2` y `TOL -2`; el offset exterior mide 104 y el interior 96.
  - Con tolerancia y un drill de 3 mm de diámetro: `TOL +2` trae un círculo de radio 3.5 y `TOL -2` ninguno (el radio quedaría en −0.5); con un drill de 10 mm trae radios 7 y 3.
  - Con tolerancia, el notch I y el notch T no aparecen en `TOL +2` ni en `TOL -2`, y el V sí forma parte del offset del contorno.
  - Con tolerancia, cada trazo guardado se offsetea como figura propia, y un V con `pathIndex` se corta en ese trazo.
  - Tolerancia 60 en un cuadrado de 100: no hay polilíneas en `TOL -60` y no falla.
  - Lista de piezas vacía o contorno de menos de 2 puntos: documento sin polilíneas.
  - Exportación individual: el documento de cada pieza usa solo su contorno como trazo activo.
- [ ] **Step 2: Ejecutar** el archivo y comprobar que falla.
- [ ] **Step 3: Implementar `buildDxfDocument`.** Armar la lista de trazos en el orden actual (los trazos guardados de la primera pieza, luego los de las demás con su contorno, y al final el contorno activo en la capa `0`). Sin tolerancia las capas son las de hoy. Con tolerancia, nominal en `NOMINAL` y offsets en `TOL +N` y `TOL -N`, con `N` escrito con `formatMm`. Con notches, cada trazo se corta con `carveVNotches` usando los notches que le pertenecen (`notch.pathIndex`), y I, T y drills van en `NOTCHES` usando `notchPolylines(..., { skipV: true })`. Con tolerancia, los drills añaden su círculo con radio ± tolerancia (omitido si el radio resultante es 0 o negativo). Convertir todo a mm antes de offsetear y omitir polígonos de menos de 3 puntos.
- [ ] **Step 4: Cablear `exportPieces.ts`:** DXF usa `buildDxfDocument` + `downloadDxfDocument`; SVG y PDF mantienen su camino con `opts.withNotches`. Actualizar los usos de `exportAllInOne` y `exportIndividual`.
- [ ] **Step 5: Ejecutar** `npx vitest run src/tools/vectorizr/logic` y `npm run build`, y comprobar que todo pasa.
- [ ] **Step 6: Commit** `feat(vectorizr): exportar DXF con tolerancia de corte y V cortado`.

### Task 5: Mockup del diálogo de exportar (punto de aprobación)

**Files:**
- Create: `odd/mockups/vectorizr-exportar.html`

- [ ] **Step 1: Hacer el mockup** del diálogo de exportar con el estilo actual: la casilla existente «Agregar features», un selector «Versión del DXF» (R12 por defecto, con la versión visible), la casilla «Generar tolerancia de corte» y su campo numérico «± mm» (2 por defecto), y un texto de ayuda que diga qué capas se generarán.
- [ ] **Step 2: Abrirlo en el navegador y mostrarlo al dueño.** No se sigue con la Task 6 hasta que lo apruebe.
- [ ] **Step 3: Commit** `docs(vectorizr): mockup del diálogo de exportar`.

### Task 6: Interfaz de exportar

**Files:**
- Modify: `v2/src/tools/vectorizr/components/editor/ExportDialog.tsx`
- Modify: `v2/src/tools/vectorizr/i18n.ts` (claves nuevas en ES y EN)
- Modify: `v2/src/tools/vectorizr/components/HelpPanel.tsx` (texto de ayuda de exportar)
- Create: `v2/src/tools/vectorizr/logic/dxfPrefs.ts` con `loadDxfVersion(): DxfVersion` y `saveDxfVersion(v: DxfVersion): void` (localStorage, con valor por defecto si falta, está corrupto o no hay almacenamiento)
- Create: `v2/src/tools/vectorizr/logic/dxfPrefs.test.ts`
- Modify: `v2/src/tools/vectorizr/VectorizrTool.test.tsx` (o un test nuevo del diálogo)

**Interfaces:**
- Consumes: `DXF_VERSIONS`, `DEFAULT_EXPORT_OPTIONS`, `ExportOptions`, `clampTolerance`, `DEFAULT_TOLERANCE`, `formatMm`.

- [ ] **Step 1: Escribir las pruebas que fallan:** `loadDxfVersion` devuelve `R12` sin valor guardado y con un valor inválido, y devuelve lo guardado si es válido. El diálogo muestra el selector con la versión actual y los 7 valores, muestra el campo de tolerancia solo con la casilla activa, y al exportar pasa a `exportAllInOne` las opciones elegidas (`tolerance: null` con la casilla apagada, el valor con `clampTolerance` con la casilla activa).
- [ ] **Step 2: Ejecutar** y comprobar que fallan.
- [ ] **Step 3: Implementar** según el mockup aprobado. Las opciones de DXF (versión y tolerancia) se muestran solo para los botones DXF. Al cerrar el diálogo se reinicia la tolerancia como el resto de opciones; la versión se recuerda. El texto de `notchLayerHint` se actualiza para decir que el notch V se corta en el contorno del DXF.
- [ ] **Step 4: Ejecutar** `npm test` y `npm run build`, y comprobar que todo pasa.
- [ ] **Step 5: Commit** `feat(vectorizr): selector de versión y tolerancia en el diálogo de exportar`.

### Task 7: Verificación con el dueño

- [ ] **Step 1: Generar un DXF de cada versión** con una pieza que tenga V, T, I y un drill, y con tolerancia 2, y dejar los archivos en una carpeta del proyecto (fuera de git).
- [ ] **Step 2: El dueño abre cada archivo en DraftSight y AutoCAD** y confirma: que abre sin avisos, que se ven las tres capas, que el V está cortado y que el offset coincide con lo que hace a mano. Lo que falle se corrige en una vuelta.
- [ ] **Step 3: Preguntar al dueño antes de hacer merge o push a `v2`.** Un push publica el sitio.

---

## Autorevisión

- Cobertura de la especificación: versión visible y seleccionable (Tasks 3 y 6); tolerancia ± ajustable con capas (Tasks 1 y 4); offset de contorno, trazos y drills, y V cortado (Tasks 2 y 4); I y T sin offset (Task 4); solo DXF (Task 4); mockup antes de la interfaz (Task 5); videos fuera de este plan.
- Consistencia de tipos: `ExportOptions`, `DxfVersion`, `DxfDocument`, `buildDxfDocument`, `writeDxf` y `offsetClosed` se definen una vez y se usan con los mismos nombres.
- Decisión mía (no del dueño): los trazos guardados se offsetean como figura propia, así que en un agujero `TOL +N` lo agranda. Hay que confirmarlo con el dueño en la Task 7.
- Decisión mía: las capas se llaman `NOMINAL`, `TOL +N` y `TOL -N`, y la versión elegida se recuerda entre sesiones.
