import { useEffect, useState, type RefObject } from 'react'

/** Columnas que ocupa la rejilla en este momento (lee las pistas ya calculadas por el navegador). */
function columnCount(grid: HTMLElement): number {
  const tracks = getComputedStyle(grid).gridTemplateColumns
  const n = tracks.split(' ').filter((t) => t !== '').length
  return n > 0 ? n : 1
}

/**
 * Cuántas columnas ocupa el anuncio para llenar el hueco que dejan las tarjetas en la última fila.
 * Si el hueco es de una sola columna (o no hay hueco), toma la fila completa (`null`).
 */
export function newsSpan(columns: number, cards: number): number | null {
  const free = columns - (cards % columns)
  return free === columns || free < 2 ? null : free
}

export function useNewsSpan(gridRef: RefObject<HTMLElement | null>, cards: number): number | null {
  const [columns, setColumns] = useState(3)
  useEffect(() => {
    const grid = gridRef.current
    if (!grid) return
    const update = () => setColumns(columnCount(grid))
    update()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(update)
    ro.observe(grid)
    return () => ro.disconnect()
  }, [gridRef])
  return newsSpan(columns, cards)
}
