import { useEffect, useRef } from 'react'
import { useI18n } from '../i18n/useI18n'
import { PALETTES } from '../theme/palettes'
import { useTheme } from '../theme/useTheme'
import './paletteMenu.css'

const dot = (s: readonly string[]) => ({ background: `linear-gradient(135deg, ${s[0]} 50%, ${s[1]} 50%)` })

/** Selector del paquete de color; el modo claro/oscuro lo sigue manejando ThemeSwitch. */
export function PaletteMenu() {
  const { t } = useI18n()
  const { palette, setPalette } = useTheme()
  const ref = useRef<HTMLDetailsElement>(null)
  const current = PALETTES.find((p) => p.id === palette) ?? PALETTES[0]

  useEffect(() => {
    const close = () => ref.current?.removeAttribute('open')
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  return (
    <details ref={ref} className="palette-menu">
      <summary aria-label={t('shell.palette.menu')} title={t('shell.palette.menu')}>
        <span className="palette-menu__dot" style={dot(current.swatch)} />
      </summary>
      <div className="palette-menu__panel" role="radiogroup" aria-label={t('shell.palette.menu')}>
        {PALETTES.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={p.id === palette}
            onClick={() => {
              setPalette(p.id)
              ref.current?.removeAttribute('open')
            }}
          >
            <span className="palette-menu__dot" style={dot(p.swatch)} />
            {t(`shell.palette.${p.id}`)}
          </button>
        ))}
      </div>
    </details>
  )
}
