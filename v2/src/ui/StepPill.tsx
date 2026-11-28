import { useEffect, useRef, useState, type CSSProperties } from 'react'
import './stepPill.css'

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

interface Props {
  /** Nombre de cada paso, en orden. */
  labels: string[]
  /** Paso actual, desde 1. */
  step: number
  /** Todo el flujo terminado: la marca queda verde con una paloma. */
  done?: boolean
  /** Texto de la cuenta, p. ej. «2 de 4». */
  counter: (n: number, total: number) => string
  /** Nombre accesible del grupo. */
  groupLabel: string
  /** Si existe, aparece la flecha de regreso desde el paso 2. */
  onBack?: () => void
  backLabel?: string
}

/**
 * Solo el paso actual, en una pastilla: al avanzar se transforma en el siguiente (paloma verde, rebote y el nombre sube);
 * la flecha de la izquierda, si hay, vuelve un paso (marca ámbar y el nombre baja).
 */
export function StepPill({ labels, step, done = false, counter, groupLabel, onBack, backLabel = '' }: Props) {
  const fx = useStepFx(step)
  const longest = `${(Math.max(...labels.map((l) => l.length)) * 0.88 + 1).toFixed(1)}ch` // la ranura da cabida al nombre más largo
  const dir = fx?.kind === 'back' ? -1 : 1
  const mark = fx ? (fx.kind === 'ok' ? '✓' : '↶') : done ? '✓' : step
  const canBack = Boolean(onBack) && step > 1

  return (
    <div
      className={`vz-sp${fx ? ' is-fx' : ''}${fx?.kind === 'back' ? ' is-back' : ''}${canBack ? ' has-back' : ''}`}
      role="group"
      aria-label={groupLabel}
    >
      {onBack && (
        <button
          type="button"
          className="vz-sp__back"
          aria-label={backLabel}
          title={backLabel}
          tabIndex={canBack ? 0 : -1}
          aria-hidden={!canBack}
          onClick={onBack}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 12H4M10 5l-7 7 7 7" />
          </svg>
        </button>
      )}
      <span className={`vz-sp__bdg${fx ? (fx.kind === 'ok' ? ' is-ok' : ' is-ret') : done ? ' is-ok' : ''}`}>
        <span className={typeof mark === 'number' ? 'is-num' : undefined}>{mark}</span>
      </span>
      <span className="vz-sp__lbl" style={{ '--vz-sp-d': dir, '--vz-sp-ch': longest } as CSSProperties} aria-current="step">
        <span key={step} className={fx ? 'vz-sp__in' : undefined}>
          {labels[step - 1]}
        </span>
        {fx && (
          <span key={`o${fx.prev}`} className="vz-sp__out" aria-hidden="true">
            {labels[fx.prev - 1]}
          </span>
        )}
      </span>
      <span className="vz-sp__cnt">{counter(step, labels.length)}</span>
    </div>
  )
}
