// Iconos del editor (opción B aprobada): trazo de una tinta (currentColor) y el detalle clave en color de acento.
// Compartidos por todas las herramientas; rejilla de 24 px. El color lo ponen las clases .vz-ico de icon.css.
import './icon.css'

export type IconName =
  | 'select' | 'edit' | 'segment' | 'add' | 'eraser' | 'trash' | 'measure'
  | 'undo' | 'redo' | 'back' | 'fit' | 'zout' | 'zin' | 'rotl' | 'rotr'
  | 'path' | 'piece' | 'export' | 'home' | 'eye' | 'plus' | 'minus' | 'close' | 'check' | 'next' | 'chevd' | 'chevr'
  | 'folder' | 'settings' | 'history' | 'upload' | 'pin' | 'timer' | 'down' | 'up' | 'bolt'
  | 'layers' | 'drop' | 'flag' | 'alert' | 'wrench' | 'move' | 'snow'
  | 'file' | 'chart' | 'table' | 'target'
  | 'copy' | 'comment' | 'block' | 'alarm' | 'calendar' | 'image'

interface Def {
  /** Trazos en el color del texto. */
  main: string[]
  /** Detalle en color de acento. */
  acc?: string[]
  /** Círculos en el color del texto: [cx, cy, r]. */
  circ?: [number, number, number][]
  /** Círculo punteado (agujero). */
  dashedCirc?: boolean
  /** Puntos rellenos en color de acento: [cx, cy]. */
  dots?: [number, number][]
  /** Los trazos de acento van punteados (asas de una curva). */
  dashedAcc?: boolean
}

const TRASH = ['M3 6h18', 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6', 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2']

const DEFS: Record<IconName, Def> = {
  select: { main: ['M4 4 11 21l2.5-7.5L21 11z'] },
  edit: { main: ['M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z'], acc: ['m15 5 4 4'] },
  segment: { main: ['M4 19C6 5 18 5 20 19'], acc: ['M4 19 6.5 8', 'M20 19 17.5 8'], dots: [[4, 19], [20, 19]], dashedAcc: true },
  add: { main: [], circ: [[9, 15, 3.5]], acc: ['M18 3v6', 'M15 6h6'] },
  eraser: { main: ['m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21', 'M22 21H7'], acc: ['m5 11 9 9'] },
  trash: { main: TRASH, acc: ['M10 11v6', 'M14 11v6'] },
  measure: {
    main: ['M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z'],
    acc: ['m14.5 12.5 2-2', 'm11.5 9.5 2-2', 'm8.5 6.5 2-2', 'm17.5 15.5 2-2'],
  },
  undo: { main: ['M9 14 4 9l5-5'], acc: ['M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11'] },
  redo: { main: ['m15 14 5-5-5-5'], acc: ['M20 9H9.5A5.5 5.5 0 0 0 4 14.5v0A5.5 5.5 0 0 0 9.5 20H13'] },
  back: { main: ['m12 19-7-7 7-7'], acc: ['M19 12H5'] },
  fit: { main: ['M8 3H5a2 2 0 0 0-2 2v3', 'M21 8V5a2 2 0 0 0-2-2h-3', 'M3 16v3a2 2 0 0 0 2 2h3', 'M16 21h3a2 2 0 0 0 2-2v-3'], acc: ['M9 9h6v6H9z'] },
  zout: { main: ['m21 21-4.3-4.3'], circ: [[11, 11, 7]], acc: ['M8 11h6'] },
  zin: { main: ['m21 21-4.3-4.3'], circ: [[11, 11, 7]], acc: ['M11 8v6', 'M8 11h6'] },
  rotl: { main: ['M3 3v5h5'], acc: ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8'] },
  rotr: { main: ['M21 3v5h-5'], acc: ['M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8'] },
  eye: { main: ['M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0'], acc: ['M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0'] },
  plus: { main: ['M5 12h14'], acc: ['M12 5v14'] },
  minus: { main: ['M5 12h14'] },
  check: { main: [], acc: ['M20 6 9 17l-5-5'] },
  next: { main: ['m12 5 7 7-7 7'], acc: ['M5 12h14'] },
  chevd: { main: ['m6 9 6 6 6-6'] },
  chevr: { main: ['m9 6 6 6-6 6'] },
  folder: { main: ['M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z'], acc: ['M2 9h20'] },
  settings: { main: ['M21 4h-7', 'M10 4H3', 'M21 12h-9', 'M8 12H3', 'M21 20h-5', 'M12 20H3'], acc: ['M14 2v4', 'M8 10v4', 'M16 18v4'] },
  history: { main: ['M3 3v5h5', 'M3.05 13A9 9 0 1 0 6 5.3L3 8'], acc: ['M12 7v5l4 2'] },
  upload: { main: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4'], acc: ['m17 8-5-5-5 5', 'M12 3v12'] },
  pin: { main: ['M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z'], acc: [], circ: [[12, 10, 3]] },
  timer: { main: ['M10 2h4'], circ: [[12, 14, 8]], acc: ['M12 14l3-3'] },
  down: { main: ['m6 14 6 6 6-6'], acc: ['M12 4v16'] },
  up: { main: ['m18 10-6-6-6 6'], acc: ['M12 20V4'] },
  bolt: { main: ['M13 2 3 14h9l-1 8 10-12h-9l1-8z'] },
  layers: { main: ['M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z'], acc: ['M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12', 'M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17'] },
  drop: { main: ['M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z'], acc: ['M9.5 15a2.5 2.5 0 0 0 2.5 2.5'] },
  flag: { main: ['M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z'], acc: ['M4 22v-7'] },
  alert: { main: ['m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3'], acc: ['M12 9v4', 'M12 17h.01'] },
  wrench: { main: ['M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z'] },
  move: { main: ['m5 9-3 3 3 3', 'm9 5 3-3 3 3', 'm15 19-3 3-3-3', 'm19 9 3 3-3 3'], acc: ['M2 12h20', 'M12 2v20'] },
  snow: { main: ['m20 16-4-4 4-4', 'm4 8 4 4-4 4', 'm16 4-4 4-4-4', 'm8 20 4-4 4 4'], acc: ['M2 12h20', 'M12 2v20'] },
  file: { main: ['M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z'], acc: ['M14 2v6h6'] },
  chart: { main: ['M3 3v16a2 2 0 0 0 2 2h16'], acc: ['M18 17V9', 'M13 17V5', 'M8 17v-3'] },
  table: { main: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z'], acc: ['M3 9h18', 'M3 15h18', 'M12 9v12'] },
  target: { main: [], circ: [[12, 12, 10], [12, 12, 6]], dots: [[12, 12]] },
  copy: { main: ['M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2z'], acc: ['M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2'] },
  comment: { main: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'], acc: ['M8 9h8', 'M8 13h5'] },
  block: { main: [], circ: [[12, 12, 10]], acc: ['m4.9 4.9 14.2 14.2'] },
  alarm: { main: ['M5 3 2 6', 'm22 6-3-3'], circ: [[12, 13, 8]], acc: ['M12 9v4l2 2'] },
  calendar: { main: ['M8 2v4', 'M16 2v4', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z'], acc: ['M3 10h18'] },
  image: { main: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z'], acc: ['m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21'], dots: [[9, 9]] },
  close: { main: ['M18 6 6 18'], acc: ['m6 6 12 12'] },
  path: { main: [], circ: [[10, 14, 6]], dashedCirc: true, acc: ['M19 3v6', 'M16 6h6'] },
  piece: { main: ['M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z', 'M14 2v6h6'], acc: ['M12 18v-6', 'M9 15h6'] },
  export: { main: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4'], acc: ['m7 10 5 5 5-5', 'M12 15V3'] },
  home: {
    main: ['M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8'],
    acc: ['M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'],
  },
}

/** Icono decorativo: el nombre accesible lo da el texto o el aria-label del botón. */
export function Icon({ name, inline = false }: { name: IconName; inline?: boolean }) {
  const d = DEFS[name]
  return (
    <svg className={`vz-ico${inline ? ' vz-ico--inline' : ''}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {d.main.map((p) => (
        <path key={p} d={p} />
      ))}
      {(d.circ ?? []).map(([cx, cy, r]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} strokeDasharray={d.dashedCirc ? '3 2.5' : undefined} />
      ))}
      {(d.acc ?? []).map((p) => (
        <path key={p} className="a" d={p} strokeDasharray={d.dashedAcc ? '2 2' : undefined} />
      ))}
      {(d.dots ?? []).map(([cx, cy]) => (
        <circle key={`dot-${cx}-${cy}`} className="f" cx={cx} cy={cy} r="1.8" />
      ))}
    </svg>
  )
}
