import { useEffect, useRef, useState } from 'react'
import { Button } from '../../../../ui/Button'
import { Dialog } from '../../../../ui/Dialog'
import { useVzT } from '../../i18n'
import { STABLE_LIMIT } from '../../logic/perspective'
import { RulersPanelBody } from './RulersPanelBody'
import { Segmented } from './Segmented'
import { SheetPanelBody } from './SheetPanelBody'
import type { PerspMode, usePerspective } from './usePerspective'

type Persp = ReturnType<typeof usePerspective>

interface Props {
  persp: Persp
  open: boolean
  onClose: () => void
}

const Switch = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className="vz-chk">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    {label}
  </label>
)

/**
 * Panel flotante de «Corregir perspectiva» (ojo del paso 2): a la derecha de la foto, semitransparente, para no tapar
 * el trabajo. Muestra la proporción estimada, el antes y después, la rejilla, la comprobación con la regla y Aplicar / Quitar.
 */
export function PerspectivePanel({ persp, open, onClose }: Props) {
  const { t } = useVzT()
  const [confirm, setConfirm] = useState(false)
  const root = useRef<HTMLElement>(null)
  // Cerrado no recibe foco ni se puede tabular, aunque siga montado para animar la salida
  useEffect(() => {
    root.current?.toggleAttribute('inert', !open)
  }, [open])

  const est = persp.estimate
  const stable = est ? est.spread <= STABLE_LIMIT : false
  const diff = persp.checkDiff
  const diffText = diff === null ? '' : `${diff >= 0 ? '+' : ''}${diff.toFixed(2)}`

  function apply() {
    if (persp.hasWork) setConfirm(true)
    else void persp.apply()
  }

  return (
    <>
      <aside ref={root} className={`vz-persp glass${open ? '' : ' is-closed'}`} aria-label={t('perspTitle')} aria-hidden={!open}>
        <h3>
          {t('perspTitle')}
          <button type="button" data-jelly aria-label={t('perspClose')} title={t('perspClose')} onClick={onClose}>
            ✕
          </button>
        </h3>
        <Segmented<PerspMode>
          label={t('perspTitle')}
          value={persp.mode}
          onChange={persp.setMode}
          options={[
            { value: 'rect', label: t('perspModeRect') },
            { value: 'rulers', label: t('perspModeRulers') },
            { value: 'sheet', label: t('perspModeSheet') },
          ]}
        />
        {persp.mode === 'rulers' ? (
          <RulersPanelBody persp={persp} />
        ) : (
          <>
        {persp.mode === 'sheet' ? <SheetPanelBody persp={persp} /> : <p className="vz-muted vz-small">{t('perspHelp')}</p>}
        {persp.mode === 'rect' && est && (
          <>
            <div className="vz-persp__ratio">
              <span>{t('perspRatio')}</span>
              <b>{est.ratio.toFixed(2)} : 1</b>
            </div>
            <p className={`vz-small ${stable ? 'vz-persp--good' : 'vz-persp--warn'}`}>
              {stable ? t('perspStable', est.spread.toFixed(1)) : t('perspUnstable', est.spread.toFixed(1))}
            </p>
            {est.typicalFocal && <p className="vz-muted vz-small">{t('perspTypical')}</p>}
          </>
        )}
        <Switch label={persp.showAfter ? t('perspAfter') : t('perspBefore')} checked={persp.showAfter} onChange={persp.setShowAfter} />
        <Switch label={t('perspGrid')} checked={persp.grid} onChange={persp.setGrid} />
        <div className="vz-persp__check">
          <span className="vz-small">{t('perspCheckTitle')}</span>
          <p className="vz-muted vz-small">{persp.checking ? t('perspCheckPoints', persp.checkPts.length) : t('perspCheckHint')}</p>
          {diff !== null && (
            <p className={`vz-small ${Math.abs(diff) < 1 ? 'vz-persp--good' : 'vz-persp--warn'}`}>
              {Math.abs(diff) < 1 ? t('perspCheckGood', diffText) : t('perspCheckBad', diffText)}
            </p>
          )}
          <Button variant="ghost" onClick={persp.startCheck}>
            {persp.checking ? t('perspCheckStop') : t('perspCheckStart')}
          </Button>
        </div>
          </>
        )}
        {persp.failed && (
          <p className="vz-error" role="alert">
            {t('perspError')}
          </p>
        )}
        <div className="vz-persp__row">
          <Button onClick={apply} disabled={persp.busy || (persp.mode === 'rulers' ? !persp.rulerPlan : persp.mode === 'sheet' ? !persp.sheet : !est)}>
            {persp.busy ? t('perspWorking') : persp.mode === 'rulers' ? t('rulersApply') : persp.mode === 'sheet' ? t('sheetApply') : t('perspApply')}
          </Button>
          <Button variant="ghost" onClick={() => void persp.remove()} disabled={persp.busy || !persp.canRemove}>
            {t('perspRemove')}
          </Button>
        </div>
        {persp.applied && <p className="vz-persp__note vz-rise-in">{t('perspApplied')}</p>}
      </aside>
      <Dialog open={confirm} onClose={() => setConfirm(false)} title={t('perspConfirmTitle')}>
        <p className="vz-muted">{t('perspConfirm')}</p>
        <div className="vz-dialog-row">
          <Button variant="ghost" onClick={() => setConfirm(false)}>
            {t('cancel')}
          </Button>
          <Button
            onClick={() => {
              setConfirm(false)
              void persp.apply()
            }}
          >
            {t('accept')}
          </Button>
        </div>
      </Dialog>
    </>
  )
}
