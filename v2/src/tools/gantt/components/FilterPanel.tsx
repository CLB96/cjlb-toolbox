import { FloatField, fieldLabel } from '../../../ui/FloatField'
import { forwardRef, useEffect, useRef, useState } from 'react'
import { Button } from '../../../ui/Button'
import { Segmented } from '../../../ui/Segmented'
import { useGantt, useGanttApi } from '../GanttStoreProvider'
import { selectActiveChart } from '../store'
import { useGanttT, type GanttKey } from '../i18n'
import type { FilterValue, SortValue } from '../logic/types'
import { Panel } from './Panel'

const FILTERS: [FilterValue, GanttKey][] = [
  ['all', 'filterAll'],
  ['prog', 'filterProg'],
  ['done', 'filterDone'],
  ['pend', 'filterPend'],
  ['bloc', 'filterBloc'],
  ['late', 'filterLate'],
  ['over', 'filterOver'],
]
const SORTS: [SortValue, GanttKey][] = [
  ['startAsc', 'sortStartAsc'],
  ['startDesc', 'sortStartDesc'],
  ['endAsc', 'sortEndAsc'],
  ['endDesc', 'sortEndDesc'],
  ['status', 'sortStatus'],
  ['name', 'sortName'],
]
const SEARCH_DEBOUNCE_MS = 120

interface Props {
  rangeLabel: string
  resultInfo: string
  disabled: boolean
}

/** Vista general: búsqueda (debounce 120 ms), filtro, orden, Limpiar y selector Días/Semanas. */
export const FilterPanel = forwardRef<HTMLInputElement, Props>(function FilterPanel(
  { rangeLabel, resultInfo, disabled },
  searchRef,
) {
  const { t } = useGanttT()
  const api = useGanttApi()
  const activeId = useGantt((s) => s.activeId)
  const search = useGantt((s) => selectActiveChart(s).view.search)
  const filter = useGantt((s) => selectActiveChart(s).view.filter)
  const sort = useGantt((s) => selectActiveChart(s).view.sort)
  const viewMode = useGantt((s) => s.prefs.viewMode)
  const [draft, setDraft] = useState(search)
  const timer = useRef<ReturnType<typeof setTimeout>>()

  // refleja cambios externos (Limpiar, restaurar versión)
  useEffect(() => setDraft(search), [search])
  // una búsqueda pendiente no pasa a otro Gantt
  useEffect(() => () => clearTimeout(timer.current), [activeId])
  useEffect(() => () => clearTimeout(timer.current), [])

  const onSearch = (v: string) => {
    setDraft(v)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => api.getState().setView('search', v), SEARCH_DEBOUNCE_MS)
  }

  return (
    <Panel title={t('filterTitle')} subtitle={t('filterSubtitle')} aside={<span className="gt-chip">{rangeLabel}</span>}>
      <FloatField label={fieldLabel(t('filterPlaceholder'))}>
        <input
          ref={searchRef}
          type="text"
          aria-label="Buscar tarea"
          value={draft}
          disabled={disabled}
          onChange={(e) => onSearch(e.target.value)}
        />
      </FloatField>
      <div className="gt-row">
        <FloatField label={t('filterLabelStatus')} select>
          <select aria-label="Filtrar por estado" value={filter} disabled={disabled} onChange={(e) => api.getState().setView('filter', e.target.value as FilterValue)}>
            {FILTERS.map(([v, k]) => (
              <option key={v} value={v}>
                {t(k)}
              </option>
            ))}
          </select>
        </FloatField>
        <FloatField label={t('filterLabelSort')} select>
          <select aria-label="Ordenar tareas" value={sort} disabled={disabled} onChange={(e) => api.getState().setView('sort', e.target.value as SortValue)}>
            {SORTS.map(([v, k]) => (
              <option key={v} value={v}>
                {t(k)}
              </option>
            ))}
          </select>
        </FloatField>
        <Button variant="ghost" className="gt-row__fixed" disabled={disabled} onClick={() => api.getState().clearFilters()}>
          {t('btnClear')}
        </Button>
      </div>
      <div className="gt-row gt-row--between">
        <div className="gt-helper" aria-live="polite">
          {resultInfo}
        </div>
        <Segmented className="gt-seg" label="Vista" disabled={disabled} value={viewMode} onChange={(v) => api.getState().setPref('viewMode', v)}
          options={(['day', 'week'] as const).map((v) => ({ value: v, label: t(v === 'day' ? 'formViewDay' : 'formViewWeek') }))} />
      </div>
    </Panel>
  )
})
