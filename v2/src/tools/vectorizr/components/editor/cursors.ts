import type { KonvaEventObject } from 'konva/lib/Node'
import type { ToolId } from '../../types'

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

/** Cursor al pasar sobre un elemento que se arrastra: mano abierta, y puño cerrado mientras se sostiene. */
export const grabCursor = (holding: boolean): string => (holding ? 'grabbing' : 'grab')

/** Pone el cursor en el contenedor del lienzo (lo que hay bajo el ratón manda sobre el cursor de la herramienta); '' lo devuelve a la herramienta. */
export function setCursor(e: KonvaEventObject<Event>, cursor: string): void {
  const container = e.target.getStage()?.container()
  if (container) container.style.cursor = cursor
}
