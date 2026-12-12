import type { KonvaEventObject } from 'konva/lib/Node'
import type { ToolId } from '../../types'
import pinch1x from '../../assets/cursor-pinch.png'
import pinch2x from '../../assets/cursor-pinch@2x.png'

// Cursor de «Eliminar punto»: círculo rojo con una X blanca (la cruz «+» anterior parecía de agregar).
const DELETE_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28'>" +
  "<circle cx='14' cy='14' r='11' fill='#e11d48' stroke='white' stroke-width='2'/>" +
  "<path d='M9.5 9.5l9 9M18.5 9.5l-9 9' stroke='white' stroke-width='2.6' stroke-linecap='round'/></svg>"

export const DELETE_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(DELETE_SVG)}") 14 14, pointer`

/**
 * Cursor del lienzo vacío según la herramienta. Solo «Seleccionar» arrastra la vista, así que solo ahí hay mano;
 * mientras se arrastra (`panning`) la mano se cierra.
 */
export function canvasCursor(tool: ToolId, panning = false): string {
  switch (tool) {
    case 'select':
      return panning ? 'grabbing' : 'grab'
    case 'add-point':
    case 'measure':
      return 'crosshair'
    case 'delete-point':
      return DELETE_CURSOR
    case 'segment-type':
      return 'pointer'
    default:
      return 'default'
  }
}

/** Cursor al pasar sobre un elemento que se arrastra: mano abierta (y, mientras se sostiene, el cursor de pellizco o el puño). */
export const grabCursor = (holding: boolean): string => (holding ? HOLD_CURSOR : 'grab')

/**
 * Cursor al sostener un punto, asa, notch o drill: una cruz fina con una mano que la pellizca del brazo derecho.
 * Imagen de 64×54 px (y 128×108 para pantallas de alta densidad); el punto caliente (14,27) es el centro de la cruz,
 * así el elemento queda justo donde está la cruz al soltar. Mano de Noto Color Emoji recoloreada en blanco «cristal».
 */
export const HOLD_HOTSPOT = { x: 14, y: 27 }
export const HOLD_CURSOR = `url("${pinch1x}") ${HOLD_HOTSPOT.x} ${HOLD_HOTSPOT.y}, grabbing`
const HOLD_CURSOR_2X = `image-set(url("${pinch1x}") 1x, url("${pinch2x}") 2x) ${HOLD_HOTSPOT.x} ${HOLD_HOTSPOT.y}, grabbing`

/**
 * Cursor de giro (Ctrl sobre un notch): dos arcos con flecha (↻) alrededor de una cruz fina, blanco «cristal» con borde oscuro.
 * 36×36 px; el punto caliente (18,18) es el centro de la cruz.
 */
const ROTATE_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' width='36' height='36' viewBox='0 0 36 36'><path d='M7.35 10.54 A13 13 0 0 1 28.65 10.54' fill='none' stroke='#141022' stroke-width='4.2' stroke-linecap='round'/><path d='M28.65 25.46 A13 13 0 0 1 7.35 25.46' fill='none' stroke='#141022' stroke-width='4.2' stroke-linecap='round'/><path d='M12 18 L15.5 18' fill='none' stroke='#141022' stroke-width='4.2' stroke-linecap='round'/><path d='M20.5 18 L24 18' fill='none' stroke='#141022' stroke-width='4.2' stroke-linecap='round'/><path d='M18 12 L18 15.5' fill='none' stroke='#141022' stroke-width='4.2' stroke-linecap='round'/><path d='M18 20.5 L18 24' fill='none' stroke='#141022' stroke-width='4.2' stroke-linecap='round'/><path d='M31.86 15.13 L32.09 8.13 L25.21 12.95 Z' fill='#141022' stroke='#141022' stroke-width='2.6' stroke-linejoin='round'/><path d='M4.14 20.87 L3.91 27.87 L10.79 23.05 Z' fill='#141022' stroke='#141022' stroke-width='2.6' stroke-linejoin='round'/><path d='M7.35 10.54 A13 13 0 0 1 28.65 10.54' fill='none' stroke='#fff' stroke-width='1.8' stroke-linecap='round'/><path d='M28.65 25.46 A13 13 0 0 1 7.35 25.46' fill='none' stroke='#fff' stroke-width='1.8' stroke-linecap='round'/><path d='M12 18 L15.5 18' fill='none' stroke='#fff' stroke-width='1.8' stroke-linecap='round'/><path d='M20.5 18 L24 18' fill='none' stroke='#fff' stroke-width='1.8' stroke-linecap='round'/><path d='M18 12 L18 15.5' fill='none' stroke='#fff' stroke-width='1.8' stroke-linecap='round'/><path d='M18 20.5 L18 24' fill='none' stroke='#fff' stroke-width='1.8' stroke-linecap='round'/><path d='M31.86 15.13 L32.09 8.13 L25.21 12.95 Z' fill='#fff' stroke='#fff' stroke-width='0.6' stroke-linejoin='round'/><path d='M4.14 20.87 L3.91 27.87 L10.79 23.05 Z' fill='#fff' stroke='#fff' stroke-width='0.6' stroke-linejoin='round'/></svg>"
export const ROTATE_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(ROTATE_SVG)}") 18 18, grabbing`
export const holdCursorFor = (rotating: boolean): string => (rotating ? ROTATE_CURSOR : HOLD_CURSOR)

/** Aplica un cursor a un elemento. El de pellizco se pone primero a 1× y luego con image-set 1×/2× (si el navegador no lo entiende, queda el 1×). */
export function applyCursor(el: HTMLElement, cursor: string): void {
  el.style.cursor = cursor
  if (cursor === HOLD_CURSOR) el.style.cursor = HOLD_CURSOR_2X
}

/** Pone el cursor en el contenedor del lienzo (lo que hay bajo el ratón manda sobre el cursor de la herramienta); '' lo devuelve a la herramienta. */
export function setCursor(e: KonvaEventObject<Event>, cursor: string): void {
  if (holding) return // sosteniendo algo: entrar/salir de otros elementos no debe quitar el cursor
  const container = e.target.getStage()?.container()
  if (container) applyCursor(container, cursor)
}

/**
 * Mientras se sostiene algo (de mousedown a mouseup) el cursor queda «bloqueado»: al mover rápido el puntero se
 * sale del elemento (que va un cuadro atrás) y su mouseleave quitaba el cursor de pellizco. Por eso setCursor se
 * ignora hasta soltar; releaseCursor (o un mouseup/touchend en cualquier parte) lo desbloquea.
 */
let holding: HTMLElement | null = null

function unlockOnRelease(): void {
  if (!holding) return
  holding.style.cursor = ''
  holding = null
}

export function holdCursor(e: KonvaEventObject<Event>, cursor: string = HOLD_CURSOR): void {
  const container = e.target.getStage()?.container()
  if (!container) return
  if (!holding) {
    window.addEventListener('mouseup', unlockOnRelease, { once: true })
    window.addEventListener('touchend', unlockOnRelease, { once: true })
  }
  holding = container
  applyCursor(container, cursor)
}

export function releaseCursor(e: KonvaEventObject<Event>, cursor: string): void {
  holding = null
  setCursor(e, cursor)
}

/** Precarga las imágenes del cursor para que no parpadee el cursor de respaldo la primera vez que se sostiene algo. */
export function preloadCursors(): void {
  for (const src of [pinch1x, pinch2x]) new Image().src = src
}
