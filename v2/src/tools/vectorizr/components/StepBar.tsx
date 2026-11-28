import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useVectorizr, useVectorizrApi } from '../VectorizrStoreProvider'
import { useVzT } from '../i18n'

const TOTAL = 4
const FX_MS = 650

type Kind = 'ok' | 'back'
interface Fx {
  prev: number
  kind: Kind
}

/** Detecta el cambio de paso: avanzar pinta la marca verde, volver la pinta ámbar; dura lo justo para la animación. */
function useStepFx(step: number): Fx | null {
  const last = useRef(step)
  const [fx, setFx] = useState<Fx | null>(null)
  useEffect(() => {
    if (step === last.current) return
    setFx({ prev: last.current, kind: step > last.current ? 'ok' : 'back' })
    last.current = step
    const id = setTimeout(() => setFx(null), FX_MS)
    return () => clearTimeout(id)
  }, [step])
  return fx
}

/**
 * Solo el paso actual, en una pastilla: al aprobar se transforma en el siguiente (paloma verde, rebote y el nombre sube);
 * la flecha de la izquierda vuelve un paso (marca ámbar y el nombre baja). Es el único «Volver» entre pasos.
 */
export function StepBar() {
  const { t } = useVzT()
  const api = useVectorizrApi()
  const step = useVectorizr((s) => s.step)
  const exported = useVectorizr((s) => s.exported)
  const labels = t('steps').split('|')
  const fx = useStepFx(step)
  const dir = fx?.kind === 'back' ? -1 : 1
  const done = step === TOTAL && exported
  const mark = fx ? (fx.kind === 'ok' ? '✓' : '↶') : done ? '✓' : step
  const canBack = step > 1

  return (
    <div
      className={`vz-sp${fx ? ' is-fx' : ''}${fx?.kind === 'back' ? ' is-back' : ''}${canBack ? ' has-back' : ''}`}
      role="group"
      aria-label={t('stepsLabel')}
    >
      <button
        type="button"
        className="vz-sp__back"
        aria-label={t('stepBack')}
        title={t('stepBack')}
        tabIndex={canBack ? 0 : -1}
        aria-hidden={!canBack}
        onClick={() => api.getState().setStep(Math.max(1, step - 1) as 1 | 2 | 3)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12H4M10 5l-7 7 7 7" />
        </svg>
      </button>
      <span className={`vz-sp__bdg${fx ? (fx.kind === 'ok' ? ' is-ok' : ' is-ret') : done ? ' is-ok' : ''}`}>
        <span>{mark}</span>
      </span>
      <span className="vz-sp__lbl" style={{ '--vz-sp-d': dir } as CSSProperties} aria-current="step">
        <span key={step} className={fx ? 'vz-sp__in' : undefined}>
          {labels[step - 1]}
        </span>
        {fx && (
          <span key={`o${fx.prev}`} className="vz-sp__out" aria-hidden="true">
            {labels[fx.prev - 1]}
          </span>
        )}
      </span>
      <span className="vz-sp__cnt">{t('stepOf', step, TOTAL)}</span>
    </div>
  )
}
