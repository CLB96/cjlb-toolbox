import { FloatField, fieldLabel } from '../../../ui/FloatField'
import { Icon } from '../../../ui/Icon'
import { useState } from 'react'
import { toast } from '../../../ui/toastStore'
import { useGantt, useGanttApi } from '../GanttStoreProvider'
import { useGanttT } from '../i18n'
import { addDays, fmtDate } from '../logic/dates'
import type { ParentOption } from '../logic/tree'
import type { Status } from '../logic/types'
import { Panel } from './Panel'
import { ExpandButton } from '../../../ui/ExpandButton'

const FORM_STATUSES: { value: Status; key: 'statusPend' | 'statusProg' | 'statusDone' | 'statusBloc' }[] = [
  { value: 'pend', key: 'statusPend' },
  { value: 'prog', key: 'statusProg' },
  { value: 'done', key: 'statusDone' },
  { value: 'bloc', key: 'statusBloc' },
]

interface Props {
  today: Date
  parents: ParentOption[]
  disabled: boolean
}

/** Nueva tarea (addTask): nombre, fechas, estado, padre y nota. */
export function NewTaskForm({ today, parents, disabled }: Props) {
  const { t } = useGanttT()
  const api = useGanttApi()
  const open = useGantt((s) => s.prefs.formOpen)
  const [name, setName] = useState('')
  const [start, setStart] = useState(() => fmtDate(today))
  const [end, setEnd] = useState(() => fmtDate(addDays(today, 5)))
  const [status, setStatus] = useState<Status>('pend')
  const [parent, setParent] = useState('')
  const [comment, setComment] = useState('')
  // el padre elegido desaparece si ya no existe (render del original)
  const parentValue = parents.some((p) => String(p.id) === parent) ? parent : ''

  const add = () => {
    if (disabled) return
    const r = api.getState().addTask({ name, start, end, status, comment, parentId: parentValue || null })
    if (!r.ok) {
      toast('error', t(r.error))
      return
    }
    setName('')
    setStart(fmtDate(today))
    setEnd(fmtDate(addDays(today, 5)))
    setComment('')
    setParent('')
    toast('ok', t('toastAdded'))
  }

  return (
    <Panel
      title={t('formTitle')}
      subtitle={t('formSubtitle')}
      open={open}
      toggleLabel="Minimizar nueva tarea"
      onToggle={() => api.getState().setPref('formOpen', !open)}
    >
      <div className="gt-form">
        <FloatField label={fieldLabel(t('formPlaceholderName'))}>
          <input
            type="text"
            maxLength={120}
            aria-label="Nombre de nueva tarea"
            value={name}
            disabled={disabled}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') add()
            }}
          />
        </FloatField>
        <div className="gt-row">
          <FloatField label={t('formLabelStart')} float>
            <input type="date" aria-label="Fecha de inicio" value={start} disabled={disabled} onChange={(e) => setStart(e.target.value)} />
          </FloatField>
          <FloatField label={t('formLabelEnd')} float>
            <input type="date" aria-label="Fecha de fin" value={end} disabled={disabled} onChange={(e) => setEnd(e.target.value)} />
          </FloatField>
        </div>
        <div className="gt-row">
          <FloatField label={t('formLabelStatus')} select>
            <select aria-label="Estado de nueva tarea" value={status} disabled={disabled} onChange={(e) => setStatus(e.target.value as Status)}>
              {FORM_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {t(s.key)}
                </option>
              ))}
            </select>
          </FloatField>
          <FloatField label={t('formLabelParent')} select>
            <select aria-label="Subtarea de" value={parentValue} disabled={disabled} onChange={(e) => setParent(e.target.value)}>
              <option value="">{t('formParentNone')}</option>
              {parents.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </FloatField>
        </div>
        <div className="gt-row gt-row--comment">
          <span className="gt-comment-icon" title="Comentario" aria-hidden="true">
            <Icon name="comment" />
          </span>
          <FloatField label={fieldLabel(t('formPlaceholderComment'))}>
            <input
              type="text"
              maxLength={300}
              aria-label="Comentario"
              value={comment}
              disabled={disabled}
              onChange={(e) => setComment(e.target.value)}
            />
          </FloatField>
          <ExpandButton className="btn btn--primary" label={t('formBtnAdd')} onClick={add} disabled={disabled} />
        </div>
        <div className="gt-tip">{t('formTip')}</div>
      </div>
    </Panel>
  )
}
