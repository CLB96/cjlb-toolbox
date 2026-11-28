import { cloneElement, useId, type ReactElement } from 'react'
import { Icon } from './Icon'
import './floatField.css'

interface ControlProps {
  id?: string
  placeholder?: string
  className?: string
}

interface Props {
  /** Texto de la etiqueta: reposa dentro de la caja y sube al borde al enfocar o al haber valor. */
  label: string
  /** El control: `<input>` o `<select>` (uno solo). */
  children: ReactElement<ControlProps>
  /** Etiqueta siempre arriba: fechas, listas y campos que ya muestran un valor. */
  float?: boolean
  /** El campo es una lista desplegable: lleva su flecha. */
  select?: boolean
  invalid?: boolean
  className?: string
}

/**
 * Campo con etiqueta flotante: la etiqueta está dentro de la caja y, al enfocar o escribir, sube al contorno superior
 * (con un pequeño rebote) abriendo en el borde el hueco que necesita. El contorno es un `fieldset` con `legend`, así que el
 * hueco es transparente y sirve sobre cualquier fondo. El texto queda centrado en la caja.
 */
export function FloatField({ label, children, float = false, select = false, invalid = false, className = '' }: Props) {
  const auto = useId()
  const id = children.props.id ?? auto
  const control = cloneElement(children, {
    id,
    className: `ff__control ${children.props.className ?? ''}`.trim(),
    ...(select ? {} : { placeholder: ' ' }),
  })
  const cls = `ff${float || select ? ' ff--float' : ''}${invalid ? ' ff--invalid' : ''}${select ? ' ff--select' : ''} ${className}`.trim()
  return (
    <div className={cls}>
      {control}
      <label className="ff__label" htmlFor={id}>
        {label}
      </label>
      <fieldset className="ff__outline" aria-hidden="true">
        <legend>
          <span>{label}</span>
        </legend>
      </fieldset>
      {select && <Icon name="chevd" />}
    </div>
  )
}

/** Los textos de ayuda del original terminan en «...»; como etiqueta flotante van sin los puntos. */
export const fieldLabel = (text: string): string => text.replace(/\s*[.…]+$/, '')
