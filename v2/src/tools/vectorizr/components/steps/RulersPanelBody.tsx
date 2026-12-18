import { Button } from '../../../../ui/Button'
import { FloatField } from '../../../../ui/FloatField'
import { useVzT } from '../../i18n'
import type { ScaleUnit } from '../../types'
import type { usePerspective } from './usePerspective'

type Persp = ReturnType<typeof usePerspective>

/** Cuerpo del panel «Corregir perspectiva» en el modo «Con dos reglas»: largo de las reglas, puntos marcados e inclinación estimada. */
export function RulersPanelBody({ persp }: { persp: Persp }) {
  const { t } = useVzT()
  const marked = persp.rulerPts.length
  return (
    <>
      <p className="vz-muted vz-small">{t('rulersHelp')}</p>
      <FloatField label={t('rulersLength')} unit={persp.rulerUnit}>
        <input type="number" min="0" step="any" value={persp.rulerValue} onChange={(e) => persp.setRulerValue(e.target.value)} />
      </FloatField>
      <FloatField label={t('unitLabel')} select>
        <select value={persp.rulerUnit} onChange={(e) => persp.setRulerUnit(e.target.value as ScaleUnit)}>
          <option value="mm">{t('unitMm')}</option>
          <option value="cm">{t('unitCm')}</option>
          <option value="m">{t('unitM')}</option>
          <option value="in">{t('unitIn')}</option>
        </select>
      </FloatField>
      <p className="vz-muted vz-small">{t('rulersPoints', marked)}</p>
      {persp.rulerPlan && <p className="vz-small vz-persp--good">{t('rulersTilt', Math.abs(persp.rulerPlan.tiltDeg).toFixed(1))}</p>}
      {persp.rulerRowsClose && <p className="vz-small vz-persp--warn">{t('rulersSameRow')}</p>}
      {marked > 0 && (
        <Button variant="ghost" onClick={persp.clearRulerPts}>
          {t('rulersClear')}
        </Button>
      )}
    </>
  )
}
